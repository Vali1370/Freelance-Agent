import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

let cached:
  | {
      issuer: string;
      jwks: ReturnType<typeof createRemoteJWKSet>;
    }
  | undefined;

function getVerifier() {
  const projectUrl = process.env.SUPABASE_URL;
  if (!projectUrl) throw new Error("SUPABASE_URL is not configured.");

  const base = new URL(projectUrl);
  if (base.protocol !== "https:" && base.hostname !== "localhost") {
    throw new Error("SUPABASE_URL must use HTTPS.");
  }

  const issuer = `${base.origin}/auth/v1`;
  if (!cached || cached.issuer !== issuer) {
    cached = {
      issuer,
      jwks: createRemoteJWKSet(
        new URL("/auth/v1/.well-known/jwks.json", base.origin),
      ),
    };
  }
  return cached;
}

function getBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer ([^\s]+)$/i.exec(header);
  return match?.[1] ?? null;
}

async function verifyAccessToken(token: string): Promise<JWTPayload> {
  const projectUrl = process.env.SUPABASE_URL;
  if (!projectUrl) throw new Error("SUPABASE_URL is not configured.");
  const issuer = `${new URL(projectUrl).origin}/auth/v1`;
  const legacySecret = process.env.SUPABASE_JWT_SECRET;

  // Legacy Supabase projects may still sign access tokens with HS256.
  // Prefer asymmetric signing keys and the public JWKS endpoint where available.
  if (legacySecret) {
    return (
      await jwtVerify(token, new TextEncoder().encode(legacySecret), {
        issuer,
        audience: "authenticated",
        algorithms: ["HS256"],
      })
    ).payload;
  }

  const verifier = getVerifier();
  return (
    await jwtVerify(token, verifier.jwks, {
      issuer: verifier.issuer,
      audience: "authenticated",
      algorithms: ["ES256", "RS256"],
    })
  ).payload;
}

export async function authenticateRequest(
  request: Request,
): Promise<AuthenticatedUser | null> {
  const token = getBearerToken(request);
  if (!token) return null;

  try {
    const payload = await verifyAccessToken(token);
    const userId = payload.sub;
    if (typeof userId !== "string" || !isUuid(userId)) return null;

    return {
      id: userId,
      ...(typeof payload.email === "string" ? { email: payload.email } : {}),
    };
  } catch {
    return null;
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
