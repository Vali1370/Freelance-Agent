import { authenticateRequest } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import {
  canExecuteCategory,
  executeApprovedTask,
  ExecutionError,
  storeImageArtifact,
} from "@/lib/agent/executor";
import { submitVideoGeneration, VideoProviderError } from "@/lib/agent/video";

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
  if (!/^\d{1,18}$/.test(id) || /^0+$/.test(id)) {
    return json({ error: "invalid_id" }, 400);
  }

  let executionOptions: { duration?: 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20; imageDataUrl?: string } = {};
  if (request.headers.get("content-length") && Number(request.headers.get("content-length")) > 4_500_000) {
    return json({ error: "payload_too_large", message: "تصویر ورودی باید حداکثر ۳ مگابایت باشد." }, 413);
  }
  try {
    const raw = await request.text();
    if (raw) {
      if (raw.length > 4_500_000) return json({ error: "payload_too_large", message: "تصویر ورودی باید حداکثر ۳ مگابایت باشد." }, 413);
      const body = JSON.parse(raw) as { duration?: unknown; imageDataUrl?: unknown };
      if (body.duration !== undefined) {
        if (![6, 8, 10, 12, 14, 16, 18, 20].includes(body.duration as number)) {
          return json({ error: "invalid_duration", message: "مدت ویدئو باید یکی از مقادیر ۶، ۸، ۱۰، ۱۲، ۱۴، ۱۶، ۱۸ یا ۲۰ ثانیه باشد." }, 400);
        }
        executionOptions.duration = body.duration as 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20;
      }
      if (body.imageDataUrl !== undefined) {
        if (typeof body.imageDataUrl !== "string" || body.imageDataUrl.length > 4_500_000) {
          return json({ error: "invalid_image", message: "تصویر ورودی معتبر نیست یا بیش از حد بزرگ است." }, 400);
        }
        executionOptions.imageDataUrl = body.imageDataUrl;
      }
    }
  } catch {
    return json({ error: "invalid_json", message: "درخواست تنظیمات تولید معتبر نیست." }, 400);
  }

  try {
    const found = await dbQuery<{
      id: string;
      status: string;
      scope: string;
      title: string;
      description: string;
      category: string;
    }>(
      `SELECT r.id, r.status, r.scope, j.title, j.description, j.category
         FROM project_runs r
         INNER JOIN jobs j ON j.id = r.job_id
        WHERE r.id = $1 AND r.user_id = $2
        LIMIT 1`,
      [id, user.id],
    );
    const run = found.rows[0];
    if (!run) return json({ error: "run_not_found" }, 404);
    if (run.status !== "approved") {
      return json({ error: "run_not_approved", status: run.status }, 409);
    }

    const isVideo = run.category === "video";
    if (!isVideo && !canExecuteCategory(run.category)) {
      return json({
        error: "unsupported_category",
        message: "برای این دسته هنوز سرویس اجرایی متصل نشده است؛ برنامه محفوظ می‌ماند.",
      }, 409);
    }
    if (isVideo && !process.env.FAL_KEY) {
      return json({ error: "provider_not_configured", message: "کلید سرویس تولید ویدئو در سرور تنظیم نشده است." }, 503);
    }
    if (isVideo && (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
      return json({ error: "storage_not_configured", message: "فضای ذخیره خصوصی ویدئو هنوز در سرور تنظیم نشده است." }, 503);
    }
    if (!isVideo && !process.env.OPENAI_API_KEY) {
      return json({ error: "provider_not_configured", message: "کلید سرویس هوش مصنوعی در سرور تنظیم نشده است." }, 503);
    }
    if (!isVideo && (run.category === "image" || run.category === "graphic") &&
        (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
      return json({ error: "storage_not_configured", message: "فضای ذخیره امن فایل‌ها هنوز در سرور تنظیم نشده است." }, 503);
    }

    const claimed = await dbQuery(
      `UPDATE project_runs
          SET status = 'running', updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND status = 'approved'
        RETURNING id`,
      [id, user.id],
    );
    if (!claimed.rows[0]) return json({ error: "run_already_claimed" }, 409);

    if (isVideo) {
      try {
        const queued = await submitVideoGeneration({
          title: run.title,
          description: run.description,
          scope: run.scope,
          duration: executionOptions.duration,
          imageDataUrl: executionOptions.imageDataUrl,
        });
        await dbQuery(
          `UPDATE project_runs
              SET provider_model = $3,
                  provider_request_id = $4,
                  provider_status = 'IN_QUEUE',
                  provider_error = NULL,
                  updated_at = NOW()
            WHERE id = $1 AND user_id = $2 AND status = 'running'`,
          [id, user.id, queued.model, queued.requestId],
        );
        return json({
          runId: id,
          status: "running",
          providerStatus: "IN_QUEUE",
          duration: queued.duration,
          estimatedCostUsd: queued.estimatedCostUsd,
          message: `درخواست تولید ${queued.duration} ثانیه‌ای ثبت شد؛ هزینه تخمینی ${queued.estimatedCostUsd.toFixed(2)} دلار است.`,
        }, 202);
      } catch (error) {
        await dbQuery(
          "UPDATE project_runs SET status = 'failed', provider_status = 'FAILED', updated_at = NOW() WHERE id = $1 AND user_id = $2 AND status = 'running'",
          [id, user.id],
        );
        if (error instanceof VideoProviderError) {
          const status = error.code === "not_configured" ? 503 : 502;
          return json({ error: error.code, message: error.message }, status);
        }
        return json({ error: "video_submit_failed", message: "ثبت درخواست تولید ویدئو ناموفق بود." }, 502);
      }
    }

    try {
      const output = await executeApprovedTask({
        userId: user.id,
        runId: id,
        title: run.title,
        description: run.description,
        category: run.category,
        scope: run.scope,
      });

      let storagePath: string | null = null;
      let contentText: string | null = null;
      let byteSize: number;
      if (output.kind === "image") {
        storagePath = await storeImageArtifact({
          userId: user.id,
          runId: id,
          fileName: output.fileName,
          bytes: output.bytes,
        });
        byteSize = output.bytes.byteLength;
      } else {
        contentText = output.text;
        byteSize = Buffer.byteLength(output.text, "utf8");
      }

      const artifact = await dbQuery<{ id: string }>(
        `INSERT INTO project_run_artifacts (
           run_id, user_id, artifact_type, file_name, mime_type,
           byte_size, storage_path, content_text
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [id, user.id, output.kind, output.fileName, output.mimeType, byteSize, storagePath, contentText],
      );

      await dbQuery(
        `UPDATE project_run_steps
            SET status = CASE
              WHEN step_order <= 2 THEN 'completed'
              WHEN step_order = 3 THEN 'blocked'
              ELSE 'pending'
            END,
            result = CASE
              WHEN step_order = 3 THEN jsonb_build_object('note', 'خروجی اولیه آماده است؛ کنترل کیفیت انسانی لازم است.')
              WHEN step_order <= 2 THEN jsonb_build_object('note', 'خروجی اولیه توسط سرویس متصل ساخته شد.')
              ELSE result
            END,
            updated_at = NOW()
          WHERE run_id = $1`,
        [id],
      );
      await dbQuery(
        "UPDATE project_runs SET status = 'review', updated_at = NOW() WHERE id = $1 AND user_id = $2",
        [id, user.id],
      );

      return json({
        runId: id,
        status: "review",
        artifact: {
          id: artifact.rows[0]?.id,
          type: output.kind,
          fileName: output.fileName,
          mimeType: output.mimeType,
          byteSize,
        },
        message: "خروجی اولیه آماده شد و برای کنترل کیفیت انسانی در صف بازبینی قرار گرفت.",
      }, 201);
    } catch (error) {
      await dbQuery(
        "UPDATE project_runs SET status = 'failed', updated_at = NOW() WHERE id = $1 AND user_id = $2 AND status = 'running'",
        [id, user.id],
      );
      if (error instanceof ExecutionError) {
        const status = error.code === "provider_not_configured" || error.code === "storage_not_configured" ? 503 : 502;
        return json({ error: error.code, message: error.message }, status);
      }
      return json({ error: "execution_failed", message: "اجرای اولیه ناموفق بود؛ جزئیات حساس سرویس ثبت یا نمایش داده نشد." }, 502);
    }
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
