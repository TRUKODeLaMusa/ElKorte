import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase";

/**
 * GET /api/cron/tick
 * Endpoint único para GitHub Actions / Supabase pg_cron (costo $0).
 * Limpia bloqueos HOLD vencidos y mantiene despierto el proyecto de Supabase Free Tier.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (isSupabaseConfigured) {
    return NextResponse.json(
      { error: "CRON_SECRET must be configured when Supabase is enabled." },
      { status: 401 }
    );
  }

  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured) {
    return NextResponse.json({
      ok: true,
      mode: "mock",
      timestamp: nowIso,
      cleanedHolds: 0,
      note: "Supabase no configurado aún; tick ejecutado en modo local.",
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY unavailable" },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("appointments")
    .delete()
    .eq("status", "HOLD")
    .lt("hold_expires_at", nowIso)
    .select("id");

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  let bcvUpdated: number | null = null;
  try {
    const bcvRes = await fetch("https://ve.dolarapi.com/v1/dolares/oficial", {
      cache: "no-store",
    });
    if (bcvRes.ok) {
      const bcvJson = (await bcvRes.json()) as { promedio?: number };
      const rate = Number(bcvJson?.promedio);
      if (rate > 0 && !Number.isNaN(rate)) {
        const rounded = Number(rate.toFixed(2));
        await supabase
          .from("tenants")
          .update({ exchange_rate_bcv: rounded })
          .neq("exchange_rate_bcv", rounded);
        bcvUpdated = rounded;
      }
    }
  } catch {
    // No bloquear el cron si ve.dolarapi.com no responde
  }

  return NextResponse.json({
    ok: true,
    mode: "supabase",
    timestamp: nowIso,
    cleanedHolds: data?.length ?? 0,
    bcvRate: bcvUpdated,
  });
}
