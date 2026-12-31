import { authenticateRequest } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { createArtifactSignedUrl } from "@/lib/agent/executor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const { id } = await context.params;
  if (!/^\d{1,18}$/.test(id) || /^0+$/.test(id)) return json({ error: "invalid_id" }, 400);

  try {
    const result = await dbQuery<{
      id: string;
      artifact_type: string;
      file_name: string;
      mime_type: string;
      byte_size: string;
      storage_path: string | null;
      content_text: string | null;
      created_at: Date;
    }>(
      `SELECT id, artifact_type, file_name, mime_type, byte_size,
              storage_path, content_text, created_at
         FROM project_run_artifacts
        WHERE id = $1 AND user_id = $2
        LIMIT 1`,
      [id, user.id],
    );
    const artifact = result.rows[0];
    if (!artifact) return json({ error: "artifact_not_found" }, 404);

    if (artifact.storage_path) {
      const downloadUrl = await createArtifactSignedUrl(artifact.storage_path);
      return json({
        artifact: {
          id: artifact.id,
          type: artifact.artifact_type,
          fileName: artifact.file_name,
          mimeType: artifact.mime_type,
          byteSize: artifact.byte_size,
          downloadUrl,
          createdAt: artifact.created_at,
        },
      });
    }

    return json({
      artifact: {
        id: artifact.id,
        type: artifact.artifact_type,
        fileName: artifact.file_name,
        mimeType: artifact.mime_type,
        byteSize: artifact.byte_size,
        content: artifact.content_text,
        createdAt: artifact.created_at,
      },
    });
  } catch {
    return json({ error: "artifact_unavailable" }, 503);
  }
}
