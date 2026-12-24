import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { normalizeVePhone } from "@/lib/time";

/**
 * POST /api/public/tenant/[slug]/lookup
 * Verifica de forma segura si un teléfono es cliente de confianza (para saltar OTP)
 * y/o si un código de referido es válido para esta barbería, sin exponer datos privados.
 */
export async function POST(
  req: Request,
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

  let body: { phoneWa?: string; referralCode?: string };
  try {
    body = (await req.json()) as { phoneWa?: string; referralCode?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (!tenant) {
    return NextResponse.json({ ok: false, error: "Barbería no encontrada." }, { status: 404 });
  }

  const rawPhone = String(body.phoneWa || "").trim();
  const normalizedPhone =
    rawPhone.replace(/\D/g, "").length >= 10 ? normalizeVePhone(rawPhone) : "";
  const cleanRef = String(body.referralCode || "").trim().toUpperCase();

  let trustedClient: { name: string; hasLastCut: boolean } | null = null;
  if (normalizedPhone) {
    const { data: clients } = await supabase
      .from("clients")
      .select("name, is_trusted, last_cut_at")
      .eq("tenant_id", tenant.id)
      .eq("phone_wa", normalizedPhone);

    const trusted = (clients || []).find((c) => c.is_trusted);
    if (trusted) {
      trustedClient = {
        name: trusted.name,
        hasLastCut: Boolean(trusted.last_cut_at),
      };
    }
  }

  let referrer: { name: string; isSelfReferral: boolean } | null = null;
  if (cleanRef) {
    const { data: refRow } = await supabase
      .from("clients")
      .select("name, phone_wa")
      .eq("tenant_id", tenant.id)
      .eq("referral_code", cleanRef)
      .maybeSingle();

    if (refRow) {
      referrer = {
        name: refRow.name.split(/\s+/)[0] || refRow.name,
        isSelfReferral: Boolean(
          normalizedPhone && normalizeVePhone(refRow.phone_wa) === normalizedPhone
        ),
      };
    }
  }

  return NextResponse.json({
    ok: true,
    trustedClient,
    referrer,
  });
}
