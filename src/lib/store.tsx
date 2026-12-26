"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AppState,
  Appointment,
  AppointmentStatus,
  Barber,
  Branch,
  Client,
  DEFAULT_LOYALTY_CONFIG,
  EmergencyScenario,
  LoyaltyConfig,
  PagoMovilInfo,
  PaymentMethod,
  Service,
  StaffSession,
  TenantPlan,
  TenantStatus,
} from "./types";
import { buildInitialState } from "./mock-data";
import { generateShortToken, normalizeVePhone } from "./time";
import { intervalsOverlap, isSlotBlocking } from "./availability";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  mapAppointmentRow,
  mapBarberRow,
  mapBranchRow,
  mapClientRow,
  mapServiceRow,
  mapTenantRow,
} from "./mappers";

const STORAGE_KEY = "el-korte-state-v2";

function generateReferralCode(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .split(/\s+/)[0]
    ?.replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 7) || "KORTE";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const suffix =
    chars[Math.floor(Math.random() * chars.length)] +
    chars[Math.floor(Math.random() * chars.length)];
  return `${base}-${suffix}`;
}

interface CreateAppointmentInput {
  tenantId: string;
  barberId: string;
  serviceId: string | null;
  bookedForName: string;
  phoneWa: string;
  startAt: string;
  endAt: string;
  amountUsdRef: number;
  status?: AppointmentStatus;
  notes?: string;
  isVerifiedClient?: boolean;
  referralCodeUsed?: string;
}

interface ElKorteContextValue {
  state: AppState;
  hydrated: boolean;
  authChecking: boolean;
  isOffline: boolean;
  supabaseAuthed: boolean;
  syncError: string | null;
  refreshWorkspace: () => Promise<void>;
  // Session / Auth (Google OAuth + mock selector)
  loginStaffByEmail: (email: string) => StaffSession | null;
  loginStaffWithGoogle: (
    redirectPath?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutStaff: () => void;
  switchAdminTenant: (tenantId: string) => void;
  // Public booking
  findTrustedClient: (tenantId: string, phoneRaw: string) => Client | undefined;
  findReferrerByCode: (tenantId: string, codeRaw: string) => Client | undefined;
  createAppointment: (input: CreateAppointmentInput) => Appointment | null;
  cancelAppointment: (shortToken: string) => void;
  cleanupExpiredHolds: () => number;
  // Panel actions
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus,
    payment?: {
      method: PaymentMethod;
      currency: "USD" | "VES";
      amountRaw: number;
      discount?: { reason: "LOYALTY" | "REFERRAL"; amountUsd: number };
    }
  ) => void;
  addOrUpdateClient: (client: Omit<Client, "id" | "shortToken"> & { id?: string }) => Client;
  deleteClient: (clientId: string) => void;
  snoozeClientReminder: (clientId: string, days: number) => void;
  toggleClientTrusted: (clientId: string) => void;
  setTenantDelay: (tenantId: string, minutes: number) => void;
  setTenantEmergency: (
    tenantId: string,
    enabled: boolean,
    scenario: EmergencyScenario | null,
    message: string
  ) => void;
  updateTenantSettings: (
    tenantId: string,
    patch: {
      name?: string;
      tagline?: string;
      logoUrl?: string;
      bannerUrl?: string;
      exchangeRateBcv?: number;
      cancelWindowHours?: number;
      reminderOffsetHours?: 3 | 24;
      pagoMovil?: PagoMovilInfo;
      loyalty?: LoyaltyConfig;
    }
  ) => void;
  updateBarberAvatar: (barberId: string, avatarUrl: string | undefined) => void;
  upsertBarber: (
    barber: Omit<Barber, "id" | "schedule"> & {
      id?: string;
      schedule?: Record<string, [string, string][]>;
    }
  ) => void;
  deleteBarber: (barberId: string) => void;
  upsertService: (service: Omit<Service, "id"> & { id?: string }) => void;
  deleteService: (serviceId: string) => void;
  upsertBranch: (branch: Omit<Branch, "id"> & { id?: string }) => void;
  deleteBranch: (branchId: string) => void;
  updateBarberSchedule: (
    barberId: string,
    schedule: Record<string, [string, string][]>
  ) => void;
  // Super-Admin actions
  adminUpdateTenant: (
    tenantId: string,
    patch: {
      name?: string;
      slug?: string;
      city?: string;
      whatsappAdmin?: string;
      plan?: TenantPlan;
      status?: TenantStatus;
      waQuotaLimit?: number;
      waQuotaUsed?: number;
    }
  ) => void;
  adminDeleteTenant: (tenantId: string) => void;
  adminCreateTenant: (input: {
    name: string;
    slug: string;
    city: string;
    whatsappAdmin: string;
    plan: TenantPlan;
    ownerEmail?: string;
  }) => void;
  resetDemoData: () => void;
}

const ElKorteContext = createContext<ElKorteContextValue | null>(null);

