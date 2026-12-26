"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageCircle,
  Play,
  Plus,
  X,
  ZapOff,
} from "lucide-react";
import { PanelShell } from "@/components/PanelShell";
import { ElKorteMark } from "@/components/Brand";
import { BarberClipperIcon, BarberPoleIcon, BarberToolStrip } from "@/components/BarberIcons";
import { useElKorte } from "@/lib/store";
import {
  buildWaLink,
  caracasLocalToUtcIso,
  formatBs,
  formatCaracasTime,
  formatUsd,
  getCaracasTodayKey,
  isSameDayCaracas,
} from "@/lib/time";
import {
  DEFAULT_LOYALTY_CONFIG,
  EmergencyScenario,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  STATUS_LABELS,
} from "@/lib/types";

const EMERGENCY_PRESETS: Record<EmergencyScenario, { label: string; msg: string }> = {
  POWER_OUTAGE: {
    label: "Se fue la luz",
    msg: "Estamos sin energía eléctrica en el local. Te avisamos apenas regrese la luz para reubicar tu turno.",
  },
  DELAY: {
    label: "Retraso +30 min",
    msg: "Llevamos un retraso operativo de ~30 min en sala. Gracias por tu paciencia, te respetamos tu silla.",
  },
  CLOSED_TODAY: {
    label: "Cerrado hoy",
    msg: "Por motivos de fuerza mayor cerramos el resto de la jornada de hoy. Escríbenos para reagendar.",
  },
};

