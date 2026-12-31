import { authenticateRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const textConfigured = Boolean(process.env.OPENAI_API_KEY);
  const storageConfigured = Boolean(process.env.SUPABASE_URL) && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const imageConfigured = textConfigured && storageConfigured;
  const videoConfigured = Boolean(process.env.FAL_KEY) && storageConfigured;

  return Response.json({
    capabilities: {
      text: {
        configured: textConfigured,
        categories: textConfigured ? ["writing", "translation", "programming", "other"] : [],
      },
      image: {
        configured: imageConfigured,
        categories: imageConfigured ? ["image", "graphic"] : [],
        storageBucket: process.env.SUPABASE_STORAGE_BUCKET || "freelance-artifacts",
      },
      video: {
        configured: videoConfigured,
        categories: videoConfigured ? ["video"] : [],
        models: ["fal-ai/ltx-2.3/text-to-video/fast", "fal-ai/ltx-2.3/image-to-video/fast"],
        durations: [6, 8, 10, 12, 14, 16, 18, 20],
        estimatedUsdPerSecond1080p: 0.06,
        maxInputImageBytes: 3 * 1024 * 1024,
        note: videoConfigured
          ? "Queued text-to-video and image-to-video generation; final files are copied to private storage."
          : "Requires FAL_KEY and private Supabase Storage configuration.",
      },
    },
  }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
