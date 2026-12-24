import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * GET /api/public/tenant/[slug]
 * Devuelve únicamente campos públicos de la barbería (sin email_google,
 * sin whatsapp_admin privado, sin cuotas ni datos de facturación).
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    return NextResponse.json(
      { ok: false, mode: "mock", error: "SUPABASE_SERVICE_ROLE_KEY no configurada." },
      { status: 503 }
    );
  }

  const { data: tenant, error: tenantErr } = await supabase
    .from("tenants")
    .select(
      "id, slug, name, tagline, city, whatsapp_admin, logo_url, banner_url, status, cancel_window_hours, exchange_rate_bcv, delay_minutes, emergency_mode, emergency_scenario, emergency_message, pago_movil_json, loyalty_config_json"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (tenantErr) {
    return NextResponse.json({ ok: false, error: tenantErr.message }, { status: 500 });
  }
  if (!tenant) {
    return NextResponse.json({ ok: false, error: "Barbería no encontrada." }, { status: 404 });
  }

  const [branchesRes, barbersRes, servicesRes, busyRes] = await Promise.all([
    supabase
      .from("branches")
      .select("id, name, address, maps_url")
      .eq("tenant_id", tenant.id),
    supabase
      .from("barbers")
      .select("id, branch_id, name, specialty, avatar_url, schedule_json")
      .eq("tenant_id", tenant.id)
      .eq("is_active", true)
      .neq("role", "SUPER_ADMIN"),
    supabase
      .from("services")
      .select(
        "id, barber_id, name, description, duration_min, buffer_min, price_usd_ref, default_cycle_days"
      )
      .eq("tenant_id", tenant.id)
      .eq("is_active", true),
    supabase
      .from("appointments")
      .select("id, barber_id, start_at, end_at, status, hold_expires_at")
      .eq("tenant_id", tenant.id)
      .in("status", ["HOLD", "PENDING", "CONFIRMED", "IN_CHAIR"])
      .gte("end_at", new Date().toISOString()),
  ]);

  if (branchesRes.error || barbersRes.error || servicesRes.error || busyRes.error) {
    return NextResponse.json(
      { ok: false, error: "No se pudo cargar el catálogo público." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    mode: "supabase",
    tenant,
    branches: branchesRes.data ?? [],
    barbers: barbersRes.data ?? [],
    services: servicesRes.data ?? [],
    busySlots: busyRes.data ?? [],
  });
}
