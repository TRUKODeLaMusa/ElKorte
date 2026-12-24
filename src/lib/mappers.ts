import {
  Appointment,
  Barber,
  Branch,
  Client,
  DEFAULT_LOYALTY_CONFIG,
  Service,
  Tenant,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

export function mapTenantRow(t: any): Tenant {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    tagline: t.tagline || "Más que un corte, es tu terapia.",
    city: t.city || "Caracas",
    whatsappAdmin: t.whatsapp_admin || "",
    logoUrl: t.logo_url || undefined,
    bannerUrl: t.banner_url || undefined,
    plan: t.plan || "INDEPENDIENTE",
    status: t.status || "TRIAL",
    waQuotaLimit: Number(t.wa_quota_limit ?? 150),
    waQuotaUsed: Number(t.wa_quota_used ?? 0),
    reminderOffsetHours: t.reminder_offset_hours === 24 ? 24 : 3,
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
      holderName: t.name || "",
    },
    loyalty: { ...DEFAULT_LOYALTY_CONFIG, ...(t.loyalty_config_json || {}) },
    trialEndsAt: t.trial_ends_at || null,
    paidUntil: t.paid_until || null,
  };
}

export function mapBranchRow(b: any): Branch {
  return {
    id: b.id,
    tenantId: b.tenant_id,
    name: b.name,
    address: b.address,
    mapsUrl: b.maps_url || "https://maps.google.com",
  };
}

export function mapBarberRow(b: any): Barber {
  return {
    id: b.id,
    tenantId: b.tenant_id,
    branchId: b.branch_id || "",
    emailGoogle: b.email_google || "",
    role: b.role || "BARBER",
    name: b.name,
    phoneWa: b.phone_wa || "",
    specialty: b.specialty || "Fade & Barba",
    avatarUrl: b.avatar_url || undefined,
    schedule: b.schedule_json || {},
    isActive: b.is_active !== false,
  };
}

export function mapServiceRow(s: any): Service {
  return {
    id: s.id,
    tenantId: s.tenant_id,
    barberId: s.barber_id || null,
    name: s.name,
    description: s.description || "",
    durationMin: Number(s.duration_min ?? 40),
    bufferMin: Number(s.buffer_min ?? 5),
    priceUsdRef: Number(s.price_usd_ref ?? 0),
    defaultCycleDays: ([7, 15, 21, 30].includes(Number(s.default_cycle_days))
      ? Number(s.default_cycle_days)
      : 21) as 7 | 15 | 21 | 30,
    isActive: s.is_active !== false,
  };
}

export function mapClientRow(c: any): Client {
  return {
    id: c.id,
    tenantId: c.tenant_id,
    name: c.name,
    phoneWa: c.phone_wa,
    isVerified: Boolean(c.is_verified),
    isTrusted: Boolean(c.is_trusted),
    shortToken: c.short_token,
    cutTags: Array.isArray(c.cut_tags) ? c.cut_tags : [],
    cutNotes: c.cut_notes || "",
    refPhotoWebpUrl: c.ref_photo_webp_url || undefined,
    cycleDays: ([7, 15, 21, 30].includes(Number(c.cycle_days))
      ? Number(c.cycle_days)
      : 21) as 7 | 15 | 21 | 30,
    lastCutAt: c.last_cut_at || null,
    reminderSnoozedUntil: c.reminder_snoozed_until || null,
    noShowCount: Number(c.no_show_count ?? 0),
    referralCode: c.referral_code || undefined,
    referredByClientId: c.referred_by_client_id || null,
    referralRewardGranted: Boolean(c.referral_reward_granted),
    loyaltyStamps: Number(c.loyalty_stamps ?? 0),
    loyaltyRewardsClaimed: Number(c.loyalty_rewards_claimed ?? 0),
    referralCreditUsd: Number(c.referral_credit_usd ?? 0),
    referralsCount: Number(c.referrals_count ?? 0),
  };
}

export function mapAppointmentRow(a: any): Appointment {
  return {
    id: a.id,
    tenantId: a.tenant_id,
    barberId: a.barber_id,
    clientId: a.client_id || null,
    serviceId: a.service_id || null,
    bookedForName: a.booked_for_name,
    phoneWa: a.phone_wa || "",
    startAt: a.start_at,
    endAt: a.end_at,
    status: a.status,
    holdExpiresAt: a.hold_expires_at || null,
    paymentMethod: a.payment_method || undefined,
    amountUsdRef: Number(a.amount_usd_ref ?? 0),
    discountUsd: a.discount_usd != null ? Number(a.discount_usd) : undefined,
    discountReason: a.discount_reason || undefined,
    referralCodeUsed: a.referral_code_used || undefined,
    currencyPaid: a.currency_paid || undefined,
    amountPaidRaw: a.amount_paid_raw != null ? Number(a.amount_paid_raw) : undefined,
    exchangeRateSnapshot:
      a.exchange_rate_snapshot != null ? Number(a.exchange_rate_snapshot) : undefined,
    reminderSent: Boolean(a.reminder_sent),
    shortToken: a.short_token,
    notes: a.notes || undefined,
    createdAt: a.created_at,
  };
}
