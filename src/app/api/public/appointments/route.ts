import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { generateShortToken, normalizeVePhone } from "@/lib/time";
import { DEFAULT_LOYALTY_CONFIG, LoyaltyConfig } from "@/lib/types";

function generateReferralCode(name: string): string {
  const base =
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .split(/\s+/)[0]
      ?.replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 7) || "KORTE";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const suffix =
    chars[crypto.randomInt(0, chars.length)] +
    chars[crypto.randomInt(0, chars.length)];
  return `${base}-${suffix}`;
}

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

/**
 * POST /api/public/appointments
 * Crea una cita real en Supabase protegida por EXCLUDE USING gist (anti-colisión).
 * Verifica cliente de confianza o OTP válido, aplica descuento de bienvenida por referido.
 */
export async function POST(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, mode: "mock", error: "SUPABASE_SERVICE_ROLE_KEY no configurada." },
      { status: 503 }
    );
  }

  let body: {
    tenantSlug?: string;
    barberId?: string;
    serviceId?: string;
    bookedForName?: string;
    phoneWa?: string;
    startAt?: string;
    endAt?: string;
    otpCode?: string;
    holdToken?: string;
    referralCodeUsed?: string;
    notes?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const tenantSlug = String(body.tenantSlug || "").trim();
  const barberId = String(body.barberId || "").trim();
  const serviceId = String(body.serviceId || "").trim();
  const bookedForName = String(body.bookedForName || "").trim();
  const rawPhone = String(body.phoneWa || "").trim();
  const startAt = String(body.startAt || "").trim();
  const endAt = String(body.endAt || "").trim();
  const otpCode = String(body.otpCode || "").trim();
  const holdToken = String(body.holdToken || "").trim();
  const referralCodeUsed = String(body.referralCodeUsed || "").trim().toUpperCase();

  if (
    !tenantSlug ||
    !barberId ||
    !serviceId ||
    bookedForName.length < 2 ||
    rawPhone.replace(/\D/g, "").length < 10 ||
    !startAt ||
    !endAt
  ) {
    return NextResponse.json(
      { ok: false, error: "Faltan datos obligatorios para confirmar la cita." },
      { status: 400 }
    );
  }

  const startMs = new Date(startAt).getTime();
  const endMs = new Date(endAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return NextResponse.json({ ok: false, error: "Horario inválido." }, { status: 400 });
  }

  const phoneWa = normalizeVePhone(rawPhone);

  // 1. Verificar tenant, barbero y servicio reales
  const { data: tenant, error: tenantErr } = await supabase
    .from("tenants")
    .select(
      "id, slug, name, status, emergency_mode, emergency_scenario, exchange_rate_bcv, loyalty_config_json"
    )
    .eq("slug", tenantSlug)
    .maybeSingle();

  if (tenantErr || !tenant) {
    return NextResponse.json({ ok: false, error: "Barbería no encontrada." }, { status: 404 });
  }
  if (
    tenant.status === "GRACE_PERIOD" ||
    tenant.status === "SUSPENDED" ||
    (tenant.emergency_mode &&
      (tenant.emergency_scenario === "POWER_OUTAGE" ||
        tenant.emergency_scenario === "CLOSED_TODAY"))
  ) {
    return NextResponse.json(
      { ok: false, error: "La agenda de esta barbería está pausada temporalmente." },
      { status: 403 }
    );
  }

  const [{ data: barber }, { data: service }] = await Promise.all([
    supabase
      .from("barbers")
      .select("id, tenant_id, is_active")
      .eq("id", barberId)
      .eq("tenant_id", tenant.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id, tenant_id, price_usd_ref, default_cycle_days, is_active")
      .eq("id", serviceId)
      .eq("tenant_id", tenant.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (!barber || !service) {
    return NextResponse.json(
      { ok: false, error: "Barbero o servicio no disponible." },
      { status: 400 }
    );
  }

  // 2. Buscar cliente existente (por tenant + teléfono)
  const { data: existingClients } = await supabase
    .from("clients")
    .select(
      "id, name, phone_wa, is_trusted, is_verified, last_cut_at, referral_reward_granted, referred_by_client_id, referral_code"
    )
    .eq("tenant_id", tenant.id)
    .eq("phone_wa", phoneWa);

  const trustedClient = (existingClients || []).find((c) => c.is_trusted);
  const matchingClient = (existingClients || []).find(
    (c) => c.name.trim().toLowerCase() === bookedForName.toLowerCase()
  );

  // 3. Si NO es cliente de confianza, validar OTP
  if (!trustedClient) {
    if (!/^\d{6}$/.test(otpCode)) {
      return NextResponse.json(
        { ok: false, error: "Ingresa el código OTP de 6 dígitos enviado a tu WhatsApp." },
        { status: 401 }
      );
    }

    const { data: otpRow } = await supabase
      .from("otp_verifications")
      .select("id, code_hash, expires_at, attempts, verified_at")
      .eq("phone_wa", phoneWa)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otpRow || new Date(otpRow.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { ok: false, error: "El código OTP venció o no existe. Solicita uno nuevo." },
        { status: 401 }
      );
    }
    if (otpRow.attempts >= 5) {
      return NextResponse.json(
        { ok: false, error: "Demasiados intentos fallidos. Solicita un nuevo código." },
        { status: 429 }
      );
    }
    const okHash = hashesEqual(otpRow.code_hash, hashOtp(phoneWa, otpCode));
    if (!okHash) {
      await supabase
        .from("otp_verifications")
        .update({ attempts: otpRow.attempts + 1 })
        .eq("id", otpRow.id);
      return NextResponse.json(
        { ok: false, error: "El código OTP no coincide." },
        { status: 400 }
      );
    }
    if (!otpRow.verified_at) {
      await supabase
        .from("otp_verifications")
        .update({ verified_at: new Date().toISOString() })
        .eq("id", otpRow.id);
    }
    // Consumir OTP tras usarlo para evitar reutilización en otra reserva
    await supabase.from("otp_verifications").delete().eq("id", otpRow.id);
  }

  // 4. Validar código de referido y calcular descuento de bienvenida
  const loyaltyCfg: LoyaltyConfig = {
    ...DEFAULT_LOYALTY_CONFIG,
    ...((tenant.loyalty_config_json as Partial<LoyaltyConfig> | null) || {}),
  };

  let referrerId: string | null = null;
  if (loyaltyCfg.referralEnabled && referralCodeUsed) {
    const { data: referrer } = await supabase
      .from("clients")
      .select("id, phone_wa")
      .eq("tenant_id", tenant.id)
      .eq("referral_code", referralCodeUsed)
      .maybeSingle();
    if (referrer && normalizeVePhone(referrer.phone_wa) !== phoneWa) {
      referrerId = referrer.id;
    }
  }

  const basePrice = Number(service.price_usd_ref);
  const welcomeEligible =
    Boolean(referrerId) &&
    loyaltyCfg.referredWelcomeUsd > 0 &&
    !matchingClient?.last_cut_at &&
    !matchingClient?.referral_reward_granted;
  const discountUsd = welcomeEligible
    ? Math.min(basePrice, Number(loyaltyCfg.referredWelcomeUsd.toFixed(2)))
    : 0;
  const finalAmountUsd = Math.max(0, Number((basePrice - discountUsd).toFixed(2)));

  // 5. Upsert del cliente
  let clientId: string;
  if (matchingClient) {
    clientId = matchingClient.id;
    const updates: Record<string, unknown> = { is_verified: true };
    if (!matchingClient.referred_by_client_id && !matchingClient.last_cut_at && referrerId) {
      updates.referred_by_client_id = referrerId;
    }
    if (!matchingClient.referral_code) {
      updates.referral_code = generateReferralCode(bookedForName);
    }
    await supabase.from("clients").update(updates).eq("id", clientId);
  } else {
    const { data: createdClient, error: clientErr } = await supabase
      .from("clients")
      .insert({
        tenant_id: tenant.id,
        name: bookedForName,
        phone_wa: phoneWa,
        is_verified: true,
        is_trusted: false,
        short_token: generateShortToken("cli"),
        referral_code: generateReferralCode(bookedForName),
        referred_by_client_id: referrerId,
        cycle_days: Number(service.default_cycle_days) || 21,
      })
      .select("id")
      .single();

    if (clientErr || !createdClient) {
      return NextResponse.json(
        { ok: false, error: clientErr?.message || "No se pudo registrar el cliente." },
        { status: 500 }
      );
    }
    clientId = createdClient.id;
  }

  // 6. Limpiar HOLDs vencidos y convertir HOLD activo (o insertar cita protegida por EXCLUDE USING gist)
  await supabase
    .from("appointments")
    .delete()
    .eq("status", "HOLD")
    .lt("hold_expires_at", new Date().toISOString());

  const shortToken = generateShortToken("ek");
  const selectCols =
    "id, short_token, status, start_at, end_at, amount_usd_ref, discount_usd, discount_reason";

  let apt: Record<string, unknown> | null = null;
  let aptErr: { code?: string; message?: string } | null = null;

  if (holdToken) {
    const { data: converted, error: convErr } = await supabase
      .from("appointments")
      .update({
        client_id: clientId,
        service_id: service.id,
        booked_for_name: bookedForName,
        phone_wa: phoneWa,
        start_at: new Date(startMs).toISOString(),
        end_at: new Date(endMs).toISOString(),
        status: "CONFIRMED",
        hold_expires_at: null,
        amount_usd_ref: finalAmountUsd,
        discount_usd: discountUsd,
        discount_reason: discountUsd > 0 ? "REFERRAL" : null,
        referral_code_used: referrerId ? referralCodeUsed : null,
        exchange_rate_snapshot: Number(tenant.exchange_rate_bcv),
        short_token: shortToken,
        notes: body.notes?.trim() || null,
      })
      .eq("short_token", holdToken)
      .eq("tenant_id", tenant.id)
      .eq("barber_id", barber.id)
      .eq("status", "HOLD")
      .gt("hold_expires_at", new Date().toISOString())
      .select(selectCols)
      .maybeSingle();

    if (convErr) {
      aptErr = convErr;
    } else if (converted) {
      apt = converted;
    }
  }

  if (!apt && !aptErr) {
    const { data: inserted, error: insErr } = await supabase
      .from("appointments")
      .insert({
        tenant_id: tenant.id,
        barber_id: barber.id,
        client_id: clientId,
        service_id: service.id,
        booked_for_name: bookedForName,
        phone_wa: phoneWa,
        start_at: new Date(startMs).toISOString(),
        end_at: new Date(endMs).toISOString(),
        status: "CONFIRMED",
        amount_usd_ref: finalAmountUsd,
        discount_usd: discountUsd,
        discount_reason: discountUsd > 0 ? "REFERRAL" : null,
        referral_code_used: referrerId ? referralCodeUsed : null,
        exchange_rate_snapshot: Number(tenant.exchange_rate_bcv),
        short_token: shortToken,
        notes: body.notes?.trim() || null,
      })
      .select(selectCols)
      .single();

    apt = inserted;
    aptErr = insErr;
  }

  if (aptErr) {
    const isCollision = aptErr.code === "23P01" || aptErr.message?.includes("no_overlapping");
    return NextResponse.json(
      {
        ok: false,
        error: isCollision
          ? "Ese turno acaba de ser ocupado por otro cliente. Elige otra hora."
          : aptErr.message,
      },
      { status: isCollision ? 409 : 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    mode: "supabase",
    appointment: apt,
  });
}
