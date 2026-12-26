"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  MapPin,
  MessageCircle,
  Scissors,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useElKorte } from "@/lib/store";
import { ElKorteLogo, ElKorteMark } from "@/components/Brand";
import { BarberClipperIcon, BarberToolStrip } from "@/components/BarberIcons";
import {
  addDaysToDateKey,
  buildWaLink,
  formatBs,
  formatCaracasDate,
  formatUsd,
  getCaracasTodayKey,
  normalizeVePhone,
} from "@/lib/time";
import { getAvailableSlots, TimeSlot } from "@/lib/availability";
import { dispatchOtpCode } from "@/lib/notifier";
import {
  Appointment,
  Barber,
  Branch,
  DEFAULT_LOYALTY_CONFIG,
  Service,
  Tenant,
} from "@/lib/types";

export default function TenantBookingPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const {
    state,
    hydrated,
    findTrustedClient,
    findReferrerByCode,
    createAppointment,
    cleanupExpiredHolds,
  } = useElKorte();

  const slug = params?.slug;

  const [remoteMode, setRemoteMode] = useState(false);
  const [remoteLoading, setRemoteLoading] = useState(true);
  const [remoteTenant, setRemoteTenant] = useState<Tenant | null>(null);
  const [remoteBranches, setRemoteBranches] = useState<Branch[]>([]);
  const [remoteBarbers, setRemoteBarbers] = useState<Barber[]>([]);
  const [remoteServices, setRemoteServices] = useState<Service[]>([]);
  const [remoteBusySlots, setRemoteBusySlots] = useState<Appointment[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slug) {
      setRemoteLoading(false);
      return;
    }
    let cancelled = false;
    fetch(`/api/public/tenant/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(6000),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok || data.mode !== "supabase" || !data.tenant) return;
        const t = data.tenant;
        const mappedTenant: Tenant = {
          id: t.id,
          slug: t.slug,
          name: t.name,
          tagline: t.tagline || "Más que un corte, es tu terapia.",
          city: t.city || "Caracas",
          whatsappAdmin: t.whatsapp_admin || "",
          logoUrl: t.logo_url || undefined,
          bannerUrl: t.banner_url || undefined,
          plan: "BARBERIA",
          status: t.status,
          waQuotaLimit: 0,
          waQuotaUsed: 0,
          reminderOffsetHours: 3,
          cancelWindowHours: Number(t.cancel_window_hours ?? 6),
          exchangeRateBcv: Number(t.exchange_rate_bcv ?? 64.5),
          delayMinutes: Number(t.delay_minutes ?? 0),
          emergencyMode: Boolean(t.emergency_mode),
          emergencyScenario: t.emergency_scenario || null,
          emergencyMessage: t.emergency_message || "",
          pagoMovil: t.pago_movil_json || {
            bank: "",
            idNumber: "",
            phone: "",
            holderName: t.name,
          },
          loyalty: { ...DEFAULT_LOYALTY_CONFIG, ...(t.loyalty_config_json || {}) },
          trialEndsAt: null,
          paidUntil: null,
        };
        const mappedBranches: Branch[] = (data.branches || []).map(
          (br: { id: string; name: string; address: string; maps_url?: string }) => ({
            id: br.id,
            tenantId: t.id,
            name: br.name,
            address: br.address,
            mapsUrl: br.maps_url || "https://maps.google.com",
          })
        );
        const mappedBarbers: Barber[] = (data.barbers || []).map(
          (b: {
            id: string;
            branch_id?: string;
            name: string;
            specialty?: string;
            avatar_url?: string;
            schedule_json?: Record<string, [string, string][]>;
          }) => ({
            id: b.id,
            tenantId: t.id,
            branchId: b.branch_id || "",
            emailGoogle: "",
            role: "BARBER",
            name: b.name,
            phoneWa: "",
            specialty: b.specialty || "Fade & Barba",
            avatarUrl: b.avatar_url || undefined,
            schedule: b.schedule_json || {},
            isActive: true,
          })
        );
        const mappedServices: Service[] = (data.services || []).map(
          (s: {
            id: string;
            barber_id?: string | null;
            name: string;
            description?: string;
            duration_min: number;
            buffer_min: number;
            price_usd_ref: number;
            default_cycle_days: 7 | 15 | 21 | 30;
          }) => ({
            id: s.id,
            tenantId: t.id,
            barberId: s.barber_id || null,
            name: s.name,
            description: s.description || "",
            durationMin: Number(s.duration_min),
            bufferMin: Number(s.buffer_min),
            priceUsdRef: Number(s.price_usd_ref),
            defaultCycleDays: s.default_cycle_days || 21,
            isActive: true,
          })
        );
        const mappedBusy: Appointment[] = (data.busySlots || []).map(
          (a: {
            id: string;
            barber_id: string;
            start_at: string;
            end_at: string;
            status: Appointment["status"];
            hold_expires_at?: string | null;
          }) => ({
            id: a.id,
            tenantId: t.id,
            barberId: a.barber_id,
            clientId: null,
            serviceId: null,
            bookedForName: "",
            phoneWa: "",
            startAt: a.start_at,
            endAt: a.end_at,
            status: a.status,
            holdExpiresAt: a.hold_expires_at || null,
            amountUsdRef: 0,
            reminderSent: false,
            shortToken: "",
            createdAt: a.start_at,
          })
        );
        setRemoteTenant(mappedTenant);
        setRemoteBranches(mappedBranches);
        setRemoteBarbers(mappedBarbers);
        setRemoteServices(mappedServices);
        setRemoteBusySlots(mappedBusy);
        setRemoteMode(true);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setRemoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const tenant = remoteMode ? remoteTenant ?? undefined : state.tenants.find((t) => t.slug === slug);
  const branches = remoteMode
    ? remoteBranches
    : state.branches.filter((b) => b.tenantId === tenant?.id);
  const barbers = remoteMode
    ? remoteBarbers
    : state.barbers.filter(
        (b) => b.tenantId === tenant?.id && b.isActive && b.role !== "SUPER_ADMIN"
      );
  const services = remoteMode
    ? remoteServices
    : state.services.filter((s) => s.tenantId === tenant?.id && s.isActive);
  const appointmentsForSlots = remoteMode ? remoteBusySlots : state.appointments;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedBarberId, setSelectedBarberId] = useState<string>("");
  const [dateKey, setDateKey] = useState<string>(getCaracasTodayKey());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const [bookedForName, setBookedForName] = useState("");
  const [phoneInput, setPhoneInput] = useState("+58");
  const [otpSentCode, setOtpSentCode] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [otpError, setOtpError] = useState("");
  const [copiedPm, setCopiedPm] = useState(false);
  const [referralInput, setReferralInput] = useState("");
  const [queryApplied, setQueryApplied] = useState(false);
  const [remoteTrusted, setRemoteTrusted] = useState<{ name: string; hasLastCut: boolean } | null>(null);
  const [remoteReferrer, setRemoteReferrer] = useState<{ name: string; isSelfReferral: boolean } | null>(null);
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number | null>(null);
  const [holdingSlot, setHoldingSlot] = useState(false);
  const [holdError, setHoldError] = useState("");

  useEffect(() => {
    if (!holdExpiresAt || step !== 3) {
      setHoldSecondsLeft(null);
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)
      );
      setHoldSecondsLeft(diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [holdExpiresAt, step]);

  useEffect(() => {
    if (typeof window === "undefined" || queryApplied) return;
    if (remoteLoading) return;
    const qs = new URLSearchParams(window.location.search);
    const refParam = qs.get("ref");
    if (refParam) setReferralInput(refParam.trim().toUpperCase());

    const serviceParam = qs.get("service");
    const barberParam = qs.get("barber");
    if (serviceParam && services.some((s) => s.id === serviceParam)) {
      setSelectedServiceId(serviceParam);
      if (barberParam && barbers.some((b) => b.id === barberParam)) {
        setSelectedBarberId(barberParam);
      }
      setStep(2);
    }
    setQueryApplied(true);
  }, [remoteLoading, queryApplied, services, barbers]);

  useEffect(() => {
    if (!remoteMode || !slug) return;
    const hasPhone = phoneInput.replace(/\D/g, "").length >= 10;
    const hasRef = referralInput.trim().length > 0;
    if (!hasPhone && !hasRef) {
      setRemoteTrusted(null);
      setRemoteReferrer(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/public/tenant/${encodeURIComponent(slug)}/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneWa: hasPhone ? phoneInput : "",
          referralCode: hasRef ? referralInput.trim().toUpperCase() : "",
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data?.ok) return;
          setRemoteTrusted(data.trustedClient || null);
          setRemoteReferrer(data.referrer || null);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [remoteMode, slug, phoneInput, referralInput]);

  const service = services.find((s) => s.id === selectedServiceId);
  const branch =
    branches.find((b) => b.id === selectedBranchId) || branches[0];
  const visibleBarbers = useMemo(() => {
    if (branches.length <= 1 || !branch) return barbers;
    const inBranch = barbers.filter((b) => !b.branchId || b.branchId === branch.id);
    return inBranch.length > 0 ? inBranch : barbers;
  }, [barbers, branches.length, branch]);
  const barber = visibleBarbers.find((b) => b.id === selectedBarberId) || barbers.find((b) => b.id === selectedBarberId);

  const dateOptions = useMemo(() => {
    const today = getCaracasTodayKey();
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDaysToDateKey(today, i);
      const label =
        i === 0 ? "Hoy" : i === 1 ? "Mañana" : formatCaracasDate(`${key}T16:00:00Z`);
      return { key, label };
    });
  }, []);

  const slots = useMemo(() => {
    if (!barber || !service) return [];
    return getAvailableSlots({
      barber,
      service,
      dateKey,
      appointments: appointmentsForSlots,
      stepMin: 30,
    });
  }, [barber, service, dateKey, appointmentsForSlots]);

  const localTrustedClient = useMemo(() => {
    if (remoteMode || !tenant || phoneInput.replace(/\D/g, "").length < 10) return undefined;
    return findTrustedClient(tenant.id, phoneInput);
  }, [remoteMode, tenant, phoneInput, findTrustedClient]);

  const trustedClient = remoteMode
    ? remoteTrusted
      ? { name: remoteTrusted.name, lastCutAt: remoteTrusted.hasLastCut ? "yes" : null }
      : undefined
    : localTrustedClient;

  const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant?.loyalty || {}) };
  const localMatchedReferrer = useMemo(() => {
    if (remoteMode || !tenant || !loyaltyCfg.referralEnabled || !referralInput.trim()) return undefined;
    return findReferrerByCode(tenant.id, referralInput);
  }, [remoteMode, tenant, loyaltyCfg.referralEnabled, referralInput, findReferrerByCode]);

  const matchedReferrer = remoteMode
    ? remoteReferrer
      ? { name: remoteReferrer.name }
      : undefined
    : localMatchedReferrer;
  const isSelfReferral = remoteMode
    ? Boolean(remoteReferrer?.isSelfReferral)
    : Boolean(localMatchedReferrer) &&
      phoneInput.replace(/\D/g, "").length >= 10 &&
      normalizeVePhone(localMatchedReferrer!.phoneWa) === normalizeVePhone(phoneInput);

  if (!hydrated || remoteLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D0F] text-[#9CA3AF]">
        Cargando agenda...
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0B0D0F] px-4 text-center">
        <ElKorteLogo />
        <h1 className="font-display text-2xl font-bold">Barbería no encontrada</h1>
        <p className="text-sm text-[#9CA3AF]">
          Revisa el enlace o prueba la demo de Ponte Chiki Barbería.
        </p>
        <Link
          href="/b/ponte-chiki-barberia"
          className="rounded-xl bg-[#D4FF00] px-5 py-3 text-sm font-bold text-[#0B0D0F]"
        >
          Ir a demo
        </Link>
      </div>
    );
  }

  const bookingBlocked =
    tenant.status === "GRACE_PERIOD" ||
    tenant.status === "SUSPENDED" ||
    (tenant.emergencyMode &&
      (tenant.emergencyScenario === "POWER_OUTAGE" ||
        tenant.emergencyScenario === "CLOSED_TODAY"));

  const handleCopyPagoMovil = () => {
    const pm = tenant.pagoMovil;
    const text = `Pago Móvil ${tenant.name}\nBanco: ${pm.bank}\nCI/RIF: ${pm.idNumber}\nTel: ${pm.phone}`;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedPm(true);
    setTimeout(() => setCopiedPm(false), 2000);
  };

  const handleSendOtp = async () => {
    setOtpError("");
    if (bookedForName.trim().length < 2) {
      setOtpError("Escribe tu nombre (o para quién es la cita).");
      return;
    }
    if (phoneInput.replace(/\D/g, "").length < 10) {
      setOtpError("Ingresa un WhatsApp válido (+58 4XX...).");
      return;
    }
    if (remoteMode) {
      try {
        const res = await fetch("/api/public/otp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phoneWa: phoneInput }),
        });
        const data = await res.json();
        if (!data.ok) {
          setOtpError(data.error || "No se pudo enviar el código OTP.");
          return;
        }
        setOtpSentCode(data.mockCode || "SENT");
        return;
      } catch {
        setOtpError("Error de red al enviar el código OTP.");
        return;
      }
    }
    cleanupExpiredHolds();
    const res = await dispatchOtpCode(phoneInput);
    setOtpSentCode(res.code);
  };

  const handleConfirmBooking = async () => {
    if (!service || !barber || !selectedSlot || submitting) return;
    setOtpError("");

    const isTrusted = Boolean(trustedClient);
    if (remoteMode) {
      if (!isTrusted) {
        if (!otpSentCode) {
          setOtpError("Primero envía el código de verificación por WhatsApp.");
          return;
        }
        if (!/^\d{6}$/.test(otpInput.trim())) {
          setOtpError("Ingresa los 6 dígitos del código OTP.");
          return;
        }
      }
      setSubmitting(true);
      try {
        const res = await fetch("/api/public/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantSlug: tenant.slug,
            barberId: barber.id,
            serviceId: service.id,
            bookedForName: bookedForName.trim() || trustedClient?.name || "Cliente",
            phoneWa: normalizeVePhone(phoneInput),
            startAt: selectedSlot.startAt,
            endAt: selectedSlot.endAt,
            otpCode: otpInput.trim(),
            holdToken: holdToken || undefined,
            referralCodeUsed:
              referralInput.trim().length > 0 ? referralInput.trim().toUpperCase() : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setOtpError(data.error || "No se pudo confirmar tu cita.");
          return;
        }
        router.push(`/reserva/${data.appointment.short_token}`);
        return;
      } catch {
        setOtpError("Error de conexión. Intenta nuevamente.");
        return;
      } finally {
        setSubmitting(false);
      }
    }

    if (!isTrusted) {
      if (!otpSentCode) {
        setOtpError("Primero envía el código de verificación por WhatsApp.");
        return;
      }
      if (otpInput.trim() !== otpSentCode) {
        setOtpError("El código OTP no coincide. Revisa la notificación.");
        return;
      }
    }

    const apt = createAppointment({
      tenantId: tenant.id,
      barberId: barber.id,
      serviceId: service.id,
      bookedForName: bookedForName.trim() || trustedClient?.name || "Cliente",
      phoneWa: normalizeVePhone(phoneInput),
      startAt: selectedSlot.startAt,
      endAt: selectedSlot.endAt,
      amountUsdRef: service.priceUsdRef,
      status: "CONFIRMED",
      isVerifiedClient: true,
      referralCodeUsed:
        matchedReferrer && !isSelfReferral ? referralInput.trim().toUpperCase() : undefined,
    });
    if (!apt) {
      setOtpError("Ese turno acaba de ser ocupado. Elige otra hora.");
      return;
    }

    router.push(`/reserva/${apt.shortToken}`);
  };

  return (
    <div className="min-h-screen bg-[#0B0D0F] pb-16 text-[#F4F1EA]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1F242B] bg-[#0B0D0F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs text-[#9CA3AF] hover:text-[#F4F1EA]">
            <ArrowLeft className="h-4 w-4" />
            El Korte
          </Link>
          <span className="font-display text-xs font-semibold tabular-nums text-[#D4FF00]">
            Tasa BCV: {tenant.exchangeRateBcv.toFixed(2)} Bs/$
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-5">
        {/* Tenant Header con foto editorial o banner personalizado */}
        <section className="relative overflow-hidden rounded-2xl border border-[#D4FF00]/25 bg-[#161A1E] p-5">
          <img
            src={tenant.bannerUrl || "/images/hero-tools.jpg"}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0D0F]/95 via-[#0B0D0F]/82 to-[#0B0D0F]/60" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              {tenant.logoUrl ? (
                <div
                  style={{ width: 48, height: 48, minWidth: 48, minHeight: 48 }}
                  className="shrink-0 overflow-hidden rounded-xl border border-[#D4FF00]/55 bg-[#0B0D0F] shadow-md"
                >
                  <img
                    src={tenant.logoUrl}
                    alt={tenant.name}
                    width={48}
                    height={48}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
              ) : (
                <ElKorteMark sizePx={48} />
              )}
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-bold sm:text-2xl">
                  {tenant.name}
                </h1>
                <p className="line-clamp-2 text-xs text-[#C9CDD3]">{tenant.tagline}</p>
              </div>
            </div>
            {tenant.delayMinutes > 0 && (
              <span className="shrink-0 rounded-full border border-[#D4FF00]/40 bg-[#D4FF00]/10 px-3 py-1 text-[11px] font-bold tabular-nums text-[#D4FF00] whitespace-nowrap">
                +{tenant.delayMinutes}m sala
              </span>
            )}
          </div>

          {branch && (
            <div className="relative mt-4 space-y-2 border-t border-[#1F242B]/80 pt-3 text-xs text-[#C9CDD3]">
              {branches.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#9CA3AF]">Sede:</span>
                  {branches.map((br) => (
                    <button
                      type="button"
                      key={br.id}
                      onClick={() => {
                        setSelectedBranchId(br.id);
                        setSelectedBarberId("");
                        setSelectedSlot(null);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        branch.id === br.id
                          ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                          : "border-[#1F242B] bg-[#0B0D0F] text-[#C9CDD3]"
                      }`}
                    >
                      {br.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#D4FF00]" />
                  {branch.name} · {branch.address}
                </span>
                <a
                  href={branch.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#F4F1EA] underline underline-offset-4 hover:text-[#D4FF00]"
                >
                  Abrir mapa
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Emergency / Grace period blocker */}
        {bookingBlocked && (
          <section className="rounded-2xl border border-red-500/40 bg-red-950/30 p-5 space-y-3">
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">
                Agenda pausada temporalmente
              </h2>
            </div>
            <p className="text-sm text-[#F4F1EA]/90">
              {tenant.emergencyMode && tenant.emergencyMessage
                ? tenant.emergencyMessage
                : "En este momento no se están recibiendo nuevas reservas en línea."}
            </p>
            <a
              href={buildWaLink(
                tenant.whatsappAdmin,
                `Hola ${tenant.name}, vi que la agenda está pausada. ¿Me avisas cuando abran turnos?`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[#0B0D0F]"
            >
              <MessageCircle className="h-4 w-4" />
              Escribir por WhatsApp
            </a>
          </section>
        )}

        {/* Stepper */}
        {!bookingBlocked && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[
                { n: 1, label: "Servicio" },
                { n: 2, label: "Hora y silla" },
                { n: 3, label: "Confirmar" },
              ].map((s) => (
                <button
                  key={s.n}
                  onClick={() => {
                    if (s.n === 1) setStep(1);
                    if (s.n === 2 && service) setStep(2);
                    if (s.n === 3 && service && barber && selectedSlot) setStep(3);
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    step === s.n
                      ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                      : step > s.n
                        ? "border-[#D4FF00]/40 bg-[#161A1E] text-[#D4FF00]"
                        : "border-[#1F242B] bg-[#161A1E] text-[#9CA3AF]"
                  }`}
                >
                  {s.n}. {s.label}
                </button>
              ))}
            </div>

            {/* STEP 1: Service */}
            {step === 1 && (
              <section className="space-y-3">
                <h2 className="font-display text-lg font-bold">Elige tu servicio</h2>
                {services.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-[#1F242B] bg-[#161A1E] p-6 text-center text-xs text-[#9CA3AF]">
                    Esta barbería aún no tiene servicios publicados. Vuelve pronto o escribe por WhatsApp.
                  </div>
                )}
                {services.map((srv) => {
                  const active = selectedServiceId === srv.id;
                  const exclusiveBarber = srv.barberId
                    ? barbers.find((b) => b.id === srv.barberId)
                    : undefined;
                  return (
                    <button
                      key={srv.id}
                      onClick={() => {
                        setSelectedServiceId(srv.id);
                        if (exclusiveBarber) {
                          setSelectedBarberId(exclusiveBarber.id);
                        } else if (
                          !selectedBarberId ||
                          !visibleBarbers.some((vb) => vb.id === selectedBarberId)
                        ) {
                          const firstBarber = visibleBarbers[0] || barbers[0];
                          if (firstBarber) setSelectedBarberId(firstBarber.id);
                        }
                        setSelectedSlot(null);
                        setStep(2);
                      }}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-[#D4FF00] bg-[#161A1E]"
                          : "border-[#1F242B] bg-[#161A1E] hover:border-[#D4FF00]/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4FF00]/30 bg-[#0B0D0F] sm:flex">
                            <BarberClipperIcon className="h-6 w-6" />
                          </div>
                          <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-bold text-[#F4F1EA]">
                              {srv.name}
                            </span>
                            {exclusiveBarber && (
                              <span className="rounded-md bg-[#D4FF00]/15 px-2 py-0.5 text-[10px] font-bold text-[#D4FF00]">
                                Solo {exclusiveBarber.name}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#9CA3AF]">
                            {srv.description}
                          </p>
                          <div className="mt-2.5 inline-flex items-center gap-3 text-[11px] text-[#C9CDD3]">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[#D4FF00]" />
                              {srv.durationMin} min
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Scissors className="h-3.5 w-3.5 text-[#D4FF00]" />
                              Ciclo {srv.defaultCycleDays} días
                            </span>
                          </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-display text-lg font-bold tabular-nums text-[#D4FF00]">
                            {formatUsd(srv.priceUsdRef)}
                          </div>
                          <div className="text-[11px] tabular-nums text-[#9CA3AF]">
                            {formatBs(srv.priceUsdRef, tenant.exchangeRateBcv)}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </section>
            )}

            {/* STEP 2: Barber & Slot */}
            {step === 2 && service && (
              <section className="space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Elige tu barbero o barbera
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {visibleBarbers
                      .filter((b) => !service.barberId || b.id === service.barberId)
                      .map((b) => {
                      const active = selectedBarberId === b.id;
                      return (
                        <button
                          key={b.id}
                          onClick={() => {
                            setSelectedBarberId(b.id);
                            setSelectedSlot(null);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                            active
                              ? "border-[#D4FF00] bg-[#D4FF00]/10"
                              : "border-[#1F242B] bg-[#161A1E] hover:border-[#D4FF00]/40"
                          }`}
                        >
                          {b.avatarUrl ? (
                            <img
                              src={b.avatarUrl}
                              alt={b.name}
                              className="h-10 w-10 shrink-0 rounded-full border border-[#D4FF00]/50 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#1F242B] bg-[#0B0D0F] font-display text-sm font-bold text-[#D4FF00]">
                              {b.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-display text-sm font-bold text-[#F4F1EA]">
                              {b.name}
                            </div>
                            <div className="truncate text-[11px] text-[#9CA3AF]">
                              {b.specialty}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                    <Calendar className="h-4 w-4 text-[#D4FF00]" />
                    Día
                  </h2>
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {dateOptions.map((d) => (
                      <button
                        key={d.key}
                        onClick={() => {
                          setDateKey(d.key);
                          setSelectedSlot(null);
                        }}
                        className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold capitalize transition ${
                          dateKey === d.key
                            ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                            : "border-[#1F242B] bg-[#161A1E] text-[#C9CDD3]"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold">
                      Horas disponibles (Caracas)
                    </h2>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {service.durationMin}m + {service.bufferMin}m prep
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => {
                      const active = selectedSlot?.startAt === slot.startAt;
                      return (
                        <button
                          key={slot.startAt}
                          disabled={!slot.available}
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-xl border px-3 py-2.5 font-display text-sm font-bold tabular-nums transition ${
                            !slot.available
                              ? "cursor-not-allowed border-[#1F242B] bg-[#0B0D0F] text-[#4B5563] line-through"
                              : active
                                ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                                : "border-[#1F242B] bg-[#161A1E] text-[#F4F1EA] hover:border-[#D4FF00]/60"
                          }`}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                    {slots.length === 0 && (
                      <div className="col-span-full rounded-xl border border-[#1F242B] bg-[#161A1E] p-4 text-center text-xs text-[#9CA3AF]">
                        Sin bloques disponibles este día. Prueba otra fecha.
                      </div>
                    )}
                  </div>
                </div>

                {holdError && (
                  <div className="rounded-xl border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs font-semibold text-red-400">
                    {holdError}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-4 py-3 text-sm font-semibold text-[#C9CDD3]"
                  >
                    Atrás
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSlot || holdingSlot}
                    onClick={async () => {
                      if (!selectedSlot || !barber || !service) return;
                      setHoldError("");
                      if (remoteMode) {
                        setHoldingSlot(true);
                        try {
                          const res = await fetch("/api/public/appointments/hold", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              tenantSlug: tenant.slug,
                              barberId: barber.id,
                              serviceId: service.id,
                              startAt: selectedSlot.startAt,
                              endAt: selectedSlot.endAt,
                              previousHoldToken: holdToken || undefined,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok || !data.ok) {
                            setHoldError(
                              data.error || "No se pudo apartar ese horario. Elige otro."
                            );
                            return;
                          }
                          setHoldToken(data.holdToken || null);
                          setHoldExpiresAt(data.holdExpiresAt || null);
                        } catch {
                          setHoldError("Error de red al apartar el horario.");
                          return;
                        } finally {
                          setHoldingSlot(false);
                        }
                      }
                      setStep(3);
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4FF00] px-4 py-3 text-sm font-bold text-[#0B0D0F] disabled:opacity-40"
                  >
                    {holdingSlot ? "Apartando silla..." : "Continuar"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </section>
            )}

            {/* STEP 3: Smart OTP + Confirm */}
            {step === 3 && service && barber && selectedSlot && (
              <section className="space-y-4">
                <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#D4FF00]">
                      Resumen de tu turno
                    </div>
                    {holdToken && holdSecondsLeft !== null && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          holdSecondsLeft > 0
                            ? "bg-[#D4FF00]/15 text-[#D4FF00]"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {holdSecondsLeft > 0
                          ? `Apartado ${String(Math.floor(holdSecondsLeft / 60)).padStart(2, "0")}:${String(holdSecondsLeft % 60).padStart(2, "0")}`
                          : "Bloqueo expirado"}
                      </span>
                    )}
                  </div>
                  {(() => {
                    const welcomeDiscount =
                      matchedReferrer &&
                      !isSelfReferral &&
                      loyaltyCfg.referredWelcomeUsd > 0 &&
                      !trustedClient?.lastCutAt
                        ? Math.min(service.priceUsdRef, loyaltyCfg.referredWelcomeUsd)
                        : 0;
                    const finalUsd = Math.max(
                      0,
                      Number((service.priceUsdRef - welcomeDiscount).toFixed(2))
                    );
                    return (
                      <>
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold">{service.name}</span>
                          <span className="font-display font-bold tabular-nums text-[#D4FF00]">
                            {formatUsd(finalUsd)}
                          </span>
                        </div>
                        {welcomeDiscount > 0 && (
                          <div className="flex items-center justify-between text-xs text-[#25D366]">
                            <span>Bienvenida referido ({matchedReferrer?.name})</span>
                            <span className="font-bold tabular-nums">
                              -{formatUsd(welcomeDiscount)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                          <span>
                            {barber.name} · {dateKey} ·{" "}
                            <span className="tabular-nums font-bold text-[#F4F1EA]">
                              {selectedSlot.label}
                            </span>
                          </span>
                          <span className="tabular-nums">
                            {formatBs(finalUsd, tenant.exchangeRateBcv)}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C9CDD3]">
                      Nombre (tuyo o del familiar para quien reservas)
                    </label>
                    <input
                      type="text"
                      value={bookedForName}
                      onChange={(e) => setBookedForName(e.target.value)}
                      placeholder="Ej. Carlos Pérez / Mi hijo Mateo"
                      className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#6B7280] focus:border-[#D4FF00] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C9CDD3]">
                      WhatsApp (+58)
                    </label>
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setOtpSentCode(null);
                      }}
                      placeholder="+58 412 1234567"
                      className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-2.5 text-sm tabular-nums text-[#F4F1EA] placeholder:text-[#6B7280] focus:border-[#D4FF00] focus:outline-none"
                    />
                    {!remoteMode && (
                      <p className="mt-1 text-[11px] text-[#9CA3AF]">
                        Tip demo: usa <span className="font-mono text-[#D4FF00]">+584128881122</span> para probar el salto de OTP de cliente frecuente.
                      </p>
                    )}
                  </div>

                  {trustedClient ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 p-3 text-xs text-[#F4F1EA]">
                      <UserCheck className="h-4 w-4 shrink-0 text-[#25D366]" />
                      <div>
                        <span className="font-bold text-[#25D366]">
                          Cliente de confianza reconocido:
                        </span>{" "}
                        {trustedClient.name}. No necesitas código OTP; reserva en 1 toque.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C9CDD3]">
                          <ShieldCheck className="h-4 w-4 text-[#25D366]" />
                          Verificación cliente nuevo (OTP $0)
                        </span>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          className="rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-[#0B0D0F] hover:brightness-110"
                        >
                          {otpSentCode ? "Reenviar" : "Enviar código"}
                        </button>
                      </div>

                      {otpSentCode && (
                        <div className="rounded-lg border border-[#D4FF00]/40 bg-[#D4FF00]/10 px-3 py-2 text-xs text-[#D4FF00]">
                          <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                          {otpSentCode === "SENT" ? (
                            <>Código de 6 dígitos enviado a tu WhatsApp. Revisa tus mensajes.</>
                          ) : (
                            <>
                              <strong>Verificación rápida (Demo):</strong> tu código es{" "}
                              <span className="font-display text-sm font-bold tabular-nums underline">
                                {otpSentCode}
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {otpSentCode && (
                        <input
                          type="text"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          placeholder="Ingresa los 6 dígitos"
                          className="w-full rounded-xl border border-[#1F242B] bg-[#161A1E] px-3.5 py-2.5 text-center font-display text-lg font-bold tracking-[0.35em] tabular-nums text-[#F4F1EA] focus:border-[#25D366] focus:outline-none"
                        />
                      )}
                    </div>
                  )}

                  {loyaltyCfg.referralEnabled && (
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#C9CDD3]">
                        <Gift className="h-3.5 w-3.5 text-[#D4FF00]" />
                        Código de referido (opcional)
                      </label>
                      <input
                        type="text"
                        value={referralInput}
                        onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                        placeholder="Ej. GABRIEL-7K"
                        className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-2.5 font-mono text-sm uppercase text-[#D4FF00] placeholder:text-[#6B7280] focus:border-[#D4FF00] focus:outline-none"
                      />
                      {matchedReferrer && !isSelfReferral && (
                        <p className="mt-1 text-[11px] font-semibold text-[#25D366]">
                          Código válido de {matchedReferrer.name}. Tu amigo recibe{" "}
                          {formatUsd(loyaltyCfg.referralRewardUsd)} al completar tu corte
                          {loyaltyCfg.referredWelcomeUsd > 0
                            ? ` y tú recibes ${formatUsd(loyaltyCfg.referredWelcomeUsd)} de bienvenida.`
                            : "."}
                        </p>
                      )}
                      {isSelfReferral && (
                        <p className="mt-1 text-[11px] font-semibold text-amber-400">
                          No puedes usar tu propio código de referido.
                        </p>
                      )}
                      {referralInput.trim().length > 0 && !matchedReferrer && (
                        <p className="mt-1 text-[11px] font-semibold text-red-400">
                          Código de referido no válido para esta barbería.
                        </p>
                      )}
                    </div>
                  )}

                  {otpError && (
                    <div className="text-xs font-semibold text-red-400">
                      {otpError}
                    </div>
                  )}

                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => setStep(2)}
                      className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-4 py-3 text-sm font-semibold text-[#C9CDD3]"
                    >
                      Atrás
                    </button>
                    <button
                      onClick={handleConfirmBooking}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4FF00] px-4 py-3 text-sm font-bold text-[#0B0D0F] hover:brightness-105"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmar cita
                    </button>
                  </div>
                </div>

                {/* Pago Móvil rápido */}
                <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#F4F1EA]">
                      Datos de Pago Móvil (se paga en el local)
                    </div>
                    <button
                      onClick={handleCopyPagoMovil}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2.5 py-1 text-[11px] font-semibold text-[#D4FF00] hover:border-[#D4FF00]/50"
                    >
                      {copiedPm ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar
                        </>
                      )}
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-[#9CA3AF]">
                    <span>Banco: <strong className="text-[#F4F1EA]">{tenant.pagoMovil.bank}</strong></span>
                    <span>CI/RIF: <strong className="tabular-nums text-[#F4F1EA]">{tenant.pagoMovil.idNumber}</strong></span>
                    <span>Tel: <strong className="tabular-nums text-[#F4F1EA]">{tenant.pagoMovil.phone}</strong></span>
                    <span>Titular: <strong className="text-[#F4F1EA]">{tenant.pagoMovil.holderName}</strong></span>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
