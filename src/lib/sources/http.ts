const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export async function fetchPublicFeed(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: "application/rss+xml, application/xml, application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Feed request failed: HTTP ${response.status}`);

  const declaredSize = Number(response.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_RESPONSE_BYTES) {
    throw new Error("Public feed response exceeded the size limit.");
  }

  const body = await response.text();
  if (new TextEncoder().encode(body).byteLength > MAX_RESPONSE_BYTES) {
    throw new Error("Public feed response exceeded the size limit.");
  }
  return body;
}

export function stripHtml(value: string): string {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function inferCategory(value: string): "video" | "image" | "graphic" | "programming" | "translation" | "writing" | "other" {
  const text = value.toLocaleLowerCase();
  if (/video|motion design|animation|filmmak/.test(text)) return "video";
  if (/illustrat|photograph|image|photo edit/.test(text)) return "image";
  if (/design|graphic|brand|ui\/ux|ux\/ui/.test(text)) return "graphic";
  if (/translat|locali[sz]|interpreter/.test(text)) return "translation";
  if (/writing|writer|copywrit|content|editor/.test(text)) return "writing";
  if (/engineer|developer|program|software|devops|javascript|python|backend|frontend/.test(text)) return "programming";
  return "other";
}

export function safeListingUrl(value: unknown, allowedHost: string): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== allowedHost) return null;
    return url.href;
  } catch {
    return null;
  }
}