export function ElKorteProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => buildInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [supabaseAuthed, setSupabaseAuthed] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const tenantPatchTimerRef = React.useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const tenantPendingDbPatchRef = React.useRef<Record<string, Record<string, unknown>>>({});

  const loadSupabaseWorkspace = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const [tRes, brRes, bRes, sRes, cRes, aRes] = await Promise.all([
        supabase.from("tenants").select("*").order("created_at", { ascending: false }),
        supabase.from("branches").select("*"),
        supabase.from("barbers").select("*").order("created_at", { ascending: true }),
        supabase.from("services").select("*").order("created_at", { ascending: true }),
        supabase.from("clients").select("*").order("created_at", { ascending: false }),
        supabase.from("appointments").select("*").order("start_at", { ascending: false }),
      ]);
      if (tRes.error || bRes.error || sRes.error || cRes.error || aRes.error) {
        setSyncError(
          tRes.error?.message ||
            bRes.error?.message ||
            sRes.error?.message ||
            cRes.error?.message ||
            aRes.error?.message ||
            "Error al sincronizar con Supabase."
        );
        return;
      }
      setSyncError(null);
      const loadedTenants = (tRes.data || []).map(mapTenantRow);
      setState((prev) => ({
        ...prev,
        tenants: loadedTenants,
        branches: (brRes.data || []).map(mapBranchRow),
        barbers: (bRes.data || []).map(mapBarberRow),
        services: (sRes.data || []).map(mapServiceRow),
        clients: (cRes.data || []).map(mapClientRow),
        appointments: (aRes.data || []).map(mapAppointmentRow),
        lastSyncedAt: new Date().toISOString(),
      }));

      // Si algún tenant aún tiene la tasa placeholder 64.5, sincronizar BCV oficial automáticamente
      const staleTenants = loadedTenants.filter((t) => t.exchangeRateBcv === 64.5);
      if (staleTenants.length > 0 && typeof window !== "undefined") {
        fetch("/api/bcv")
          .then((r) => (r.ok ? r.json() : null))
          .then((bcv) => {
            const liveRate = Number(bcv?.rate);
            if (!liveRate || Number.isNaN(liveRate)) return;
            setState((prev) => ({
              ...prev,
              tenants: prev.tenants.map((t) =>
                t.exchangeRateBcv === 64.5 ? { ...t, exchangeRateBcv: liveRate } : t
              ),
            }));
            for (const st of staleTenants) {
              void supabase
                .from("tenants")
                .update({ exchange_rate_bcv: liveRate })
                .eq("id", st.id);
            }
          })
          .catch(() => undefined);
      }
    } catch {
      setSyncError("Sin conexión para sincronizar con Supabase.");
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as AppState;
          if (parsed?.tenants?.length) {
            const tenants = parsed.tenants.map((t) => ({
              ...t,
              loyalty: { ...DEFAULT_LOYALTY_CONFIG, ...(t.loyalty || {}) },
            }));
            const clients = (parsed.clients || []).map((c) => ({
              ...c,
              referralCode: c.referralCode || generateReferralCode(c.name),
              loyaltyStamps: typeof c.loyaltyStamps === "number" ? c.loyaltyStamps : 0,
              loyaltyRewardsClaimed:
                typeof c.loyaltyRewardsClaimed === "number" ? c.loyaltyRewardsClaimed : 0,
              referralCreditUsd:
                typeof c.referralCreditUsd === "number" ? c.referralCreditUsd : 0,
              referralsCount: typeof c.referralsCount === "number" ? c.referralsCount : 0,
            }));
            setState({ ...parsed, tenants, clients });
          }
        }
      } catch {
        // keep initial state
      }
    }
    setHydrated(true);
    setIsOffline(!navigator.onLine);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    const isOAuthReturn =
      typeof window !== "undefined" &&
      (window.location.hash.includes("access_token=") ||
        window.location.search.includes("code="));
    if (isOAuthReturn) {
      setAuthChecking(true);
    }
    const safetyTimer = setTimeout(() => {
      if (active) setAuthChecking(false);
    }, 3500);

    const syncFromSession = async (
      authUser: { email?: string; app_metadata?: { provider?: string; providers?: string[] } } | null | undefined
    ) => {
      const email = authUser?.email;
      if (!email) {
        if (active) {
          setSupabaseAuthed(false);
          setAuthChecking(false);
        }
        return;
      }
      const provider = authUser?.app_metadata?.provider;
      const providers = authUser?.app_metadata?.providers || [];
      if (provider !== "google" && !providers.includes("google")) {
        if (active) {
          setSupabaseAuthed(false);
          setSyncError("El acceso está restringido únicamente a cuentas de Google.");
          setAuthChecking(false);
        }
        await supabase.auth.signOut().catch(() => undefined);
        return;
      }
      const { data: barber, error: barberErr } = await supabase
        .from("barbers")
        .select("id, tenant_id, email_google, role, name, is_active")
        .ilike("email_google", email.trim())
        .eq("is_active", true)
        .maybeSingle();

      if (barberErr) {
        if (active) {
          setSupabaseAuthed(false);
          setSyncError(`Error consultando tu perfil de barbero: ${barberErr.message}`);
          setAuthChecking(false);
        }
        return;
      }

      if (!barber) {
        if (active) {
          setSupabaseAuthed(false);
          setSyncError(`Tu cuenta de Google (${email}) no está registrada como barbero activo.`);
          setAuthChecking(false);
        }
        await supabase.auth.signOut().catch(() => undefined);
        return;
      }
      if (!active) return;
      setSupabaseAuthed(true);
      setState((prev) => ({
        ...prev,
        session: {
          email: barber.email_google,
          name: barber.name,
          role: barber.role,
          tenantId: barber.tenant_id,
          barberId: barber.id,
        },
      }));
      setAuthChecking(false);
      await loadSupabaseWorkspace();
    };

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error && active) {
          setSyncError(error.message);
        }
        if (data.session?.user?.email) {
          return syncFromSession(data.session.user);
        }
        if (active) setAuthChecking(false);
      })
      .catch(() => {
        if (active) setAuthChecking(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user?.email) {
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
          syncFromSession(session.user).catch(() => {
            if (active) setAuthChecking(false);
          });
        }
      } else {
        if (active) {
          setSupabaseAuthed(false);
          setAuthChecking(false);
          setState((prev) => ({ ...prev, session: null }));
        }
      }
    });

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      sub.subscription.unsubscribe();
    };
  }, [hydrated]);

  const runSb = async (
    task: (sb: NonNullable<ReturnType<typeof getSupabaseClient>>) => PromiseLike<{ error: { message: string } | null }>
  ) => {
    if (!isSupabaseConfigured || !supabaseAuthed) return;
    const sb = getSupabaseClient();
    if (!sb) return;
    try {
      const { error } = await task(sb);
      if (error) setSyncError(error.message);
      else setSyncError(null);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : "Error de sincronización con Supabase.");
    }
  };

  const loginStaffByEmail = (email: string): StaffSession | null => {
    if (isSupabaseConfigured) return null;
    const clean = email.trim().toLowerCase();
    const barber = state.barbers.find((b) => b.emailGoogle.toLowerCase() === clean && b.isActive);
    if (!barber) return null;
    const session: StaffSession = {
      email: barber.emailGoogle,
      name: barber.name,
      role: barber.role,
      tenantId: barber.tenantId,
      barberId: barber.id,
    };
    setState((prev) => ({ ...prev, session }));
    return session;
  };

  const loginStaffWithGoogle = async (
    redirectPath = "/panel/agenda"
  ): Promise<{ ok: boolean; error?: string }> => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado." };
    }
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}${redirectPath}`
        : undefined;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: redirectTo ? { redirectTo } : undefined,
    });
    if (error) return { ok: false, error: error.message };
    if (data?.url && typeof window !== "undefined") {
      window.location.assign(data.url);
    }
    return { ok: true };
  };

  const logoutStaff = () => {
    if (isSupabaseConfigured) {
      getSupabaseClient()?.auth.signOut().catch(() => undefined);
    }
    setSupabaseAuthed(false);
    setSyncError(null);
    setState((prev) => ({ ...prev, session: null }));
  };

  const switchAdminTenant = (tenantId: string) => {
    setState((prev) => {
      if (!prev.session || prev.session.role !== "SUPER_ADMIN") return prev;
      if (!prev.tenants.some((t) => t.id === tenantId)) return prev;
      return {
        ...prev,
        session: { ...prev.session, tenantId },
      };
    });
  };

  const findTrustedClient = (tenantId: string, phoneRaw: string): Client | undefined => {
    const normalized = normalizeVePhone(phoneRaw);
    return state.clients.find(
      (c) => c.tenantId === tenantId && normalizeVePhone(c.phoneWa) === normalized && c.isTrusted
    );
  };

  const findReferrerByCode = (tenantId: string, codeRaw: string): Client | undefined => {
    const clean = codeRaw.trim().toUpperCase();
    if (!clean) return undefined;
    return state.clients.find(
      (c) => c.tenantId === tenantId && (c.referralCode || "").toUpperCase() === clean
    );
  };

  const cleanupExpiredHolds = (): number => {
    const nowMs = Date.now();
    let removed = 0;
    setState((prev) => {
      const nextApts = prev.appointments.filter((a) => {
        if (a.status === "HOLD" && a.holdExpiresAt && new Date(a.holdExpiresAt).getTime() < nowMs) {
          removed++;
          return false;
        }
        return true;
      });
      if (removed === 0) return prev;
      return { ...prev, appointments: nextApts, lastSyncedAt: new Date().toISOString() };
    });
    return removed;
  };

  const createAppointment = (input: CreateAppointmentInput): Appointment | null => {
    const hasPhone = input.phoneWa.replace(/\D/g, "").length >= 7;
    const normalizedPhone = hasPhone ? normalizeVePhone(input.phoneWa) : "";
    const tenant = state.tenants.find((t) => t.id === input.tenantId);
    const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant?.loyalty || {}) };
    const cleanRefCode = input.referralCodeUsed?.trim().toUpperCase() || "";
    const normalizedName = input.bookedForName.trim().toLowerCase();

    const nowMsCheck = Date.now();
    const cleanedCheck = state.appointments.filter(
      (a) => !(a.status === "HOLD" && a.holdExpiresAt && new Date(a.holdExpiresAt).getTime() < nowMsCheck)
    );
    const statusTarget = input.status || "CONFIRMED";
    if (
      statusTarget !== "CANCELLED" &&
      statusTarget !== "NO_SHOW" &&
      cleanedCheck.some(
        (a) =>
          a.barberId === input.barberId &&
          isSlotBlocking(a, nowMsCheck) &&
          intervalsOverlap(input.startAt, input.endAt, a.startAt, a.endAt)
      )
    ) {
      return null;
    }

    // Validate referral code upfront (antifraud: different phone, same tenant, enabled)
    const validReferrer =
      loyaltyCfg.referralEnabled && cleanRefCode
        ? state.clients.find(
            (c) =>
              c.tenantId === input.tenantId &&
              (c.referralCode || "").toUpperCase() === cleanRefCode &&
              (!normalizedPhone || normalizeVePhone(c.phoneWa) !== normalizedPhone)
          )
        : undefined;

    const existingClientSnapshot = normalizedPhone
      ? state.clients.find(
          (c) =>
            c.tenantId === input.tenantId &&
            normalizeVePhone(c.phoneWa) === normalizedPhone &&
            c.name.toLowerCase() === normalizedName
        )
      : undefined;
    const eligibleForWelcomeDiscount =
      Boolean(validReferrer) &&
      loyaltyCfg.referredWelcomeUsd > 0 &&
      !existingClientSnapshot?.lastCutAt &&
      !existingClientSnapshot?.referralRewardGranted;
    const welcomeDiscountUsd = eligibleForWelcomeDiscount
      ? Math.min(input.amountUsdRef, Number(loyaltyCfg.referredWelcomeUsd.toFixed(2)))
      : 0;
    const finalAmountUsdRef =
      welcomeDiscountUsd > 0
        ? Math.max(0, Number((input.amountUsdRef - welcomeDiscountUsd).toFixed(2)))
        : input.amountUsdRef;

    const now = new Date().toISOString();
    const newApt: Appointment = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      barberId: input.barberId,
      clientId: existingClientSnapshot?.id ?? null,
      serviceId: input.serviceId,
      bookedForName: input.bookedForName.trim(),
      phoneWa: normalizedPhone,
      startAt: input.startAt,
      endAt: input.endAt,
      status: statusTarget,
      holdExpiresAt:
        input.status === "HOLD" ? new Date(Date.now() + 5 * 60 * 1000).toISOString() : null,
      amountUsdRef: finalAmountUsdRef,
      ...(welcomeDiscountUsd > 0
        ? {
            discountUsd: welcomeDiscountUsd,
            discountReason: "REFERRAL" as const,
          }
        : {}),
      referralCodeUsed: validReferrer ? cleanRefCode : undefined,
      exchangeRateSnapshot: tenant?.exchangeRateBcv ?? 64.5,
      reminderSent: false,
      shortToken: generateShortToken("ek"),
      notes: input.notes,
      createdAt: now,
    };

    const shouldCreateClient = Boolean(normalizedPhone) && input.status !== "HOLD";
    const createdClientId =
      existingClientSnapshot?.id ?? (shouldCreateClient ? crypto.randomUUID() : null);
    newApt.clientId = createdClientId;

    let createdClientPayload: Client | null = null;
    let updatedExistingClientPayload: { id: string; isVerified: boolean; referralCode: string; referredByClientId: string | null } | null = null;

    if (existingClientSnapshot) {
      updatedExistingClientPayload = {
        id: existingClientSnapshot.id,
        isVerified: input.isVerifiedClient ? true : existingClientSnapshot.isVerified,
        referralCode:
          existingClientSnapshot.referralCode || generateReferralCode(existingClientSnapshot.name),
        referredByClientId:
          existingClientSnapshot.referredByClientId ||
          (!existingClientSnapshot.lastCutAt && validReferrer ? validReferrer.id : null),
      };
    } else if (shouldCreateClient && createdClientId) {
      const bookedService = state.services.find((s) => s.id === input.serviceId);
      createdClientPayload = {
        id: createdClientId,
        tenantId: input.tenantId,
        name: input.bookedForName.trim(),
        phoneWa: normalizedPhone,
        isVerified: Boolean(input.isVerifiedClient),
        isTrusted: false,
        shortToken: generateShortToken("cli"),
        cutTags: [],
        cutNotes: "",
        cycleDays: bookedService?.defaultCycleDays ?? 21,
        lastCutAt: null,
        noShowCount: 0,
        referralCode: generateReferralCode(input.bookedForName.trim()),
        referredByClientId: validReferrer ? validReferrer.id : null,
        referralRewardGranted: false,
        loyaltyStamps: 0,
        loyaltyRewardsClaimed: 0,
        referralCreditUsd: 0,
        referralsCount: 0,
      };
    }

    setState((prev) => {
      const nowMs = Date.now();
      const cleaned = prev.appointments.filter(
        (a) => !(a.status === "HOLD" && a.holdExpiresAt && new Date(a.holdExpiresAt).getTime() < nowMs)
      );

      let nextClients = [...prev.clients];
      if (updatedExistingClientPayload) {
        nextClients = nextClients.map((c) =>
          c.id === updatedExistingClientPayload!.id
            ? {
                ...c,
                isVerified: updatedExistingClientPayload!.isVerified,
                referralCode: updatedExistingClientPayload!.referralCode,
                referredByClientId: updatedExistingClientPayload!.referredByClientId,
              }
            : c
        );
      } else if (createdClientPayload) {
        nextClients = [createdClientPayload, ...nextClients];
      }

      return {
        ...prev,
        clients: nextClients,
        appointments: [newApt, ...cleaned],
        lastSyncedAt: now,
      };
    });

    if (isSupabaseConfigured && supabaseAuthed) {
      void (async () => {
        if (updatedExistingClientPayload) {
          await runSb((sb) =>
            sb
              .from("clients")
              .update({
                is_verified: updatedExistingClientPayload.isVerified,
                referral_code: updatedExistingClientPayload.referralCode,
                referred_by_client_id: updatedExistingClientPayload.referredByClientId,
              })
              .eq("id", updatedExistingClientPayload.id)
          );
        } else if (createdClientPayload) {
          await runSb((sb) =>
            sb.from("clients").insert({
              id: createdClientPayload.id,
              tenant_id: createdClientPayload.tenantId,
              name: createdClientPayload.name,
              phone_wa: createdClientPayload.phoneWa,
              is_verified: createdClientPayload.isVerified,
              is_trusted: createdClientPayload.isTrusted,
              short_token: createdClientPayload.shortToken,
              cut_tags: createdClientPayload.cutTags,
              cut_notes: createdClientPayload.cutNotes,
              cycle_days: createdClientPayload.cycleDays,
              referral_code: createdClientPayload.referralCode,
              referred_by_client_id: createdClientPayload.referredByClientId,
            })
          );
        }
        await runSb((sb) =>
          sb.from("appointments").insert({
            id: newApt.id,
            tenant_id: newApt.tenantId,
            barber_id: newApt.barberId,
            client_id: newApt.clientId,
            service_id: newApt.serviceId,
            booked_for_name: newApt.bookedForName,
            phone_wa: newApt.phoneWa || null,
            start_at: newApt.startAt,
            end_at: newApt.endAt,
            status: newApt.status,
            hold_expires_at: newApt.holdExpiresAt || null,
            amount_usd_ref: newApt.amountUsdRef,
            discount_usd: newApt.discountUsd ?? 0,
            discount_reason: newApt.discountReason || null,
            referral_code_used: newApt.referralCodeUsed || null,
            exchange_rate_snapshot: newApt.exchangeRateSnapshot ?? 64.5,
            short_token: newApt.shortToken,
            notes: newApt.notes || null,
          })
        );
      })();
    }

    return newApt;
  };

  const cancelAppointment = (shortToken: string) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.shortToken === shortToken ? { ...a, status: "CANCELLED" } : a
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) =>
      sb.from("appointments").update({ status: "CANCELLED" }).eq("short_token", shortToken)
    );
  };

  const updateAppointmentStatus = (
    id: string,
    status: AppointmentStatus,
    payment?: {
      method: PaymentMethod;
      currency: "USD" | "VES";
      amountRaw: number;
      discount?: { reason: "LOYALTY" | "REFERRAL"; amountUsd: number };
    }
  ) => {
    setState((prev) => {
      const target = prev.appointments.find((a) => a.id === id);
      if (!target) return prev;

      const tenant = prev.tenants.find((t) => t.id === target.tenantId);
      const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant?.loyalty || {}) };
      const transitioningToCompleted = status === "COMPLETED" && target.status !== "COMPLETED";
      const appliedDiscount = payment?.discount;

      let referrerToCreditId: string | null = null;
      let nextClients = prev.clients.map((c) => {
        if (c.id !== target.clientId) return c;
        if (transitioningToCompleted) {
          const currentStamps = c.loyaltyStamps ?? 0;
          const currentClaimed = c.loyaltyRewardsClaimed ?? 0;
          const currentCredit = c.referralCreditUsd ?? 0;

          let nextStamps = currentStamps;
          let nextClaimed = currentClaimed;
          let nextCredit = currentCredit;

          if (appliedDiscount?.reason === "LOYALTY") {
            nextStamps = Math.max(0, currentStamps - loyaltyCfg.stampsRequired);
            nextClaimed = currentClaimed + 1;
          } else {
            if (loyaltyCfg.enabled) {
              nextStamps = currentStamps + 1;
            }
            if (appliedDiscount?.reason === "REFERRAL") {
              nextCredit = Math.max(0, Number((currentCredit - appliedDiscount.amountUsd).toFixed(2)));
            }
          }

          let rewardGranted = Boolean(c.referralRewardGranted);
          if (loyaltyCfg.referralEnabled && c.referredByClientId && !rewardGranted) {
            referrerToCreditId = c.referredByClientId;
            rewardGranted = true;
          }

          return {
            ...c,
            lastCutAt: new Date().toISOString(),
            loyaltyStamps: nextStamps,
            loyaltyRewardsClaimed: nextClaimed,
            referralCreditUsd: nextCredit,
            referralRewardGranted: rewardGranted,
          };
        }
        if (status === "NO_SHOW" && target.status !== "NO_SHOW") {
          return { ...c, noShowCount: c.noShowCount + 1 };
        }
        return c;
      });

      if (referrerToCreditId && loyaltyCfg.referralRewardUsd > 0) {
        nextClients = nextClients.map((c) =>
          c.id === referrerToCreditId
            ? {
                ...c,
                referralCreditUsd: Number(
                  ((c.referralCreditUsd ?? 0) + loyaltyCfg.referralRewardUsd).toFixed(2)
                ),
                referralsCount: (c.referralsCount ?? 0) + 1,
              }
            : c
        );
      }

      const netUsd = appliedDiscount
        ? Math.max(0, Number((target.amountUsdRef - appliedDiscount.amountUsd).toFixed(2)))
        : target.amountUsdRef;
      const totalDiscountUsd = appliedDiscount
        ? Number(((target.discountUsd ?? 0) + appliedDiscount.amountUsd).toFixed(2))
        : target.discountUsd;

      const aptPatch: Record<string, unknown> = { status };
      if (payment) {
        aptPatch.payment_method = payment.method;
        aptPatch.currency_paid = payment.currency;
        aptPatch.amount_paid_raw = payment.amountRaw;
        aptPatch.amount_usd_ref = netUsd;
        if (appliedDiscount) {
          aptPatch.discount_usd = totalDiscountUsd;
          aptPatch.discount_reason = appliedDiscount.reason;
        }
      }

      if (isSupabaseConfigured && supabaseAuthed) {
        const updatedClient = target.clientId
          ? nextClients.find((c) => c.id === target.clientId)
          : undefined;
        const updatedReferrer = referrerToCreditId
          ? nextClients.find((c) => c.id === referrerToCreditId)
          : undefined;
        void (async () => {
          await runSb((sb) => sb.from("appointments").update(aptPatch).eq("id", id));
          if (updatedClient && (transitioningToCompleted || (status === "NO_SHOW" && target.status !== "NO_SHOW"))) {
            await runSb((sb) =>
              sb
                .from("clients")
                .update({
                  last_cut_at: updatedClient.lastCutAt,
                  loyalty_stamps: updatedClient.loyaltyStamps ?? 0,
                  loyalty_rewards_claimed: updatedClient.loyaltyRewardsClaimed ?? 0,
                  referral_credit_usd: updatedClient.referralCreditUsd ?? 0,
                  referral_reward_granted: Boolean(updatedClient.referralRewardGranted),
                  no_show_count: updatedClient.noShowCount,
                })
                .eq("id", updatedClient.id)
            );
          }
          if (updatedReferrer) {
            await runSb((sb) =>
              sb
                .from("clients")
                .update({
                  referral_credit_usd: updatedReferrer.referralCreditUsd ?? 0,
                  referrals_count: updatedReferrer.referralsCount ?? 0,
                })
                .eq("id", updatedReferrer.id)
            );
          }
        })();
      }

      return {
        ...prev,
        clients: nextClients,
        appointments: prev.appointments.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                ...(payment
                  ? {
                      paymentMethod: payment.method,
                      currencyPaid: payment.currency,
                      amountPaidRaw: payment.amountRaw,
                      amountUsdRef: netUsd,
                      ...(appliedDiscount
                        ? {
                            discountUsd: totalDiscountUsd,
                            discountReason: appliedDiscount.reason,
                          }
                        : {}),
                    }
                  : {}),
              }
            : a
        ),
        lastSyncedAt: new Date().toISOString(),
      };
    });
  };

  const addOrUpdateClient = (
    input: Omit<Client, "id" | "shortToken"> & { id?: string }
  ): Client => {
    const existingRecord = input.id ? state.clients.find((c) => c.id === input.id) : undefined;
    const saved: Client = {
      ...input,
      id: input.id || crypto.randomUUID(),
      shortToken: existingRecord?.shortToken || generateShortToken("cli"),
      phoneWa: normalizeVePhone(input.phoneWa),
      referralCode:
        existingRecord?.referralCode || input.referralCode || generateReferralCode(input.name),
      loyaltyStamps: input.loyaltyStamps ?? existingRecord?.loyaltyStamps ?? 0,
      loyaltyRewardsClaimed:
        input.loyaltyRewardsClaimed ?? existingRecord?.loyaltyRewardsClaimed ?? 0,
      referralCreditUsd: input.referralCreditUsd ?? existingRecord?.referralCreditUsd ?? 0,
      referralsCount: input.referralsCount ?? existingRecord?.referralsCount ?? 0,
      referredByClientId:
        input.referredByClientId !== undefined
          ? input.referredByClientId
          : existingRecord?.referredByClientId ?? null,
      referralRewardGranted:
        input.referralRewardGranted !== undefined
          ? input.referralRewardGranted
          : existingRecord?.referralRewardGranted ?? false,
      reminderSnoozedUntil:
        input.reminderSnoozedUntil !== undefined
          ? input.reminderSnoozedUntil
          : existingRecord?.reminderSnoozedUntil ?? null,
    };
    setState((prev) => {
      const exists = prev.clients.some((c) => c.id === saved.id);
      return {
        ...prev,
        clients: exists
          ? prev.clients.map((c) =>
              c.id === saved.id
                ? {
                    ...c,
                    ...input,
                    id: c.id,
                    phoneWa: normalizeVePhone(input.phoneWa),
                    shortToken: c.shortToken,
                    referralCode: c.referralCode || input.referralCode || saved.referralCode,
                    loyaltyStamps:
                      typeof input.loyaltyStamps === "number"
                        ? input.loyaltyStamps
                        : c.loyaltyStamps ?? 0,
                    loyaltyRewardsClaimed:
                      typeof input.loyaltyRewardsClaimed === "number"
                        ? input.loyaltyRewardsClaimed
                        : c.loyaltyRewardsClaimed ?? 0,
                    referralCreditUsd:
                      typeof input.referralCreditUsd === "number"
                        ? input.referralCreditUsd
                        : c.referralCreditUsd ?? 0,
                    referralsCount:
                      typeof input.referralsCount === "number"
                        ? input.referralsCount
                        : c.referralsCount ?? 0,
                    referredByClientId:
                      input.referredByClientId !== undefined
                        ? input.referredByClientId
                        : c.referredByClientId,
                    referralRewardGranted:
                      input.referralRewardGranted !== undefined
                        ? input.referralRewardGranted
                        : c.referralRewardGranted,
                    reminderSnoozedUntil:
                      input.reminderSnoozedUntil !== undefined
                        ? input.reminderSnoozedUntil
                        : c.reminderSnoozedUntil,
                  }
                : c
            )
          : [saved, ...prev.clients],
        lastSyncedAt: new Date().toISOString(),
      };
    });
    void runSb((sb) =>
      sb.from("clients").upsert({
        id: saved.id,
        tenant_id: saved.tenantId,
        name: saved.name,
        phone_wa: saved.phoneWa,
        is_verified: saved.isVerified,
        is_trusted: saved.isTrusted,
        short_token: saved.shortToken,
        cut_tags: saved.cutTags,
        cut_notes: saved.cutNotes,
        ref_photo_webp_url: saved.refPhotoWebpUrl || null,
        cycle_days: saved.cycleDays,
        last_cut_at: saved.lastCutAt,
        reminder_snoozed_until: saved.reminderSnoozedUntil || null,
        no_show_count: saved.noShowCount,
        referral_code: saved.referralCode,
        referred_by_client_id: saved.referredByClientId || null,
        referral_reward_granted: Boolean(saved.referralRewardGranted),
        loyalty_stamps: saved.loyaltyStamps ?? 0,
        loyalty_rewards_claimed: saved.loyaltyRewardsClaimed ?? 0,
        referral_credit_usd: saved.referralCreditUsd ?? 0,
        referrals_count: saved.referralsCount ?? 0,
      })
    );
    return saved;
  };

  const toggleClientTrusted = (clientId: string) => {
    const current = state.clients.find((c) => c.id === clientId);
    const nextVal = current ? !current.isTrusted : true;
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId ? { ...c, isTrusted: nextVal } : c
      ),
    }));
    void runSb((sb) => sb.from("clients").update({ is_trusted: nextVal }).eq("id", clientId));
  };

  const deleteClient = (clientId: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients
        .filter((c) => c.id !== clientId)
        .map((c) =>
          c.referredByClientId === clientId ? { ...c, referredByClientId: null } : c
        ),
      appointments: prev.appointments.map((a) =>
        a.clientId === clientId ? { ...a, clientId: null } : a
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) => sb.from("clients").delete().eq("id", clientId));
  };

  const snoozeClientReminder = (clientId: string, days: number) => {
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId ? { ...c, reminderSnoozedUntil: until } : c
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) =>
      sb.from("clients").update({ reminder_snoozed_until: until }).eq("id", clientId)
    );
  };

  const setTenantDelay = (tenantId: string, minutes: number) => {
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.id === tenantId ? { ...t, delayMinutes: minutes } : t
      ),
    }));
    void runSb((sb) => sb.from("tenants").update({ delay_minutes: minutes }).eq("id", tenantId));
  };

  const setTenantEmergency = (
    tenantId: string,
    enabled: boolean,
    scenario: EmergencyScenario | null,
    message: string
  ) => {
    const nextScenario = enabled ? scenario : null;
    const nextMsg = enabled ? message : "";
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              emergencyMode: enabled,
              emergencyScenario: nextScenario,
              emergencyMessage: nextMsg,
            }
          : t
      ),
    }));
    void runSb((sb) =>
      sb
        .from("tenants")
        .update({
          emergency_mode: enabled,
          emergency_scenario: nextScenario,
          emergency_message: nextMsg || null,
        })
        .eq("id", tenantId)
    );
  };

  const updateTenantSettings = (
    tenantId: string,
    patch: {
      name?: string;
      tagline?: string;
      logoUrl?: string;
      bannerUrl?: string;
      exchangeRateBcv?: number;
      cancelWindowHours?: number;
      reminderOffsetHours?: 3 | 24;
      pagoMovil?: PagoMovilInfo;
      loyalty?: LoyaltyConfig;
    }
  ) => {
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, ...patch } : t)),
      lastSyncedAt: new Date().toISOString(),
    }));
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.tagline !== undefined) dbPatch.tagline = patch.tagline;
    if ("logoUrl" in patch) dbPatch.logo_url = patch.logoUrl || null;
    if ("bannerUrl" in patch) dbPatch.banner_url = patch.bannerUrl || null;
    if (patch.exchangeRateBcv !== undefined) dbPatch.exchange_rate_bcv = patch.exchangeRateBcv;
    if (patch.cancelWindowHours !== undefined) dbPatch.cancel_window_hours = patch.cancelWindowHours;
    if (patch.reminderOffsetHours !== undefined) dbPatch.reminder_offset_hours = patch.reminderOffsetHours;
    if (patch.pagoMovil !== undefined) dbPatch.pago_movil_json = patch.pagoMovil;
    if (patch.loyalty !== undefined) dbPatch.loyalty_config_json = patch.loyalty;
    if (Object.keys(dbPatch).length > 0) {
      const merged = { ...(tenantPendingDbPatchRef.current[tenantId] || {}), ...dbPatch };
      tenantPendingDbPatchRef.current[tenantId] = merged;
      if (tenantPatchTimerRef.current[tenantId]) {
        clearTimeout(tenantPatchTimerRef.current[tenantId]);
      }
      tenantPatchTimerRef.current[tenantId] = setTimeout(() => {
        const payload = tenantPendingDbPatchRef.current[tenantId];
        delete tenantPendingDbPatchRef.current[tenantId];
        delete tenantPatchTimerRef.current[tenantId];
        if (payload && Object.keys(payload).length > 0) {
          void runSb((sb) => sb.from("tenants").update(payload).eq("id", tenantId));
        }
      }, 400);
    }
  };

  const updateBarberAvatar = (barberId: string, avatarUrl: string | undefined) => {
    setState((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) =>
        b.id === barberId ? { ...b, avatarUrl } : b
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) =>
      sb.from("barbers").update({ avatar_url: avatarUrl || null }).eq("id", barberId)
    );
  };

  const DEFAULT_BARBER_SCHEDULE: Record<string, [string, string][]> = {
    mon: [["09:00", "13:00"], ["14:00", "21:30"]],
    tue: [["09:00", "13:00"], ["14:00", "21:30"]],
    wed: [["09:00", "13:00"], ["14:00", "21:30"]],
    thu: [["09:00", "13:00"], ["14:00", "21:30"]],
    fri: [["09:00", "13:00"], ["14:00", "22:00"]],
    sat: [["09:00", "13:00"], ["14:00", "22:00"]],
    sun: [["10:00", "18:00"]],
  };

  const upsertBarber = (
    input: Omit<Barber, "id" | "schedule"> & {
      id?: string;
      schedule?: Record<string, [string, string][]>;
    }
  ) => {
    const id = input.id || crypto.randomUUID();
    const existing = state.barbers.find((b) => b.id === id);
    const fallbackBranchId =
      input.branchId ||
      existing?.branchId ||
      state.branches.find((br) => br.tenantId === input.tenantId)?.id ||
      "";
    const normalizedWa = normalizeVePhone(input.phoneWa);
    const cleanEmail = input.emailGoogle.trim().toLowerCase();
    const nextSchedule = input.schedule || existing?.schedule || DEFAULT_BARBER_SCHEDULE;

    setState((prev) => {
      const exists = prev.barbers.some((b) => b.id === id);
      return {
        ...prev,
        barbers: exists
          ? prev.barbers.map((b) =>
              b.id === id
                ? {
                    ...b,
                    ...input,
                    id,
                    branchId: fallbackBranchId || b.branchId,
                    phoneWa: normalizedWa,
                    emailGoogle: cleanEmail,
                    schedule: nextSchedule,
                  }
                : b
            )
          : [
              ...prev.barbers,
              {
                ...input,
                id,
                branchId: fallbackBranchId,
                phoneWa: normalizedWa,
                emailGoogle: cleanEmail,
                schedule: nextSchedule,
              },
            ],
        lastSyncedAt: new Date().toISOString(),
      };
    });
    void runSb((sb) =>
      sb.from("barbers").upsert({
        id,
        tenant_id: input.tenantId,
        branch_id: fallbackBranchId || null,
        email_google: cleanEmail,
        role: input.role,
        name: input.name,
        phone_wa: normalizedWa,
        specialty: input.specialty,
        avatar_url: input.avatarUrl || null,
        schedule_json: nextSchedule,
        is_active: input.isActive,
      })
    );
  };

  const deleteBarber = (barberId: string) => {
    if (state.session?.barberId === barberId) return;
    const hasAppointments = state.appointments.some((a) => a.barberId === barberId);
    if (hasAppointments) {
      setState((prev) => ({
        ...prev,
        barbers: prev.barbers.map((b) =>
          b.id === barberId ? { ...b, isActive: false } : b
        ),
        lastSyncedAt: new Date().toISOString(),
      }));
      void runSb((sb) =>
        sb.from("barbers").update({ is_active: false }).eq("id", barberId)
      );
      return;
    }
    setState((prev) => {
      if (prev.session?.barberId === barberId) return prev;
      return {
        ...prev,
        barbers: prev.barbers.filter((b) => b.id !== barberId),
        services: prev.services.map((s) =>
          s.barberId === barberId ? { ...s, barberId: null } : s
        ),
        lastSyncedAt: new Date().toISOString(),
      };
    });
    void runSb((sb) => sb.from("barbers").delete().eq("id", barberId));
  };

  const upsertService = (input: Omit<Service, "id"> & { id?: string }) => {
    const id = input.id || crypto.randomUUID();
    setState((prev) => {
      const exists = prev.services.some((s) => s.id === id);
      return {
        ...prev,
        services: exists
          ? prev.services.map((s) => (s.id === id ? { ...input, id } : s))
          : [...prev.services, { ...input, id }],
      };
    });
    void runSb((sb) =>
      sb.from("services").upsert({
        id,
        tenant_id: input.tenantId,
        barber_id: input.barberId || null,
        name: input.name,
        description: input.description || null,
        duration_min: input.durationMin,
        buffer_min: input.bufferMin,
        price_usd_ref: input.priceUsdRef,
        default_cycle_days: input.defaultCycleDays,
        is_active: input.isActive,
      })
    );
  };

  const deleteService = (serviceId: string) => {
    const hasAppointments = state.appointments.some((a) => a.serviceId === serviceId);
    if (hasAppointments) {
      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) =>
          s.id === serviceId ? { ...s, isActive: false } : s
        ),
        lastSyncedAt: new Date().toISOString(),
      }));
      void runSb((sb) =>
        sb.from("services").update({ is_active: false }).eq("id", serviceId)
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== serviceId),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) => sb.from("services").delete().eq("id", serviceId));
  };

  const upsertBranch = (input: Omit<Branch, "id"> & { id?: string }) => {
    const id = input.id || crypto.randomUUID();
    const payload: Branch = {
      id,
      tenantId: input.tenantId,
      name: input.name.trim(),
      address: input.address.trim(),
      mapsUrl: input.mapsUrl.trim() || "https://maps.google.com",
    };
    setState((prev) => {
      const exists = prev.branches.some((br) => br.id === id);
      return {
        ...prev,
        branches: exists
          ? prev.branches.map((br) => (br.id === id ? payload : br))
          : [...prev.branches, payload],
        lastSyncedAt: new Date().toISOString(),
      };
    });
    void runSb((sb) =>
      sb.from("branches").upsert({
        id: payload.id,
        tenant_id: payload.tenantId,
        name: payload.name,
        address: payload.address,
        maps_url: payload.mapsUrl,
      })
    );
  };

  const deleteBranch = (branchId: string) => {
    setState((prev) => ({
      ...prev,
      branches: prev.branches.filter((br) => br.id !== branchId),
      barbers: prev.barbers.map((b) =>
        b.branchId === branchId ? { ...b, branchId: "" } : b
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) => sb.from("branches").delete().eq("id", branchId));
  };

  const updateBarberSchedule = (
    barberId: string,
    schedule: Record<string, [string, string][]>
  ) => {
    setState((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) =>
        b.id === barberId ? { ...b, schedule } : b
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) =>
      sb.from("barbers").update({ schedule_json: schedule }).eq("id", barberId)
    );
  };

  const adminUpdateTenant = (
    tenantId: string,
    patch: {
      name?: string;
      slug?: string;
      city?: string;
      whatsappAdmin?: string;
      plan?: TenantPlan;
      status?: TenantStatus;
      waQuotaLimit?: number;
      waQuotaUsed?: number;
    }
  ) => {
    const cleanPatch = { ...patch };
    if (cleanPatch.slug !== undefined) {
      cleanPatch.slug = cleanPatch.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-");
    }
    if (cleanPatch.whatsappAdmin !== undefined) {
      cleanPatch.whatsappAdmin = normalizeVePhone(cleanPatch.whatsappAdmin);
    }
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, ...cleanPatch } : t)),
      lastSyncedAt: new Date().toISOString(),
    }));
    const dbPatch: Record<string, unknown> = {};
    if (cleanPatch.name !== undefined) dbPatch.name = cleanPatch.name.trim();
    if (cleanPatch.slug !== undefined) dbPatch.slug = cleanPatch.slug;
    if (cleanPatch.city !== undefined) dbPatch.city = cleanPatch.city.trim();
    if (cleanPatch.whatsappAdmin !== undefined) dbPatch.whatsapp_admin = cleanPatch.whatsappAdmin;
    if (cleanPatch.plan !== undefined) dbPatch.plan = cleanPatch.plan;
    if (cleanPatch.status !== undefined) dbPatch.status = cleanPatch.status;
    if (cleanPatch.waQuotaLimit !== undefined) dbPatch.wa_quota_limit = cleanPatch.waQuotaLimit;
    if (cleanPatch.waQuotaUsed !== undefined) dbPatch.wa_quota_used = cleanPatch.waQuotaUsed;
    if (Object.keys(dbPatch).length > 0) {
      const merged = { ...(tenantPendingDbPatchRef.current[tenantId] || {}), ...dbPatch };
      tenantPendingDbPatchRef.current[tenantId] = merged;
      if (tenantPatchTimerRef.current[tenantId]) {
        clearTimeout(tenantPatchTimerRef.current[tenantId]);
      }
      tenantPatchTimerRef.current[tenantId] = setTimeout(() => {
        const payload = tenantPendingDbPatchRef.current[tenantId];
        delete tenantPendingDbPatchRef.current[tenantId];
        delete tenantPatchTimerRef.current[tenantId];
        if (payload && Object.keys(payload).length > 0) {
          void runSb((sb) => sb.from("tenants").update(payload).eq("id", tenantId));
        }
      }, 400);
    }
  };

  const adminDeleteTenant = (tenantId: string) => {
    if (state.session?.tenantId === tenantId) {
      setSyncError("No puedes eliminar la barbería principal a la que pertenece tu sesión Super-Admin.");
      return;
    }
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.filter((t) => t.id !== tenantId),
      branches: prev.branches.filter((br) => br.tenantId !== tenantId),
      barbers: prev.barbers.filter((b) => b.tenantId !== tenantId),
      services: prev.services.filter((s) => s.tenantId !== tenantId),
      clients: prev.clients.filter((c) => c.tenantId !== tenantId),
      appointments: prev.appointments.filter((a) => a.tenantId !== tenantId),
      lastSyncedAt: new Date().toISOString(),
    }));
    void runSb((sb) => sb.from("tenants").delete().eq("id", tenantId));
  };

  const adminCreateTenant = (input: {
    name: string;
    slug: string;
    city: string;
    whatsappAdmin: string;
    plan: TenantPlan;
    ownerEmail?: string;
  }) => {
    const cleanSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    if (state.tenants.some((t) => t.slug === cleanSlug)) return;

    const ownerEmail =
      input.ownerEmail?.trim().toLowerCase() || `admin@${cleanSlug}.ve`;
    const tenantId = crypto.randomUUID();
    const branchId = crypto.randomUUID();
    const barberId = crypto.randomUUID();
    const serviceId = crypto.randomUUID();
    const quota = input.plan === "MULTI_SEDE" ? 900 : input.plan === "BARBERIA" ? 400 : 120;
    const normalizedWa = normalizeVePhone(input.whatsappAdmin);
    const trialEndsAt = new Date(Date.now() + 7 * 86400000).toISOString();
    const pagoMovil = {
      bank: "0102 — Banco de Venezuela",
      idNumber: "V-00.000.000",
      phone: input.whatsappAdmin,
      holderName: input.name.trim(),
    };

    setState((prev) => {
      if (prev.tenants.some((t) => t.slug === cleanSlug)) {
        return prev;
      }
      return {
        ...prev,
        tenants: [
          {
            id: tenantId,
            slug: cleanSlug,
            name: input.name.trim(),
            tagline: "Más que un corte, es tu terapia.",
            city: input.city.trim(),
            whatsappAdmin: normalizedWa,
            plan: input.plan,
            status: "TRIAL",
            waQuotaLimit: quota,
            waQuotaUsed: 0,
            reminderOffsetHours: 3,
            cancelWindowHours: 6,
            exchangeRateBcv: 64.5,
            delayMinutes: 0,
            emergencyMode: false,
            emergencyScenario: null,
            emergencyMessage: "",
            pagoMovil,
            loyalty: { ...DEFAULT_LOYALTY_CONFIG },
            trialEndsAt,
            paidUntil: null,
          },
          ...prev.tenants,
        ],
        branches: [
          ...prev.branches,
          {
            id: branchId,
            tenantId,
            name: `Sede Principal ${input.city.trim() || ""}`.trim(),
            address: input.city.trim() || "Por definir",
            mapsUrl: "https://maps.google.com",
          },
        ],
        barbers: [
          ...prev.barbers,
          {
            id: barberId,
            tenantId,
            branchId,
            emailGoogle: ownerEmail,
            role: "OWNER",
            name: input.name.trim(),
            phoneWa: normalizedWa,
            specialty: "Corte & Barba",
            schedule: DEFAULT_BARBER_SCHEDULE,
            isActive: true,
          },
        ],
        services: [
          ...prev.services,
          {
            id: serviceId,
            tenantId,
            barberId: null,
            name: "Corte Clásico / Fade",
            description: "Degradado limpio, acabado con navaja y peinado.",
            durationMin: 40,
            bufferMin: 5,
            priceUsdRef: 10,
            defaultCycleDays: 21,
            isActive: true,
          },
        ],
        lastSyncedAt: new Date().toISOString(),
      };
    });

    if (isSupabaseConfigured && supabaseAuthed) {
      void (async () => {
        let initialBcv = 64.5;
        try {
          const bcvRes = await fetch("/api/bcv");
          if (bcvRes.ok) {
            const bcvData = await bcvRes.json();
            if (bcvData?.ok && Number(bcvData.rate) > 0) {
              initialBcv = Number(bcvData.rate);
              setState((prev) => ({
                ...prev,
                tenants: prev.tenants.map((t) =>
                  t.id === tenantId ? { ...t, exchangeRateBcv: initialBcv } : t
                ),
              }));
            }
          }
        } catch {
          // fallback to default
        }
        await runSb((sb) =>
          sb.from("tenants").insert({
            id: tenantId,
            slug: cleanSlug,
            name: input.name.trim(),
            tagline: "Más que un corte, es tu terapia.",
            city: input.city.trim(),
            whatsapp_admin: normalizedWa,
            plan: input.plan,
            status: "TRIAL",
            wa_quota_limit: quota,
            wa_quota_used: 0,
            reminder_offset_hours: 3,
            cancel_window_hours: 6,
            exchange_rate_bcv: initialBcv,
            pago_movil_json: pagoMovil,
            loyalty_config_json: { ...DEFAULT_LOYALTY_CONFIG },
            trial_ends_at: trialEndsAt,
          })
        );
        await runSb((sb) =>
          sb.from("branches").insert({
            id: branchId,
            tenant_id: tenantId,
            name: `Sede Principal ${input.city.trim() || ""}`.trim(),
            address: input.city.trim() || "Por definir",
            maps_url: "https://maps.google.com",
          })
        );
        await runSb((sb) =>
          sb.from("barbers").insert({
            id: barberId,
            tenant_id: tenantId,
            branch_id: branchId,
            email_google: ownerEmail,
            role: "OWNER",
            name: input.name.trim(),
            phone_wa: normalizedWa,
            specialty: "Corte & Barba",
            schedule_json: DEFAULT_BARBER_SCHEDULE,
            is_active: true,
          })
        );
        await runSb((sb) =>
          sb.from("services").insert({
            id: serviceId,
            tenant_id: tenantId,
            barber_id: null,
            name: "Corte Clásico / Fade",
            description: "Degradado limpio, acabado con navaja y peinado.",
            duration_min: 40,
            buffer_min: 5,
            price_usd_ref: 10,
            default_cycle_days: 21,
            is_active: true,
          })
        );
      })();
    }
  };

  const resetDemoData = () => {
    const fresh = buildInitialState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  };

  return (
    <ElKorteContext.Provider
      value={{
        state,
        hydrated,
        authChecking,
        isOffline,
        supabaseAuthed,
        syncError,
        refreshWorkspace: loadSupabaseWorkspace,
        loginStaffByEmail,
        loginStaffWithGoogle,
        logoutStaff,
        switchAdminTenant,
        findTrustedClient,
        findReferrerByCode,
        createAppointment,
        cancelAppointment,
        cleanupExpiredHolds,
        updateAppointmentStatus,
        addOrUpdateClient,
        deleteClient,
        snoozeClientReminder,
        toggleClientTrusted,
        setTenantDelay,
        setTenantEmergency,
        updateTenantSettings,
        updateBarberAvatar,
        upsertBarber,
        deleteBarber,
        upsertService,
        deleteService,
        upsertBranch,
        deleteBranch,
        updateBarberSchedule,
        adminUpdateTenant,
        adminDeleteTenant,
        adminCreateTenant,
        resetDemoData,
      }}
    >
      {children}
    </ElKorteContext.Provider>
  );
}

export function useElKorte() {
  const ctx = useContext(ElKorteContext);
  if (!ctx) throw new Error("useElKorte must be used inside ElKorteProvider");
  return ctx;
}
