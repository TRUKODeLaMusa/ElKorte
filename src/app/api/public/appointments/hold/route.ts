import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { generateShortToken } from "@/lib/time";

/**
 * POST /api/public/appointments/hold
 * Bloquea temporalmente un horario por 5 minutos (status = 'HOLD')
 * mientras el cliente completa su verificación OTP.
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
    startAt?: string;
    endAt?: string;
    previousHoldToken?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const tenantSlug = String(body.tenantSlug || "").trim();
  const barberId = String(body.barberId || "").trim();
  const serviceId = String(body.serviceId || "").trim();
  const startAt = String(body.startAt || "").trim();
  const endAt = String(body.endAt || "").trim();
  const previousHoldToken = String(body.previousHoldToken || "").trim();

  if (!tenantSlug || !barberId || !serviceId || !startAt || !endAt) {
    return NextResponse.json(
      { ok: false, error: "Faltan datos para bloquear el horario." },
      { status: 400 }
    );
  }

  const startMs = new Date(startAt).getTime();
  const endMs = new Date(endAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return NextResponse.json({ ok: false, error: "Horario inválido." }, { status: 400 });
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, status, emergency_mode, emergency_scenario, exchange_rate_bcv")
    .eq("slug", tenantSlug)
    .maybeSingle();

  if (!tenant) {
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
      .select("id")
      .eq("id", barberId)
      .eq("tenant_id", tenant.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id, price_usd_ref")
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

  // Limpiar HOLDs vencidos y liberar el HOLD previo del mismo usuario si existe
  await supabase
    .from("appointments")
    .delete()
    .eq("status", "HOLD")
    .lt("hold_expires_at", new Date().toISOString());

  if (previousHoldToken) {
    await supabase
      .from("appointments")
      .delete()
      .eq("short_token", previousHoldToken)
      .eq("status", "HOLD");
  }

  const holdToken = generateShortToken("hold");
  const holdExpiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const { error: insertErr } = await supabase.from("appointments").insert({
    tenant_id: tenant.id,
    barber_id: barber.id,
    service_id: service.id,
    booked_for_name: "Reserva en proceso",
    start_at: new Date(startMs).toISOString(),
    end_at: new Date(endMs).toISOString(),
    status: "HOLD",
    hold_expires_at: holdExpiresAt,
    amount_usd_ref: Number(service.price_usd_ref),
    exchange_rate_snapshot: Number(tenant.exchange_rate_bcv),
    short_token: holdToken,
  });

  if (insertErr) {
    const isCollision =
      insertErr.code === "23P01" || insertErr.message?.includes("no_overlapping");
    return NextResponse.json(
      {
        ok: false,
        error: isCollision
          ? "Ese turno acaba de ser tomado por otro cliente. Elige otra hora."
          : insertErr.message,
      },
      { status: isCollision ? 409 : 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    holdToken,
    holdExpiresAt,
  });
}
