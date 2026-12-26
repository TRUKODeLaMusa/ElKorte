"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  MessageCircle,
  RotateCcw,
  Share2,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useElKorte } from "@/lib/store";
import { ElKorteLogo, ElKorteMark } from "@/components/Brand";
import { BarberToolStrip } from "@/components/BarberIcons";
import {
  buildWaLink,
  formatBs,
  formatCaracasDate,
  formatCaracasTime,
  formatUsd,
  getPublicBookingUrl,
} from "@/lib/time";
import { downloadIcsFile, generateIcsContent } from "@/lib/ics";
import {
  Appointment,
  Barber,
  Branch,
  Client,
  DEFAULT_LOYALTY_CONFIG,
  Service,
  STATUS_LABELS,
  Tenant,
} from "@/lib/types";

export default function ReservaStatusPage() {
  const params = useParams<{ short_token: string }>();
  const { state, hydrated, cancelAppointment } = useElKorte();
  const [copiedPm, setCopiedPm] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [remoteLoading, setRemoteLoading] = useState(true);
  const [remoteMode, setRemoteMode] = useState(false);
  const [remoteError, setRemoteError] = useState("");
  const [remoteApt, setRemoteApt] = useState<Appointment | null>(null);
  const [remoteTenant, setRemoteTenant] = useState<Tenant | null>(null);
  const [remoteBarber, setRemoteBarber] = useState<Barber | null>(null);
  const [remoteService, setRemoteService] = useState<Service | null>(null);
  const [remoteBranch, setRemoteBranch] = useState<Branch | null>(null);
  const [remoteClient, setRemoteClient] = useState<Client | null>(null);

  const token = params?.short_token;

  useEffect(() => {
    if (!token) {
      setRemoteLoading(false);
      return;
    }
    let cancelled = false;
    fetch(`/api/public/appointments/${encodeURIComponent(token)}`, {
      signal: AbortSignal.timeout(6000),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok || data.mode !== "supabase" || !data.appointment || !data.tenant) {
          return;
        }
        const a = data.appointment;
        const t = data.tenant;
        setRemoteApt({
          id: a.id,
          tenantId: a.tenant_id,
          barberId: a.barber_id,
          clientId: a.client_id,
          serviceId: a.service_id,
          bookedForName: a.booked_for_name,
          phoneWa: "",
          startAt: a.start_at,
          endAt: a.end_at,
          status: a.status,
          amountUsdRef: Number(a.amount_usd_ref),
          discountUsd: Number(a.discount_usd ?? 0),
          discountReason: a.discount_reason || undefined,
          exchangeRateSnapshot: Number(a.exchange_rate_snapshot ?? t.exchange_rate_bcv),
          reminderSent: false,
          shortToken: a.short_token,
          createdAt: a.created_at,
        });
        setRemoteTenant({
          id: t.id,
          slug: t.slug,
          name: t.name,
          tagline: "",
          city: t.city || "",
          whatsappAdmin: t.whatsapp_admin || "",
          plan: "BARBERIA",
          status: "ACTIVE",
          waQuotaLimit: 0,
          waQuotaUsed: 0,
          reminderOffsetHours: 3,
          cancelWindowHours: Number(t.cancel_window_hours ?? 6),
          exchangeRateBcv: Number(t.exchange_rate_bcv ?? 64.5),
          delayMinutes: Number(t.delay_minutes ?? 0),
          emergencyMode: false,
          emergencyScenario: null,
          emergencyMessage: "",
          pagoMovil: t.pago_movil_json || { bank: "", idNumber: "", phone: "", holderName: t.name },
          loyalty: { ...DEFAULT_LOYALTY_CONFIG, ...(t.loyalty_config_json || {}) },
          trialEndsAt: null,
          paidUntil: null,
        });
        if (data.barber) {
          setRemoteBarber({
            id: data.barber.id,
            tenantId: t.id,
            branchId: "",
            emailGoogle: "",
            role: "BARBER",
            name: data.barber.name,
            phoneWa: data.barber.phone_wa || "",
            specialty: data.barber.specialty || "",
            schedule: {},
            isActive: true,
          });
        }
        if (data.service) {
          setRemoteService({
            id: data.service.id,
            tenantId: t.id,
            name: data.service.name,
            description: "",
            durationMin: Number(data.service.duration_min),
            bufferMin: Number(data.service.buffer_min),
            priceUsdRef: Number(data.service.price_usd_ref),
            defaultCycleDays: 21,
            isActive: true,
          });
        }
        if (data.branch) {
          setRemoteBranch({
            id: data.branch.id,
            tenantId: t.id,
            name: data.branch.name,
            address: data.branch.address,
            mapsUrl: data.branch.maps_url || "",
          });
        }
        if (data.client) {
          setRemoteClient({
            id: data.client.id,
            tenantId: t.id,
            name: a.booked_for_name,
            phoneWa: "",
            isVerified: true,
            isTrusted: false,
            shortToken: "",
            cutTags: [],
            cutNotes: "",
            cycleDays: 21,
            lastCutAt: null,
            noShowCount: 0,
            referralCode: data.client.referral_code || undefined,
            loyaltyStamps: Number(data.client.loyalty_stamps ?? 0),
            loyaltyRewardsClaimed: Number(data.client.loyalty_rewards_claimed ?? 0),
            referralCreditUsd: Number(data.client.referral_credit_usd ?? 0),
          });
        }
        setRemoteMode(true);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setRemoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const apt = remoteMode
    ? remoteApt ?? undefined
    : state.appointments.find((a) => a.shortToken === token);
  const tenant = remoteMode
    ? remoteTenant ?? undefined
    : state.tenants.find((t) => t.id === apt?.tenantId);
  const barber = remoteMode
    ? remoteBarber ?? undefined
    : state.barbers.find((b) => b.id === apt?.barberId);
  const service = remoteMode
    ? remoteService ?? undefined
    : state.services.find((s) => s.id === apt?.serviceId);
  const branch = remoteMode
    ? remoteBranch ?? undefined
    : state.branches.find((b) => b.tenantId === tenant?.id);
  const client = remoteMode
    ? remoteClient ?? undefined
    : apt?.clientId
      ? state.clients.find((c) => c.id === apt.clientId)
      : undefined;
  const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant?.loyalty || {}) };

  const handleCancel = async () => {
    if (!apt) return;
    setRemoteError("");
    if (remoteMode) {
      try {
        const res = await fetch(
          `/api/public/appointments/${encodeURIComponent(apt.shortToken)}/cancel`,
          { method: "POST" }
        );
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setRemoteError(data.error || "No se pudo cancelar el turno.");
          return;
        }
        setRemoteApt((prev) => (prev ? { ...prev, status: "CANCELLED" } : prev));
        setConfirmCancel(false);
      } catch {
        setRemoteError("Error de red al cancelar el turno.");
      }
      return;
    }
    cancelAppointment(apt.shortToken);
    setConfirmCancel(false);
  };

  if (!hydrated || remoteLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D0F] text-[#9CA3AF]">
        Cargando tu turno...
      </div>
    );
  }

  if (!apt || !tenant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0B0D0F] px-4 text-center">
        <ElKorteLogo />
        <h1 className="font-display text-2xl font-bold">Turno no encontrado</h1>
        <p className="text-sm text-[#9CA3AF]">
          Este enlace pudo expirar o no existe en tu dispositivo.
        </p>
        <Link
          href="/b/ponte-chiki-barberia"
          className="rounded-xl bg-[#D4FF00] px-5 py-3 text-sm font-bold text-[#0B0D0F]"
        >
          Reservar nuevo turno
        </Link>
      </div>
    );
  }

  const hoursUntil =
    (new Date(apt.startAt).getTime() - Date.now()) / (1000 * 60 * 60);
  const canCancelOnline =
    apt.status !== "CANCELLED" &&
    apt.status !== "COMPLETED" &&
    apt.status !== "NO_SHOW" &&
    apt.status !== "IN_CHAIR" &&
    hoursUntil >= tenant.cancelWindowHours;

  const handleDownloadIcs = () => {
    const ics = generateIcsContent({
      appointment: apt,
      tenant,
      service,
      branch,
      barberName: barber?.name || "Barbero",
    });
    downloadIcsFile(ics, `el-korte-${apt.shortToken}.ics`);
  };

  const handleCopyPagoMovil = () => {
    const pm = tenant.pagoMovil;
    navigator.clipboard
      ?.writeText(`${pm.bank} | ${pm.idNumber} | ${pm.phone}`)
      .catch(() => undefined);
    setCopiedPm(true);
    setTimeout(() => setCopiedPm(false), 2000);
  };

  const chairStatusLabel =
    apt.status === "IN_CHAIR"
      ? "Estás EN SILLA"
      : tenant.delayMinutes > 0
        ? `Retraso en sala +${tenant.delayMinutes} min`
        : "Vamos al día";

  return (
    <div className="min-h-screen bg-[#0B0D0F] px-4 py-8 text-[#F4F1EA]">
      <main className="mx-auto max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/">
            <ElKorteLogo size="sm" />
          </Link>
          <span className="rounded-full border border-[#1F242B] bg-[#161A1E] px-3 py-1 font-mono text-[11px] text-[#9CA3AF]">
            {apt.shortToken}
          </span>
        </div>

        {/* Live Chair Status Banner */}
        <section
          className={`rounded-2xl border p-5 ${
            apt.status === "CANCELLED"
              ? "border-red-500/40 bg-red-950/20"
              : apt.status === "IN_CHAIR"
                ? "border-[#D4FF00] bg-[#D4FF00]/10"
                : tenant.delayMinutes > 0
                  ? "border-amber-400/50 bg-amber-950/20"
                  : "border-[#25D366]/40 bg-[#25D366]/10"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold">
              {apt.status === "CANCELLED" ? (
                <XCircle className="h-5 w-5 text-red-400" />
              ) : (
                <CheckCircle2
                  className={`h-5 w-5 ${
                    apt.status === "IN_CHAIR"
                      ? "text-[#D4FF00]"
                      : tenant.delayMinutes > 0
                        ? "text-amber-300"
                        : "text-[#25D366]"
                  }`}
                />
              )}
              <span>
                {apt.status === "CANCELLED"
                  ? "Turno cancelado"
                  : chairStatusLabel}
              </span>
            </div>
            <span className="rounded-full bg-[#0B0D0F] px-2.5 py-0.5 text-[11px] font-bold text-[#F4F1EA]">
              {STATUS_LABELS[apt.status]}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#C9CDD3]">
            Más que un corte, es tu terapia. Llega 5 minutos antes para disfrutar
            tus 40 minutos completos sin interrupciones.
          </p>
        </section>

        {/* Appointment Details */}
        <section className="relative overflow-hidden rounded-2xl border border-[#D4FF00]/30 bg-[#161A1E] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ElKorteMark sizePx={44} />
              <div>
                <div className="text-xs text-[#9CA3AF]">Barbería</div>
                <div className="font-display text-xl font-bold">{tenant.name}</div>
                {branch && <div className="text-xs text-[#9CA3AF]">{branch.address}</div>}
              </div>
            </div>
          </div>
          <BarberToolStrip />

          <div className="grid grid-cols-2 gap-3 border-t border-[#1F242B] pt-4 text-sm">
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Fecha</div>
              <div className="font-semibold capitalize">
                {formatCaracasDate(apt.startAt)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Hora (Caracas)</div>
              <div className="flex items-center gap-1 font-display font-bold tabular-nums text-[#D4FF00]">
                <Clock className="h-3.5 w-3.5" />
                {formatCaracasTime(apt.startAt)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Servicio</div>
              <div className="font-semibold">{service?.name || "Servicio"}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Barbero / a</div>
              <div className="font-semibold">{barber?.name || "Equipo"}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Cliente</div>
              <div className="font-semibold">{apt.bookedForName}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#9CA3AF]">Monto ref.</div>
              <div className="font-display font-bold tabular-nums">
                {formatUsd(apt.amountUsdRef)}{" "}
                <span className="text-[11px] font-normal text-[#9CA3AF]">
                  ({formatBs(apt.amountUsdRef, tenant.exchangeRateBcv)})
                </span>
              </div>
            </div>
          </div>

          {/* Pago Móvil Copy */}
          <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F4F1EA]">Pago Móvil</span>
              <button
                onClick={handleCopyPagoMovil}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4FF00]"
              >
                {copiedPm ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedPm ? "Copiado" : "Copiar"}
              </button>
            </div>
            <div className="mt-1 tabular-nums text-[#9CA3AF]">
              {tenant.pagoMovil.bank} · {tenant.pagoMovil.idNumber} · {tenant.pagoMovil.phone}
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
            <button
              onClick={handleDownloadIcs}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4FF00] px-4 py-3 text-sm font-bold text-[#0B0D0F] hover:brightness-105"
            >
              <CalendarPlus className="h-4 w-4" />
              Guardar en calendario
            </button>
            <a
              href={buildWaLink(
                barber?.phoneWa || tenant.whatsappAdmin,
                `Hola! Tengo mi turno ${apt.shortToken} (${formatCaracasDate(
                  apt.startAt
                )} a las ${formatCaracasTime(apt.startAt)}) a nombre de ${
                  apt.bookedForName
                }.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-[#0B0D0F] hover:brightness-110"
            >
              <MessageCircle className="h-4 w-4" />
              Escribir por WhatsApp
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F242B] pt-3">
            <Link
              href={`/b/${tenant.slug}?service=${encodeURIComponent(apt.serviceId || "")}&barber=${encodeURIComponent(apt.barberId)}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4FF00] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Repetir mi mismo corte
            </Link>

            {canCancelOnline ? (
              confirmCancel ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    onClick={() => setConfirmCancel(false)}
                    className="text-xs font-semibold text-[#9CA3AF] hover:text-[#F4F1EA]"
                  >
                    No
                  </button>
                  <button
                    onClick={handleCancel}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white"
                  >
                    Sí, cancelar
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmCancel(true)}
                  className="text-xs font-semibold text-red-400 hover:underline"
                >
                  Cancelar turno
                </button>
              )
            ) : apt.status !== "CANCELLED" &&
              apt.status !== "COMPLETED" &&
              apt.status !== "NO_SHOW" ? (
              <span className="text-[11px] text-[#9CA3AF]">
                Fuera de ventana ({tenant.cancelWindowHours}h) — avisa por WhatsApp
              </span>
            ) : null}
          </div>
          {remoteError && (
            <div className="text-xs font-semibold text-red-400">{remoteError}</div>
          )}
        </section>

        {/* Tarjeta de Fidelidad & Referido del cliente */}
        {client && (loyaltyCfg.enabled || loyaltyCfg.referralEnabled) && (
          <section className="rounded-2xl border border-[#D4FF00]/30 bg-[#161A1E] p-5 space-y-4">
            {loyaltyCfg.enabled && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#F4F1EA]">
                    <Gift className="h-4 w-4 text-[#D4FF00]" />
                    Tu tarjeta de sellos
                  </span>
                  <span className="tabular-nums font-bold text-[#D4FF00]">
                    {client.loyaltyStamps ?? 0}/{loyaltyCfg.stampsRequired}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: loyaltyCfg.stampsRequired }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-3 flex-1 min-w-[14px] rounded-full ${
                        idx < (client.loyaltyStamps ?? 0) ? "bg-[#D4FF00]" : "bg-[#0B0D0F] border border-[#1F242B]"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-[#9CA3AF]">
                  {(client.loyaltyStamps ?? 0) >= loyaltyCfg.stampsRequired
                    ? "¡Ya tienes un premio disponible para canjear en tu próximo corte!"
                    : `Te faltan ${Math.max(0, loyaltyCfg.stampsRequired - (client.loyaltyStamps ?? 0))} cortes para tu próxima recompensa.`}
                </p>
              </div>
            )}

            {loyaltyCfg.referralEnabled && client.referralCode && (
              <div className="space-y-2 border-t border-[#1F242B] pt-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C9CDD3]">
                    <Share2 className="h-3.5 w-3.5 text-[#25D366]" />
                    Invita panas y gana {formatUsd(loyaltyCfg.referralRewardUsd)}
                  </span>
                  <span className="rounded-md border border-[#D4FF00]/40 bg-[#0B0D0F] px-2.5 py-0.5 font-mono text-xs font-bold text-[#D4FF00]">
                    {client.referralCode}
                  </span>
                </div>
                <a
                  href={buildWaLink(
                    "",
                    `Te recomiendo ${tenant.name}! Agenda tu corte con mi código *${client.referralCode}* y recibe beneficio de bienvenida: ${getPublicBookingUrl(tenant.slug, client.referralCode)}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-[#0B0D0F] hover:brightness-110"
                >
                  <MessageCircle className="h-4 w-4" />
                  Compartir mi código por WhatsApp
                </a>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
