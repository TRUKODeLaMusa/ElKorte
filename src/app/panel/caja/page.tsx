"use client";

import { useMemo } from "react";
import { RefreshCw, Wallet } from "lucide-react";
import { useState } from "react";
import { PanelShell } from "@/components/PanelShell";
import { ElKorteMark } from "@/components/Brand";
import { BarberPoleIcon, BarberScissorsIcon } from "@/components/BarberIcons";
import { useElKorte } from "@/lib/store";
import {
  addDaysToDateKey,
  formatBs,
  formatCaracasTime,
  formatUsd,
  getCaracasTodayKey,
  toCaracasDateKey,
} from "@/lib/time";
import { PAYMENT_METHOD_LABELS, PaymentMethod } from "@/lib/types";

const VES_METHODS: PaymentMethod[] = ["PAGO_MOVIL", "EFECTIVO_BS", "PUNTO"];

export default function PanelCajaPage() {
  const { state, updateTenantSettings } = useElKorte();
  const tenant = state.tenants.find((t) => t.id === state.session?.tenantId);
  const isIndividualBarber = state.session?.role === "BARBER";
  const currentBarberId = state.session?.barberId;

  const [syncingBcv, setSyncingBcv] = useState(false);
  const [bcvMsg, setBcvMsg] = useState("");
  const [rangeFilter, setRangeFilter] = useState<"TODAY" | "WEEK" | "ALL">("ALL");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [barberFilter, setBarberFilter] = useState<string>(
    isIndividualBarber && currentBarberId ? currentBarberId : "ALL"
  );

  const branches = useMemo(() => {
    if (!tenant) return [];
    return state.branches.filter((br) => br.tenantId === tenant.id);
  }, [state.branches, tenant]);

  const barbers = useMemo(() => {
    if (!tenant) return [];
    return state.barbers.filter((b) => b.tenantId === tenant.id && b.role !== "SUPER_ADMIN");
  }, [state.barbers, tenant]);

  const completed = useMemo(() => {
    if (!tenant) return [];
    const today = getCaracasTodayKey();
    const weekStart = addDaysToDateKey(today, -6);
    const effectiveBarberFilter =
      isIndividualBarber && currentBarberId ? currentBarberId : barberFilter;
    const allowedByBranch =
      !isIndividualBarber && branchFilter !== "ALL"
        ? new Set(barbers.filter((b) => b.branchId === branchFilter).map((b) => b.id))
        : null;
    return state.appointments
      .filter((a) => {
        if (a.tenantId !== tenant.id || a.status !== "COMPLETED") return false;
        if (allowedByBranch && !allowedByBranch.has(a.barberId)) return false;
        if (effectiveBarberFilter !== "ALL" && a.barberId !== effectiveBarberFilter) return false;
        if (rangeFilter === "TODAY") return toCaracasDateKey(a.startAt) === today;
        if (rangeFilter === "WEEK") return toCaracasDateKey(a.startAt) >= weekStart;
        return true;
      })
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
  }, [state.appointments, tenant, rangeFilter, barberFilter, branchFilter, barbers, isIndividualBarber, currentBarberId]);

  const totals = useMemo(() => {
    let usdRef = 0;
    let vesTotal = 0;
    const currentRate = tenant?.exchangeRateBcv || 64.5;
    const byMethod: Partial<Record<PaymentMethod, { usd: number; ves: number }>> = {};
    for (const a of completed) {
      const rateUsed = a.exchangeRateSnapshot || currentRate;
      const vesAmt = a.currencyPaid === "VES" && typeof a.amountPaidRaw === "number"
        ? a.amountPaidRaw
        : a.amountUsdRef * rateUsed;
      usdRef += a.amountUsdRef;
      vesTotal += vesAmt;
      const m = a.paymentMethod || "EFECTIVO_USD";
      const prev = byMethod[m] || { usd: 0, ves: 0 };
      byMethod[m] = {
        usd: prev.usd + a.amountUsdRef,
        ves: prev.ves + vesAmt,
      };
    }
    return { usdRef, vesTotal, byMethod };
  }, [completed, tenant?.exchangeRateBcv]);

  if (!tenant) return <PanelShell>Sin barbería.</PanelShell>;

  const handleSyncBcv = async () => {
    setSyncingBcv(true);
    setBcvMsg("");
    try {
      const res = await fetch("/api/bcv");
      const data = await res.json();
      if (data.ok && data.rate) {
        updateTenantSettings(tenant.id, { exchangeRateBcv: Number(data.rate) });
        setBcvMsg(`BCV actualizado: ${Number(data.rate).toFixed(2)} Bs/$`);
      } else {
        setBcvMsg(data.error || "No se pudo actualizar; edítala manual.");
      }
    } catch {
      setBcvMsg("Sin conexión para consultar BCV.");
    } finally {
      setSyncingBcv(false);
    }
  };

  return (
    <PanelShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <ElKorteMark sizePx={40} />
            <div>
              <h1 className="flex items-center gap-2 font-display text-xl font-bold sm:text-2xl">
                Caja Bimoneda
                <BarberPoleIcon className="h-5 w-5" />
              </h1>
              <p className="text-xs text-[#9CA3AF]">
                Resumen claro en USD y Bolívares con tasa BCV editable del día.
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2 rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2">
              <span className="text-xs text-[#9CA3AF]">Tasa BCV:</span>
                <input
                type="number"
                step="0.1"
                min="0.01"
                disabled={isIndividualBarber}
                value={tenant.exchangeRateBcv}
                onChange={(e) =>
                  updateTenantSettings(tenant.id, {
                    exchangeRateBcv: Math.max(0.01, Number(e.target.value) || 0.01),
                  })
                }
                className="w-20 rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2 py-1 text-right font-display text-sm font-bold tabular-nums text-[#D4FF00] disabled:opacity-60"
              />
              <span className="text-xs text-[#9CA3AF]">Bs/$</span>
              {!isIndividualBarber && (
                <button
                  type="button"
                  onClick={handleSyncBcv}
                  disabled={syncingBcv}
                  title="Sincronizar tasa BCV oficial"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D4FF00] px-2.5 py-1 text-[11px] font-bold text-[#0B0D0F] hover:brightness-105 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${syncingBcv ? "animate-spin" : ""}`} />
                  BCV
                </button>
              )}
            </div>
            {bcvMsg && (
              <span className="text-[11px] text-[#25D366]">{bcvMsg}</span>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1F242B] bg-[#161A1E] p-3">
          <div className="flex items-center gap-1.5">
            {([
              { key: "TODAY", label: "Hoy" },
              { key: "WEEK", label: "7 días" },
              { key: "ALL", label: "Todo" },
            ] as const).map((item) => (
              <button
                key={item.key}
                onClick={() => setRangeFilter(item.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  rangeFilter === item.key
                    ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                    : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {!isIndividualBarber && (
            <div className="flex flex-wrap items-center gap-2">
              {branches.length > 1 && (
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-3 py-1.5 text-xs font-semibold text-[#F4F1EA]"
                >
                  <option value="ALL">Todas las sedes</option>
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={barberFilter}
                onChange={(e) => setBarberFilter(e.target.value)}
                className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-3 py-1.5 text-xs font-semibold text-[#F4F1EA]"
              >
                <option value="ALL">Todos los barberos</option>
                {barbers
                  .filter((b) => branchFilter === "ALL" || b.branchId === branchFilter)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#D4FF00]/40 bg-[#161A1E] p-5">
            <div className="text-xs text-[#9CA3AF]">Total cobrado (Ref USD)</div>
            <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#D4FF00]">
              {formatUsd(totals.usdRef)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5">
            <div className="text-xs text-[#9CA3AF]">Equivalente histórico en Bs</div>
            <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#F4F1EA]">
              {totals.vesTotal.toLocaleString("es-VE", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              Bs
            </div>
          </div>
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5">
            <div className="text-xs text-[#9CA3AF]">Servicios completados</div>
            <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#25D366]">
              {completed.length}
            </div>
          </div>
        </div>

        {/* Breakdown by method */}
        <section className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
            <BarberScissorsIcon className="h-5 w-5" /> Desglose por método
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => {
              const isVes = VES_METHODS.includes(m);
              const entry = totals.byMethod[m] || { usd: 0, ves: 0 };
              return (
                <div
                  key={m}
                  className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                    <span>{PAYMENT_METHOD_LABELS[m]}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                        isVes
                          ? "bg-[#D4FF00]/15 text-[#D4FF00]"
                          : "bg-[#25D366]/15 text-[#25D366]"
                      }`}
                    >
                      {isVes ? "Bs" : "USD"}
                    </span>
                  </div>
                  <div className="mt-1 font-display text-lg font-bold tabular-nums text-[#F4F1EA]">
                    {isVes
                      ? `${entry.ves.toLocaleString("es-VE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} Bs`
                      : formatUsd(entry.usd)}
                  </div>
                  <div className="text-[10px] tabular-nums text-[#9CA3AF]">
                    {isVes
                      ? `Ref. ${formatUsd(entry.usd)}`
                      : `Ref. ${formatBs(entry.usd, tenant.exchangeRateBcv)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Ledger */}
        <section className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5">
          <h2 className="mb-3 font-display text-base font-bold">Movimientos</h2>
          <div className="divide-y divide-[#1F242B]">
            {completed.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                    <span>{a.bookedForName}</span>
                    {a.discountReason && (a.discountUsd ?? 0) > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          a.discountReason === "LOYALTY"
                            ? "bg-[#D4FF00]/15 text-[#D4FF00]"
                            : "bg-[#25D366]/15 text-[#25D366]"
                        }`}
                      >
                        {a.discountReason === "LOYALTY" ? "Fidelidad" : "Referido"} -
                        {formatUsd(a.discountUsd ?? 0)}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    {formatCaracasTime(a.startAt)} ·{" "}
                    {a.paymentMethod
                      ? PAYMENT_METHOD_LABELS[a.paymentMethod]
                      : "Efectivo"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display font-bold tabular-nums text-[#D4FF00]">
                    {formatUsd(a.amountUsdRef)}
                  </div>
                  <div className="text-[11px] tabular-nums text-[#9CA3AF]">
                    {(() => {
                      const vesAmt =
                        a.currencyPaid === "VES" && typeof a.amountPaidRaw === "number"
                          ? a.amountPaidRaw
                          : a.amountUsdRef * (a.exchangeRateSnapshot || tenant.exchangeRateBcv);
                      return `${vesAmt.toLocaleString("es-VE", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} Bs`;
                    })()}
                  </div>
                </div>
              </div>
            ))}
            {completed.length === 0 && (
              <div className="py-6 text-center text-xs text-[#9CA3AF]">
                Aún no hay cobros registrados. Marca una cita como &quot;Cobrar&quot; en Agenda.
              </div>
            )}
          </div>
        </section>
      </div>
    </PanelShell>
  );
}
