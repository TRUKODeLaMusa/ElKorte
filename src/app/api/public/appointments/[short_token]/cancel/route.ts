import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * POST /api/public/appointments/[short_token]/cancel
 * Permite al cliente cancelar su turno si está dentro de la ventana permitida.
 */
export async function POST(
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
    .select("id, tenant_id, start_at, status")
    .eq("short_token", short_token)
    .maybeSingle();

  if (error || !apt) {
    return NextResponse.json({ ok: false, error: "Turno no encontrado." }, { status: 404 });
  }

  if (["CANCELLED", "COMPLETED", "NO_SHOW", "IN_CHAIR"].includes(apt.status)) {
    return NextResponse.json(
      { ok: false, error: "Este turno ya no se puede cancelar en línea." },
      { status: 409 }
    );
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("cancel_window_hours")
    .eq("id", apt.tenant_id)
    .maybeSingle();

  const windowHours = Number(tenant?.cancel_window_hours ?? 6);
  const hoursUntil = (new Date(apt.start_at).getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursUntil < windowHours) {
    return NextResponse.json(
      {
        ok: false,
        error: `Fuera de la ventana mínima de cancelación (${windowHours}h). Avisa por WhatsApp.`,
      },
      { status: 403 }
    );
  }

  const { error: updErr } = await supabase
    .from("appointments")
    .update({ status: "CANCELLED" })
    .eq("id", apt.id);

  if (updErr) {
    return NextResponse.json({ ok: false, error: updErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, status: "CANCELLED" });
}
