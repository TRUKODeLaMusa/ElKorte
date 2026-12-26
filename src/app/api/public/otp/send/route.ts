import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { normalizeVePhone } from "@/lib/time";

function hashOtp(phoneWa: string, code: string): string {
  const pepper = process.env.CRON_SECRET || "el-korte-otp-pepper";
  return crypto.createHash("sha256").update(`${phoneWa}:${code}:${pepper}`).digest("hex");
}

// Rate limit básico en memoria por IP (ventana 60s)
const ipHits = new Map<string, { count: number; resetAt: number }>();
function checkIpRateLimit(req: Request, maxPerMin = 8): boolean {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt < now) {
    ipHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

/**
 * POST /api/public/otp/send
 * Genera OTP de 6 dígitos (CSPRNG), guarda SOLO el hash SHA-256 en otp_verifications
 * con TTL de 5 minutos y cooldown de 45s por teléfono.
 */
export async function POST(req: Request) {
  if (!checkIpRateLimit(req, 8)) {
    return NextResponse.json(
      { ok: false, error: "Demasiadas solicitudes. Espera un minuto e intenta de nuevo." },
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

  let body: { phoneWa?: string };
  try {
    body = (await req.json()) as { phoneWa?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const rawPhone = String(body.phoneWa || "").trim();
  if (rawPhone.replace(/\D/g, "").length < 10) {
    return NextResponse.json(
      { ok: false, error: "Ingresa un número de WhatsApp válido (+58 4XX...)." },
      { status: 400 }
    );
  }

  const phoneWa = normalizeVePhone(rawPhone);

  // Cooldown de 45s por teléfono para evitar spam / consumo de cuota WhatsApp
  const { data: recentOtp } = await supabase
    .from("otp_verifications")
    .select("created_at")
    .eq("phone_wa", phoneWa)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (recentOtp && Date.now() - new Date(recentOtp.created_at).getTime() < 45_000) {
    return NextResponse.json(
      { ok: false, error: "Espera 45 segundos antes de solicitar otro código." },
      { status: 429 }
    );
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(phoneWa, code);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Invalidar OTPs previos no verificados del mismo número
  await supabase
    .from("otp_verifications")
    .delete()
    .eq("phone_wa", phoneWa)
    .is("verified_at", null);

  const { data: insertedOtp, error: insertErr } = await supabase
    .from("otp_verifications")
    .insert({
      phone_wa: phoneWa,
      code_hash: codeHash,
      expires_at: expiresAt,
      attempts: 0,
    })
    .select("id")
    .single();

  if (insertErr) {
    return NextResponse.json({ ok: false, error: insertErr.message }, { status: 500 });
  }

  const waToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (waToken && waPhoneId) {
    const waRes = await fetch(
      `https://graph.facebook.com/v21.0/${waPhoneId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${waToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phoneWa.replace(/\D/g, ""),
          type: "text",
          text: {
            body: `Tu código de verificación El Korte es ${code}. Vence en 5 minutos.`,
          },
        }),
      }
    );
    if (!waRes.ok) {
      if (insertedOtp?.id) {
        await supabase.from("otp_verifications").delete().eq("id", insertedOtp.id);
      }
      const waErrBody = await waRes.json().catch(() => null);
      const waMsg = waErrBody?.error?.message || `HTTP ${waRes.status}`;
      return NextResponse.json(
        {
          ok: false,
          error: `No se pudo enviar el WhatsApp de verificación (${waMsg}).`,
        },
        { status: 502 }
      );
    }
    return NextResponse.json({
      ok: true,
      mode: "whatsapp_cloud",
      phoneWa,
      expiresAt,
    });
  }

  const demoOtpAllowed =
    process.env.OTP_DEMO_MODE === "true" ||
    (process.env.NODE_ENV !== "production" && !waPhoneId);

  if (!demoOtpAllowed) {
    if (insertedOtp?.id) {
      await supabase.from("otp_verifications").delete().eq("id", insertedOtp.id);
    }
    return NextResponse.json(
      {
        ok: false,
        error: "WhatsApp Cloud API no está configurado completamente en el servidor.",
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    mode: "mock",
    phoneWa,
    expiresAt,
    mockCode: code,
  });
}
