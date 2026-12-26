import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * GET /api/public/appointments/[short_token]
 * Devuelve el estado público del turno por token (sin exponer teléfonos personales de barberos).
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ short_token: string }> }
) {
  const { short_token } = await context.params;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, mode: "mock", error: "SUPABASE_SERVICE_ROLE_KEY no configurada." },
      { status: 503 }
    );
  }

  const { data: apt, error } = await supabase
    .from("appointments")
    .select(
      "id, tenant_id, barber_id, client_id, service_id, booked_for_name, start_at, end_at, status, amount_usd_ref, discount_usd, discount_reason, exchange_rate_snapshot, short_token, created_at"
    )
    .eq("short_token", short_token)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!apt) {
    return NextResponse.json({ ok: false, error: "Turno no encontrado." }, { status: 404 });
  }

  const [tenantRes, barberRes, serviceRes, branchesRes, clientRes] = await Promise.all([
    supabase
      .from("tenants")
      .select(
        "id, slug, name, city, whatsapp_admin, cancel_window_hours, exchange_rate_bcv, delay_minutes, pago_movil_json, loyalty_config_json"
      )
      .eq("id", apt.tenant_id)
      .maybeSingle(),
    supabase
      .from("barbers")
      .select("id, branch_id, name, specialty")
      .eq("id", apt.barber_id)
      .maybeSingle(),
    apt.service_id
      ? supabase
          .from("services")
          .select("id, name, duration_min, buffer_min, price_usd_ref")
          .eq("id", apt.service_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("branches")
      .select("id, name, address, maps_url")
      .eq("tenant_id", apt.tenant_id),
    apt.client_id
      ? supabase
          .from("clients")
          .select("id, loyalty_stamps, loyalty_rewards_claimed, referral_code")
          .eq("id", apt.client_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (!tenantRes.data) {
    return NextResponse.json({ ok: false, error: "Barbería no encontrada." }, { status: 404 });
  }

  const branchList = branchesRes.data ?? [];
  const matchedBranch =
    (barberRes.data?.branch_id
      ? branchList.find((br) => br.id === barberRes.data?.branch_id)
      : undefined) ||
    branchList[0] ||
    null;

  return NextResponse.json({
    ok: true,
    mode: "supabase",
    appointment: apt,
    tenant: tenantRes.data,
    barber: barberRes.data,
    service: serviceRes.data,
    branch: matchedBranch,
    client: clientRes.data,
  });
}
