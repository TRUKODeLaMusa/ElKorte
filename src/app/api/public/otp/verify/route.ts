import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { normalizeVePhone } from "@/lib/time";

function hashOtp(phoneWa: string, code: string): string {
  const pepper = process.env.CRON_SECRET || "el-korte-otp-pepper";
  return crypto.createHash("sha256").update(`${phoneWa}:${code}:${pepper}`).digest("hex");
}

function hashesEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const ipVerifyHits = new Map<string, { count: number; resetAt: number }>();
function checkVerifyRateLimit(req: Request, maxPerMin = 15): boolean {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  const entry = ipVerifyHits.get(ip);
  if (!entry || entry.resetAt < now) {
    ipVerifyHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

/**
 * POST /api/public/otp/verify
 * Valida OTP contra otp_verifications con límite de 5 intentos y comparación segura.
 */
export async function POST(req: Request) {
  if (!checkVerifyRateLimit(req, 15)) {
    return NextResponse.json(
      { ok: false, error: "Demasiados intentos. Espera un minuto." },
      { status: 429 }
    );
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, mode: "mock", error: "SUPABASE_SERVICE_ROLE_KEY no configurada." },
      { status: 503 }
    );
  }

  let body: { phoneWa?: string; code?: string };
  try {
    body = (await req.json()) as { phoneWa?: string; code?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const rawPhone = String(body.phoneWa || "").trim();
  const code = String(body.code || "").trim();
  if (rawPhone.replace(/\D/g, "").length < 10 || !/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { ok: false, error: "Teléfono o código de 6 dígitos inválido." },
      { status: 400 }
    );
  }

  const phoneWa = normalizeVePhone(rawPhone);
  const { data: row, error } = await supabase
    .from("otp_verifications")
    .select("id, code_hash, expires_at, attempts, verified_at")
    .eq("phone_wa", phoneWa)
    .is("verified_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!row) {
    return NextResponse.json(
      { ok: false, error: "No hay un código activo. Solicita uno nuevo." },
      { status: 404 }
    );
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { ok: false, error: "El código venció. Solicita uno nuevo." },
      { status: 410 }
    );
  }
  if (row.attempts >= 5) {
    return NextResponse.json(
      { ok: false, error: "Demasiados intentos fallidos. Solicita un nuevo código." },
      { status: 429 }
    );
  }

  const expectedHash = hashOtp(phoneWa, code);
  if (!hashesEqual(row.code_hash, expectedHash)) {
    await supabase
      .from("otp_verifications")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id);
    return NextResponse.json(
      { ok: false, error: "El código no coincide. Verifica los 6 dígitos." },
      { status: 400 }
    );
  }

  await supabase
    .from("otp_verifications")
    .update({ verified_at: new Date().toISOString() })
    .eq("id", row.id);

  return NextResponse.json({ ok: true, verified: true, phoneWa });
}
