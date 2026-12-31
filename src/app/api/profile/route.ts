import { authenticateRequest } from "@/lib/auth";
import {
  getCandidateProfile,
  saveCandidateProfile,
} from "@/lib/jobs/profile-repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** Read the signed-in user's saved candidate preferences. */
export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  try {
    const profile = await getCandidateProfile(user.id);
    return json({ profile });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}

/** Replace the signed-in user's candidate preferences. */
export async function PUT(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 32_768) return json({ error: "payload_too_large" }, 413);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  try {
    const profile = await saveCandidateProfile(user.id, body);
    if (!profile) return json({ error: "invalid_profile" }, 400);
    return json({ profile });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
