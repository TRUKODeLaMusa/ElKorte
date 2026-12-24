export type TenantPlan = "INDEPENDIENTE" | "BARBERIA" | "MULTI_SEDE";
export type TenantStatus = "TRIAL" | "ACTIVE" | "GRACE_PERIOD" | "SUSPENDED";
export type BarberRole = "OWNER" | "BARBER" | "SUPER_ADMIN";
export type AppointmentStatus =
  | "HOLD"
  | "PENDING"
  | "CONFIRMED"
  | "IN_CHAIR"
  | "COMPLETED"
  | "NO_SHOW"
  | "CANCELLED";

export type PaymentMethod =
  | "PAGO_MOVIL"
  | "ZELLE"
  | "BINANCE"
  | "EFECTIVO_USD"
  | "EFECTIVO_BS"
  | "PUNTO";

export type EmergencyScenario = "POWER_OUTAGE" | "DELAY" | "CLOSED_TODAY";
export type LoyaltyRewardType = "PERCENT" | "FIXED_USD" | "FREE_SERVICE";

export interface LoyaltyConfig {
  enabled: boolean;
  stampsRequired: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  referralEnabled: boolean;
  referralRewardUsd: number;
  referredWelcomeUsd: number;
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: true,
  stampsRequired: 6,
  rewardType: "PERCENT",
  rewardValue: 50,
  referralEnabled: true,
  referralRewardUsd: 2,
  referredWelcomeUsd: 1,
};

export interface PagoMovilInfo {
  bank: string;
  idNumber: string;
  phone: string;
  holderName: string;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  city: string;
  whatsappAdmin: string;
  logoUrl?: string;
  bannerUrl?: string;
  plan: TenantPlan;
  status: TenantStatus;
  waQuotaLimit: number;
  waQuotaUsed: number;
  reminderOffsetHours: 3 | 24;
  cancelWindowHours: number;
  exchangeRateBcv: number;
  delayMinutes: number;
  emergencyMode: boolean;
  emergencyScenario: EmergencyScenario | null;
  emergencyMessage: string;
  pagoMovil: PagoMovilInfo;
  loyalty?: LoyaltyConfig;
  trialEndsAt: string | null;
  paidUntil: string | null;
}

export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  address: string;
  mapsUrl: string;
}

export interface Barber {
  id: string;
  tenantId: string;
  branchId: string;
  emailGoogle: string;
  role: BarberRole;
  name: string;
  phoneWa: string;
  specialty: string;
  avatarUrl?: string;
  schedule: Record<string, [string, string][]>;
  isActive: boolean;
}

export interface Service {
  id: string;
  tenantId: string;
  /** Opcional: si es null/undefined aplica a toda la barbería; si tiene id es exclusivo de ese barbero */
  barberId?: string | null;
  name: string;
  description: string;
  durationMin: number;
  bufferMin: number;
  priceUsdRef: number;
  defaultCycleDays: 7 | 15 | 21 | 30;
  isActive: boolean;
}

export interface Client {
  id: string;
  tenantId: string;
  name: string;
  phoneWa: string;
  isVerified: boolean;
  isTrusted: boolean;
  shortToken: string;
  cutTags: string[];
  cutNotes: string;
  refPhotoWebpUrl?: string;
  cycleDays: 7 | 15 | 21 | 30;
  lastCutAt: string | null;
  reminderSnoozedUntil?: string | null;
  noShowCount: number;
  referralCode?: string;
  referredByClientId?: string | null;
  referralRewardGranted?: boolean;
  loyaltyStamps?: number;
  loyaltyRewardsClaimed?: number;
  referralCreditUsd?: number;
  referralsCount?: number;
}

export interface Appointment {
  id: string;
  tenantId: string;
  barberId: string;
  clientId: string | null;
  serviceId: string | null;
  bookedForName: string;
  phoneWa: string;
  startAt: string; // ISO UTC
  endAt: string; // ISO UTC
  status: AppointmentStatus;
  holdExpiresAt?: string | null;
  paymentMethod?: PaymentMethod;
  amountUsdRef: number;
  discountUsd?: number;
  discountReason?: "LOYALTY" | "REFERRAL";
  referralCodeUsed?: string;
  currencyPaid?: "USD" | "VES";
  amountPaidRaw?: number;
  exchangeRateSnapshot?: number;
  reminderSent: boolean;
  shortToken: string;
  notes?: string;
  createdAt: string;
}

export interface OtpChallenge {
  phoneWa: string;
  code: string;
  expiresAt: string;
  attempts: number;
}

export interface StaffSession {
  email: string;
  name: string;
  role: BarberRole;
  tenantId: string;
  barberId: string;
}

export interface AppState {
  tenants: Tenant[];
  branches: Branch[];
  barbers: Barber[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  session: StaffSession | null;
  lastSyncedAt: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PAGO_MOVIL: "Pago Móvil",
  ZELLE: "Zelle",
  BINANCE: "Binance Pay",
  EFECTIVO_USD: "Efectivo USD",
  EFECTIVO_BS: "Efectivo Bs",
  PUNTO: "Punto de Venta",
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  HOLD: "Bloqueado (5m)",
  PENDING: "Pendiente",
  CONFIRMED: "Confirmado",
  IN_CHAIR: "EN SILLA",
  COMPLETED: "Completado",
  NO_SHOW: "No asistió",
  CANCELLED: "Cancelado",
};

export const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  TRIAL: "Prueba (7 días)",
  ACTIVE: "Activo",
  GRACE_PERIOD: "En Gracia",
  SUSPENDED: "Suspendido",
};

export const PLAN_PRICES: Record<TenantPlan, number> = {
  INDEPENDIENTE: 10,
  BARBERIA: 25,
  MULTI_SEDE: 45,
};

export const COMMON_CUT_TAGS = [
  "Low Fade",
  "Mid Fade",
  "High Fade",
  "Taper Fade",
  "Skin Fade",
  "0.5",
  "Navaja",
  "Tijera Arriba",
  "Barba Larga",
  "Toalla Caliente",
  "Cejas",
  "Diseño",
];
