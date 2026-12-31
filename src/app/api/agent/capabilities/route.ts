import { authenticateRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const textConfigured = Boolean(process.env.OPENAI_API_KEY);
  const imageConfigured = textConfigured
    && Boolean(process.env.SUPABASE_URL)
    && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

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
        configured: false,
        categories: [],
        note: "No video generation provider is connected yet.",
      },
    },
  }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
