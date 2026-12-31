import { authenticateRequest } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import {
  downloadAndStoreVideo,
  getVideoGenerationStatus,
  VIDEO_MODELS,
  VideoProviderError,
  type VideoModel,
} from "@/lib/agent/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const { id } = await context.params;
  if (!/^\d{1,18}$/.test(id) || /^0+$/.test(id)) return json({ error: "invalid_id" }, 400);

  try {
    const found = await dbQuery<{
      id: string;
      status: string;
      provider_model: string | null;
      provider_request_id: string | null;
      provider_status: string | null;
    }>(
      `SELECT id, status, provider_model, provider_request_id, provider_status
         FROM project_runs
        WHERE id = $1 AND user_id = $2
        LIMIT 1`,
      [id, user.id],
    );
    const run = found.rows[0];
    if (!run) return json({ error: "run_not_found" }, 404);
    if (run.status === "review") {
      return json({ runId: id, status: "review", providerStatus: "COMPLETED", message: "ویدئو ذخیره شده و آماده بازبینی است." });
    }
    if (run.status !== "running" || !VIDEO_MODELS.includes(run.provider_model as VideoModel) || !run.provider_request_id) {
      return json({ error: "video_run_not_active", status: run.status }, 409);
    }
    if (run.provider_status === "FINALIZING") {
      return json({ runId: id, status: "running", providerStatus: "FINALIZING", message: "ویدئو در حال ذخیره‌سازی خصوصی است." }, 202);
    }

    const model = run.provider_model as VideoModel;
    const provider = await getVideoGenerationStatus(run.provider_request_id, model);
    if (provider.status === "FAILED" || provider.status === "CANCELLED") {
      await dbQuery(
        "UPDATE project_runs SET status = 'failed', provider_status = $3, provider_error = $4, updated_at = NOW() WHERE id = $1 AND user_id = $2 AND status = 'running'",
        [id, user.id, provider.status, provider.status === "CANCELLED" ? "Provider cancelled generation" : "Provider generation failed"],
      );
      return json({
        runId: id,
        status: "failed",
        providerStatus: provider.status,
        message: provider.status === "CANCELLED"
          ? "درخواست تولید ویدئو توسط سرویس لغو شد."
          : "تولید ویدئو در سرویس ارائه‌دهنده ناموفق بود.",
      }, 502);
    }
    if (provider.status !== "COMPLETED") {
      await dbQuery(
        "UPDATE project_runs SET provider_status = $3, updated_at = NOW() WHERE id = $1 AND user_id = $2 AND status = 'running'",
        [id, user.id, provider.status],
      );
      return json({
        runId: id,
        status: "running",
        providerStatus: provider.status,
        queuePosition: provider.queuePosition ?? null,
        message: provider.status === "IN_QUEUE" ? "در صف تولید ویدئو قرار دارد." : "ویدئو در حال تولید است.",
      }, 202);
    }

    const claimed = await dbQuery(
      `UPDATE project_runs
          SET provider_status = 'FINALIZING', updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND status = 'running'
          AND provider_status IS DISTINCT FROM 'FINALIZING'
        RETURNING id`,
      [id, user.id],
    );
    if (!claimed.rows[0]) {
      return json({ runId: id, status: "running", providerStatus: "FINALIZING", message: "ویدئو در حال نهایی‌سازی است." }, 202);
    }

    try {
      if (provider.error) {
        throw new VideoProviderError("generation_failed", "تولید ویدئو در سرویس ارائه‌دهنده ناموفق بود.");
      }
      const saved = await downloadAndStoreVideo({
        userId: user.id,
        runId: id,
        requestId: run.provider_request_id,
        model,
      });
      const artifact = await dbQuery<{ id: string }>(
        `INSERT INTO project_run_artifacts (
           run_id, user_id, artifact_type, file_name, mime_type,
           byte_size, storage_path, content_text
         ) VALUES ($1, $2, 'video', $3, 'video/mp4', $4, $5, NULL)
         RETURNING id`,
        [id, user.id, saved.fileName, saved.byteSize, saved.storagePath],
      );
      await dbQuery(
        `UPDATE project_run_steps
            SET status = CASE
              WHEN step_order <= 2 THEN 'completed'
              WHEN step_order = 3 THEN 'blocked'
              ELSE 'pending'
            END,
            result = CASE
              WHEN step_order = 3 THEN jsonb_build_object('note', 'ویدئوی اولیه آماده است؛ کنترل کیفیت انسانی لازم است.')
              WHEN step_order <= 2 THEN jsonb_build_object('note', 'تولید ویدئوی اولیه کامل شد.')
              ELSE result
            END,
            updated_at = NOW()
          WHERE run_id = $1`,
        [id],
      );
      await dbQuery(
        "UPDATE project_runs SET status = 'review', provider_status = 'COMPLETED', provider_error = NULL, updated_at = NOW() WHERE id = $1 AND user_id = $2",
        [id, user.id],
      );
      return json({
        runId: id,
        status: "review",
        providerStatus: "COMPLETED",
        artifact: { id: artifact.rows[0]?.id, fileName: saved.fileName, mimeType: "video/mp4", byteSize: saved.byteSize },
        message: "ویدئو تولید و در فضای خصوصی پروژه ذخیره شد؛ برای بازبینی آماده است.",
      }, 201);
    } catch (error) {
      await dbQuery(
        "UPDATE project_runs SET status = 'failed', provider_status = 'FAILED', provider_error = 'Video finalization failed', updated_at = NOW() WHERE id = $1 AND user_id = $2",
        [id, user.id],
      );
      if (error instanceof VideoProviderError) {
        return json({ error: error.code, message: error.message }, error.code === "not_configured" ? 503 : 502);
      }
      return json({ error: "video_finalize_failed", message: "ذخیره نهایی ویدئو ناموفق بود." }, 502);
    }
  } catch (error) {
    if (error instanceof VideoProviderError) {
      return json({ error: error.code, message: error.message }, 502);
    }
    return json({ error: "service_unavailable" }, 503);
  }
}
