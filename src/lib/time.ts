export const CARACAS_TZ = "America/Caracas";
const CARACAS_OFFSET_MS = -4 * 60 * 60 * 1000; // UTC-4 fixed (no DST in Venezuela)

export function formatCaracasTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("es-VE", {
    timeZone: CARACAS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .toLowerCase();
}

export function formatCaracasTime24(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CARACAS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatCaracasDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("es-VE", {
    timeZone: CARACAS_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function toCaracasDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CARACAS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function getCaracasTodayKey(): string {
  return toCaracasDateKey(new Date());
}

/** Build a UTC ISO string from a Caracas local date (YYYY-MM-DD) and time (HH:mm) */
export function caracasLocalToUtcIso(dateKey: string, timeHHMM: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = timeHHMM.split(":").map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - CARACAS_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

export function getWeekdayKey(dateKey: string): string {
  const iso = caracasLocalToUtcIso(dateKey, "12:00");
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: CARACAS_TZ,
    weekday: "short",
  })
    .format(new Date(iso))
    .toLowerCase();
  return wd.slice(0, 3);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const base = new Date(caracasLocalToUtcIso(dateKey, "12:00"));
  base.setUTCDate(base.getUTCDate() + days);
  return toCaracasDateKey(base);
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatBs(amountUsd: number, rateBcv: number): string {
  const bs = amountUsd * rateBcv;
  return `${bs.toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Bs`;
}

export function normalizeVePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("58")) return `+${digits}`;
  if (digits.startsWith("0")) return `+58${digits.slice(1)}`;
  return `+58${digits}`;
}

export function buildWaLink(phoneRaw: string, message: string): string {
  if (!phoneRaw || !phoneRaw.replace(/\D/g, "")) {
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }
  const digits = normalizeVePhone(phoneRaw).replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getPublicBookingUrl(slug: string, refCode?: string): string {
  const path = `/b/${slug}${refCode ? `?ref=${encodeURIComponent(refCode)}` : ""}`;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

export function generateShortToken(prefix = "ek"): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

export function isSameDayCaracas(iso: string, dateKey: string): boolean {
  return toCaracasDateKey(iso) === dateKey;
}

export function daysSince(iso: string | null): number {
  if (!iso) return 999;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}
