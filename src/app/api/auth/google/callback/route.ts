import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getRequestOrigin(req: Request): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "https";
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

function sanitizeNextPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/panel/agenda";
  }
  return raw;
}

/**
 * GET /api/auth/google/callback
 * Recibe el código de Google en Vercel, intercambia el id_token del lado servidor
 * y crea la sesión de Supabase con signInWithIdToken.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getRequestOrigin(req);
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get("ek_oauth_state")?.value;

  let expectedState = "";
  let nextPath = "/panel/agenda";
  if (rawCookie) {
    try {
      const parsed = JSON.parse(rawCookie) as { state?: string; next?: string };
      expectedState = parsed.state || "";
      nextPath = sanitizeNextPath(parsed.next);
    } catch {
      // ignore malformed cookie
    }
  }

  const redirectError = (msg: string) => {
    const res = NextResponse.redirect(
      `${origin}${nextPath}?error_description=${encodeURIComponent(msg)}`
    );
    res.cookies.delete("ek_oauth_state");
    return res;
  };

  const oauthError = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (oauthError) {
    return redirectError(oauthError);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectError("Sesión de autenticación inválida o expirada. Intenta de nuevo.");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!clientId || !clientSecret || !supabaseUrl || !supabaseAnonKey) {
    return redirectError("Faltan variables de Google OAuth o Supabase en el servidor.");
  }

  const redirectUri = `${origin}/api/auth/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const tokenJson = (await tokenRes.json().catch(() => null)) as {
    id_token?: string;
    error_description?: string;
    error?: string;
  } | null;

  if (!tokenRes.ok || !tokenJson?.id_token) {
    return redirectError(
      tokenJson?.error_description || tokenJson?.error || "No se pudo validar el código de Google."
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authErr } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: tokenJson.id_token,
  });

  if (authErr || !authData.session) {
    return redirectError(authErr?.message || "No se pudo iniciar sesión en Supabase con Google.");
  }

  const { access_token, refresh_token, expires_in } = authData.session;
  const hash = new URLSearchParams({
    access_token,
    refresh_token,
    expires_in: String(expires_in ?? 3600),
    token_type: "bearer",
    type: "oauth",
  }).toString();

  const res = NextResponse.redirect(`${origin}${nextPath}#${hash}`);
  res.cookies.delete("ek_oauth_state");
  return res;
}
