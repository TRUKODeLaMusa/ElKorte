import crypto from "crypto";
import { NextResponse } from "next/server";

function getRequestOrigin(req: Request): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "https";
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/panel/agenda";
  }
  return raw;
}

/**
 * GET /api/auth/google
 * Inicia OAuth 2.0 directamente contra Google desde el dominio de Vercel,
 * evitando cualquier dependencia DNS de *.supabase.co en el navegador del cliente.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const nextPath = sanitizeNextPath(url.searchParams.get("next"));
  const origin = getRequestOrigin(req);
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.redirect(
      `${origin}${nextPath}?error_description=${encodeURIComponent(
        "GOOGLE_CLIENT_ID no está configurado en el servidor."
      )}`
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const redirectUri = `${origin}/api/auth/google/callback`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("prompt", "select_account");
  googleUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(googleUrl.toString());
  res.cookies.set("ek_oauth_state", JSON.stringify({ state, next: nextPath }), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    maxAge: 600,
    path: "/",
  });
  return res;
}