export default function PanelAgendaPage() {
  const {
    state,
    createAppointment,
    updateAppointmentStatus,
    setTenantDelay,
    setTenantEmergency,
  } = useElKorte();

  const tenant = state.tenants.find((t) => t.id === state.session?.tenantId);
  const branches = state.branches.filter((br) => br.tenantId === tenant?.id);
  const barbers = state.barbers.filter(
    (b) => b.tenantId === tenant?.id && b.role !== "SUPER_ADMIN" && b.isActive
  );
  const services = state.services.filter((s) => s.tenantId === tenant?.id && s.isActive);
  const todayKey = getCaracasTodayKey();

  const isIndividualBarber = state.session?.role === "BARBER";
  const currentBarberId = state.session?.barberId;

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("+58");
  const [walkTime, setWalkTime] = useState("11:00");
  const [walkServiceId, setWalkServiceId] = useState(services[0]?.id || "");
  const [walkBarberId, setWalkBarberId] = useState(
    isIndividualBarber && currentBarberId ? currentBarberId : barbers[0]?.id || ""
  );
  const [walkError, setWalkError] = useState("");
  const [confirmCancelAptId, setConfirmCancelAptId] = useState<string | null>(null);

  const [payModalId, setPayModalId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("PAGO_MOVIL");
  const [payCurrency, setPayCurrency] = useState<"USD" | "VES">("VES");
  const [selectedDiscount, setSelectedDiscount] = useState<"NONE" | "LOYALTY" | "REFERRAL">("NONE");

  const [showEmergency, setShowEmergency] = useState(false);

  const dayAppointments = useMemo(() => {
    if (!tenant) return [];
    const allowedBarberIds =
      !isIndividualBarber && branchFilter !== "ALL"
        ? new Set(
            state.barbers
              .filter((b) => b.tenantId === tenant.id && b.branchId === branchFilter)
              .map((b) => b.id)
          )
        : null;
    return state.appointments
      .filter(
        (a) =>
          a.tenantId === tenant.id &&
          isSameDayCaracas(a.startAt, selectedDate) &&
          (!isIndividualBarber || !currentBarberId || a.barberId === currentBarberId) &&
          (!allowedBarberIds || allowedBarberIds.has(a.barberId))
      )
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [state.appointments, state.barbers, tenant, selectedDate, isIndividualBarber, currentBarberId, branchFilter]);

  if (!tenant) {
    return <PanelShell>Sin barbería asignada.</PanelShell>;
  }

  const handleWalkIn = () => {
    setWalkError("");
    const srv = services.find((s) => s.id === (walkServiceId || services[0]?.id));
    const targetBarberId =
      isIndividualBarber && currentBarberId
        ? currentBarberId
        : walkBarberId || barbers[0]?.id;
    const brb = barbers.find((b) => b.id === targetBarberId);
    if (!srv || !brb) {
      setWalkError("Selecciona un servicio y un barbero activo.");
      return;
    }
    const startDate =
      selectedDate === todayKey
        ? new Date()
        : new Date(caracasLocalToUtcIso(selectedDate, walkTime || "11:00"));
    const endDate = new Date(startDate.getTime() + srv.durationMin * 60000);
    const created = createAppointment({
      tenantId: tenant.id,
      barberId: brb.id,
      serviceId: srv.id,
      bookedForName: walkName.trim() || "Cliente Walk-in",
      phoneWa: walkPhone.replace(/\D/g, "").length >= 10 ? walkPhone : "",
      startAt: startDate.toISOString(),
      endAt: endDate.toISOString(),
      amountUsdRef: srv.priceUsdRef,
      status: "IN_CHAIR",
    });
    if (!created) {
      setWalkError("Ese barbero ya tiene una cita activa en ese horario.");
      return;
    }
    setWalkName("");
    setWalkPhone("+58");
    setWalkError("");
    setShowWalkIn(false);
  };

  const payTarget = state.appointments.find((a) => a.id === payModalId);
  const payClient = payTarget?.clientId
    ? state.clients.find((c) => c.id === payTarget.clientId)
    : undefined;
  const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant.loyalty || {}) };

  const loyaltyEligible =
    loyaltyCfg.enabled &&
    Boolean(payClient) &&
    (payClient?.loyaltyStamps ?? 0) >= loyaltyCfg.stampsRequired;
  const referralCreditAvail =
    loyaltyCfg.referralEnabled && payClient ? payClient.referralCreditUsd ?? 0 : 0;

  const computeLoyaltyDiscountUsd = (baseUsd: number) => {
    if (loyaltyCfg.rewardType === "FREE_SERVICE") return baseUsd;
    if (loyaltyCfg.rewardType === "PERCENT") {
      return Number(((baseUsd * Math.min(100, loyaltyCfg.rewardValue)) / 100).toFixed(2));
    }
    return Math.min(baseUsd, loyaltyCfg.rewardValue);
  };

  const activeDiscountUsd = payTarget
    ? selectedDiscount === "LOYALTY" && loyaltyEligible
      ? computeLoyaltyDiscountUsd(payTarget.amountUsdRef)
      : selectedDiscount === "REFERRAL" && referralCreditAvail > 0
        ? Math.min(payTarget.amountUsdRef, referralCreditAvail)
        : 0
    : 0;
  const netPayUsd = payTarget
    ? Math.max(0, Number((payTarget.amountUsdRef - activeDiscountUsd).toFixed(2)))
    : 0;

  const handleConfirmPayment = () => {
    if (!payTarget) return;
    const raw =
      payCurrency === "USD"
        ? netPayUsd
        : Number((netPayUsd * tenant.exchangeRateBcv).toFixed(2));
    updateAppointmentStatus(payTarget.id, "COMPLETED", {
      method: payMethod,
      currency: payCurrency,
      amountRaw: raw,
      ...(selectedDiscount !== "NONE" && activeDiscountUsd > 0
        ? { discount: { reason: selectedDiscount, amountUsd: activeDiscountUsd } }
        : {}),
    });
    setPayModalId(null);
    setSelectedDiscount("NONE");
  };

  return (
    <PanelShell>
      <div className="space-y-5">
        {/* Header & Quick Controls */}
        <div className="relative overflow-hidden rounded-2xl border border-[#D4FF00]/20 bg-[#161A1E] p-4 sm:p-5">
          <img
            src={tenant.bannerUrl || "/images/hero-tools.jpg"}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-18"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0D0F]/95 via-[#0B0D0F]/85 to-[#0B0D0F]/65" />
          <div className="relative flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              {tenant.logoUrl ? (
                <div
                  style={{ width: 44, height: 44, minWidth: 44, minHeight: 44 }}
                  className="shrink-0 overflow-hidden rounded-xl border border-[#D4FF00]/50 bg-[#0B0D0F]"
                >
                  <img
                    src={tenant.logoUrl}
                    alt={tenant.name}
                    width={44}
                    height={44}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
              ) : (
                <ElKorteMark sizePx={44} />
              )}
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-bold sm:text-2xl">
                  {tenant.name}
                </h1>
                <p className="text-xs text-[#C9CDD3]">
                  Agenda del día · Hora Caracas (UTC-4) · Tasa{" "}
                  <span className="tabular-nums font-semibold text-[#D4FF00]">
                    {tenant.exchangeRateBcv.toFixed(2)} Bs/$
                  </span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWalkError("");
                  setShowWalkIn(true);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4FF00] px-4 py-2.5 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
              >
                <Plus className="h-4 w-4" /> Walk-in (2 toques)
              </button>
              {!isIndividualBarber && (
                <button
                  type="button"
                  onClick={() => setShowEmergency(true)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    tenant.emergencyMode
                      ? "bg-red-500 text-white"
                      : "border border-red-500/50 bg-red-950/50 text-red-300 hover:bg-red-500/20"
                  }`}
                >
                  <ZapOff className="h-4 w-4" />
                  {tenant.emergencyMode ? "Emergencia ACTIVA" : "Modo Emergencia"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Delay & Date Row */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#F4F1EA]"
            />
            {!isIndividualBarber && branches.length > 1 && (
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2.5 py-1.5 text-xs font-semibold text-[#F4F1EA]"
              >
                <option value="ALL">Todas las sedes</option>
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name}
                  </option>
                ))}
              </select>
            )}
            <span className="text-xs text-[#9CA3AF]">
              {dayAppointments.length} turnos
            </span>
          </div>
          {!isIndividualBarber && (
            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-[11px] text-[#9CA3AF]">Sala:</span>
              {[0, 15, 30].map((min) => (
                <button
                  type="button"
                  key={min}
                  onClick={() => setTenantDelay(tenant.id, min)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                    tenant.delayMinutes === min
                      ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                      : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF]"
                  }`}
                >
                  {min === 0 ? "Al día" : `+${min}m`}
                </button>
              ))}
            </div>
          )}
        </div>

        {tenant.emergencyMode && (
          <div className="flex flex-col justify-between gap-2 rounded-2xl border border-red-500/50 bg-red-950/30 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="text-xs">
                <div className="font-bold text-red-300">Agenda pausada por emergencia</div>
                <div className="text-[#C9CDD3]">{tenant.emergencyMessage}</div>
              </div>
            </div>
            <button
              onClick={() => {
                if (tenant.emergencyScenario === "DELAY") {
                  setTenantDelay(tenant.id, 0);
                }
                setTenantEmergency(tenant.id, false, null, "");
              }}
              className="shrink-0 rounded-lg bg-[#F4F1EA] px-3 py-1.5 text-xs font-bold text-[#0B0D0F]"
            >
              Reanudar agenda
            </button>
          </div>
        )}

        {/* Agenda list */}
        <div className="space-y-3">
          {dayAppointments.map((apt) => {
            const srv = state.services.find((s) => s.id === apt.serviceId);
            const brb = state.barbers.find((b) => b.id === apt.barberId);
            const isActive = apt.status === "IN_CHAIR";
            return (
              <div
                key={apt.id}
                className={`rounded-2xl border p-4 transition ${
                  isActive
                    ? "border-[#D4FF00] bg-[#161A1E] shadow-lg shadow-[#D4FF00]/5"
                    : "border-[#1F242B] bg-[#161A1E]"
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-center">
                      <div className="font-display text-sm font-bold tabular-nums text-[#D4FF00]">
                        {formatCaracasTime(apt.startAt)}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        {srv?.durationMin || 40}m
                      </div>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold">
                          {apt.bookedForName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? "bg-[#D4FF00] text-[#0B0D0F]"
                              : apt.status === "COMPLETED"
                                ? "bg-[#25D366]/20 text-[#25D366]"
                                : apt.status === "CANCELLED" || apt.status === "NO_SHOW"
                                  ? "bg-red-500/20 text-red-400"
                                  : "bg-[#0B0D0F] text-[#C9CDD3]"
                          }`}
                        >
                          {STATUS_LABELS[apt.status]}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#9CA3AF]">
                        {srv?.name || "Corte"} · {brb?.name || "Barbero"} ·{" "}
                        <span className="tabular-nums text-[#F4F1EA]">
                          {formatUsd(apt.amountUsdRef)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWaLink(
                        apt.phoneWa,
                        `Hola ${apt.bookedForName}! Te escribimos de ${tenant.name} sobre tu turno de las ${formatCaracasTime(
                          apt.startAt
                        )}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#25D366]/15 px-2.5 py-1.5 text-xs font-bold text-[#25D366] hover:bg-[#25D366]/25"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WA
                    </a>
                    {(apt.status === "CONFIRMED" || apt.status === "PENDING") && (
                      <button
                        onClick={() => updateAppointmentStatus(apt.id, "IN_CHAIR")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#D4FF00] px-3 py-1.5 text-xs font-bold text-[#0B0D0F]"
                      >
                        <Play className="h-3.5 w-3.5" /> En silla
                      </button>
                    )}
                    {apt.status !== "COMPLETED" &&
                      apt.status !== "CANCELLED" &&
                      apt.status !== "NO_SHOW" && (
                        <button
                          onClick={() => {
                            setSelectedDiscount("NONE");
                            setPayModalId(apt.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#25D366]/40 bg-[#0B0D0F] px-3 py-1.5 text-xs font-bold text-[#25D366]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Cobrar
                        </button>
                      )}
                    {(apt.status === "CONFIRMED" ||
                      apt.status === "PENDING" ||
                      apt.status === "IN_CHAIR") && (
                      <button
                        onClick={() => updateAppointmentStatus(apt.id, "NO_SHOW")}
                        className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2.5 py-1.5 text-[11px] text-[#9CA3AF] hover:text-red-400"
                      >
                        No vino
                      </button>
                    )}
                    {(apt.status === "CONFIRMED" || apt.status === "PENDING") && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmCancelAptId === apt.id) {
                            updateAppointmentStatus(apt.id, "CANCELLED");
                            setConfirmCancelAptId(null);
                          } else {
                            setConfirmCancelAptId(apt.id);
                          }
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          confirmCancelAptId === apt.id
                            ? "border-red-500 bg-red-600 text-white"
                            : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF] hover:text-red-400"
                        }`}
                      >
                        {confirmCancelAptId === apt.id ? "¿Seguro?" : "Cancelar"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {dayAppointments.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#D4FF00]/30 bg-[#161A1E]/50 p-10 text-center text-sm text-[#9CA3AF]">
              <BarberPoleIcon className="mx-auto mb-3 h-10 w-10" />
              Sin citas registradas para este día. Usa <strong>+ Walk-in</strong> para sentar a alguien ahora.
            </div>
          )}
        </div>
      </div>

      {/* Modal Walk-in */}
      {showWalkIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">+ Sentar Walk-in</h2>
              <button onClick={() => setShowWalkIn(false)}><X className="h-5 w-5 text-[#9CA3AF]" /></button>
            </div>
            <input
              type="text"
              value={walkName}
              onChange={(e) => setWalkName(e.target.value)}
              placeholder="Nombre del cliente"
              className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2.5 text-sm"
            />
            <input
              type="tel"
              value={walkPhone}
              onChange={(e) => setWalkPhone(e.target.value)}
              placeholder="WhatsApp (opcional)"
              className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2.5 text-sm tabular-nums"
            />
            {selectedDate !== todayKey && (
              <label className="block text-[11px] text-[#9CA3AF]">
                Hora del turno ({selectedDate})
                <input
                  type="time"
                  value={walkTime}
                  onChange={(e) => setWalkTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm font-bold tabular-nums text-[#D4FF00]"
                />
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={walkServiceId || services[0]?.id}
                onChange={(e) => setWalkServiceId(e.target.value)}
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2.5 text-xs"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatUsd(s.priceUsdRef)})
                  </option>
                ))}
              </select>
              <select
                value={
                  isIndividualBarber && currentBarberId
                    ? currentBarberId
                    : walkBarberId || barbers[0]?.id
                }
                disabled={isIndividualBarber}
                onChange={(e) => setWalkBarberId(e.target.value)}
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2.5 text-xs disabled:opacity-60"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            {walkError && (
              <div className="text-xs font-semibold text-red-400">{walkError}</div>
            )}
            <button
              type="button"
              onClick={handleWalkIn}
              className="w-full rounded-xl bg-[#D4FF00] py-3 text-sm font-bold text-[#0B0D0F]"
            >
              Sentar ahora (EN SILLA)
            </button>
          </div>
        </div>
      )}

      {/* Modal Cobro Bimoneda */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Registrar cobro</h2>
              <button onClick={() => setPayModalId(null)}><X className="h-5 w-5 text-[#9CA3AF]" /></button>
            </div>
            <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3 text-sm space-y-1.5">
              <div className="font-bold">{payTarget.bookedForName}</div>
              {(payTarget.discountUsd ?? 0) > 0 && (
                <div className="flex justify-between text-xs text-[#25D366]">
                  <span>
                    {payTarget.discountReason === "LOYALTY"
                      ? "Fidelidad ya aplicada"
                      : "Bienvenida referido aplicada"}
                  </span>
                  <span className="font-bold tabular-nums">
                    -{formatUsd(payTarget.discountUsd ?? 0)}
                  </span>
                </div>
              )}
              {activeDiscountUsd > 0 && (
                <div className="flex justify-between text-xs text-[#25D366]">
                  <span>
                    Descuento {selectedDiscount === "LOYALTY" ? "Fidelidad" : "Referido"}
                  </span>
                  <span className="font-bold tabular-nums">-{formatUsd(activeDiscountUsd)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-[#9CA3AF]">
                <span>
                  Total USD:{" "}
                  <strong className="tabular-nums text-[#D4FF00]">{formatUsd(netPayUsd)}</strong>
                </span>
                <span>
                  Total Bs:{" "}
                  <strong className="tabular-nums text-[#F4F1EA]">
                    {formatBs(netPayUsd, tenant.exchangeRateBcv)}
                  </strong>
                </span>
              </div>
            </div>

            {(loyaltyEligible || referralCreditAvail > 0) && (
              <div className="space-y-1.5 rounded-xl border border-[#D4FF00]/30 bg-[#0B0D0F] p-3">
                <div className="text-[11px] font-bold text-[#D4FF00]">
                  Beneficios disponibles del cliente
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDiscount("NONE")}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                      selectedDiscount === "NONE"
                        ? "border-[#F4F1EA] bg-[#161A1E] text-[#F4F1EA]"
                        : "border-[#1F242B] text-[#9CA3AF]"
                    }`}
                  >
                    Sin descuento
                  </button>
                  {loyaltyEligible && (
                    <button
                      type="button"
                      onClick={() => setSelectedDiscount("LOYALTY")}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                        selectedDiscount === "LOYALTY"
                          ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                          : "border-[#D4FF00]/40 bg-[#D4FF00]/10 text-[#D4FF00]"
                      }`}
                    >
                      Canjear sellos (-{formatUsd(computeLoyaltyDiscountUsd(payTarget.amountUsdRef))})
                    </button>
                  )}
                  {referralCreditAvail > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDiscount("REFERRAL")}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                        selectedDiscount === "REFERRAL"
                          ? "border-[#25D366] bg-[#25D366] text-[#0B0D0F]"
                          : "border-[#25D366]/40 bg-[#25D366]/10 text-[#25D366]"
                      }`}
                    >
                      Usar referido (-{formatUsd(Math.min(payTarget.amountUsdRef, referralCreditAvail))})
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {(["VES", "USD"] as const).map((cur) => (
                <button
                  key={cur}
                  onClick={() => setPayCurrency(cur)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    payCurrency === cur
                      ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                      : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF]"
                  }`}
                >
                  Cobrado en {cur}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    payMethod === m
                      ? "border-[#25D366] bg-[#25D366]/15 text-[#25D366]"
                      : "border-[#1F242B] bg-[#0B0D0F] text-[#C9CDD3]"
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
            <button
              onClick={handleConfirmPayment}
              className="w-full rounded-xl bg-[#25D366] py-3 text-sm font-bold text-[#0B0D0F]"
            >
              Completar y guardar en caja
            </button>
          </div>
        </div>
      )}

      {/* Modal Modo Emergencia (3 escenarios Venezuela) */}
      {showEmergency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#161A1E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-red-400">
                Modo Emergencia
              </h2>
              <button onClick={() => setShowEmergency(false)}><X className="h-5 w-5 text-[#9CA3AF]" /></button>
            </div>
            <p className="text-xs text-[#C9CDD3]">
              Elige el escenario para pausar nuevas reservas y generar el aviso listo para WhatsApp:
            </p>
            <div className="space-y-2">
              {(Object.keys(EMERGENCY_PRESETS) as EmergencyScenario[]).map((key) => (
                <button
                  key={key}
                  onClick={() => {
                    const preset = EMERGENCY_PRESETS[key];
                    setTenantEmergency(tenant.id, true, key, preset.msg);
                    if (key === "DELAY") setTenantDelay(tenant.id, 30);
                    setShowEmergency(false);
                  }}
                  className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3 text-left hover:border-red-400 transition"
                >
                  <div className="font-display text-sm font-bold text-[#F4F1EA]">
                    {EMERGENCY_PRESETS[key].label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9CA3AF]">
                    {EMERGENCY_PRESETS[key].msg}
                  </div>
                </button>
              ))}
            </div>
            {tenant.emergencyMode && (
              <a
                href={buildWaLink(
                  "",
                  `AVISO ${tenant.name.toUpperCase()}: ${tenant.emergencyMessage}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] py-2.5 text-xs font-bold text-[#0B0D0F]"
              >
                <MessageCircle className="h-4 w-4" /> Compartir aviso por WhatsApp
              </a>
            )}
          </div>
        </div>
      )}
    </PanelShell>
  );
}
