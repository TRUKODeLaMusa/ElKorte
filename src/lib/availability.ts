import { Appointment, Barber, Service } from "./types";
import { caracasLocalToUtcIso, getWeekdayKey } from "./time";

export interface TimeSlot {
  startAt: string; // ISO UTC
  endAt: string; // ISO UTC
  label: string; // HH:mm in Caracas
  available: boolean;
}

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToHhmm(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function isSlotBlocking(apt: Appointment, nowMs: number): boolean {
  if (apt.status === "HOLD") {
    if (!apt.holdExpiresAt) return false;
    return new Date(apt.holdExpiresAt).getTime() > nowMs;
  }
  return (
    apt.status === "PENDING" ||
    apt.status === "CONFIRMED" ||
    apt.status === "IN_CHAIR"
  );
}

export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const aS = new Date(aStart).getTime();
  const aE = new Date(aEnd).getTime();
  const bS = new Date(bStart).getTime();
  const bE = new Date(bEnd).getTime();
  return aS < bE && bS < aE;
}

export function getAvailableSlots(params: {
  barber: Barber;
  service: Service;
  dateKey: string; // YYYY-MM-DD Caracas
  appointments: Appointment[];
  stepMin?: number;
}): TimeSlot[] {
  const { barber, service, dateKey, appointments, stepMin = 30 } = params;
  const weekday = getWeekdayKey(dateKey);
  const windows = barber.schedule[weekday] || [];
  if (windows.length === 0) return [];

  const durationTotal = service.durationMin + service.bufferMin;
  const nowMs = Date.now();
  const barberBlocking = appointments.filter(
    (a) => a.barberId === barber.id && isSlotBlocking(a, nowMs)
  );

  const slots: TimeSlot[] = [];
  for (const [startStr, endStr] of windows) {
    const startMin = hhmmToMinutes(startStr);
    const endMin = hhmmToMinutes(endStr);

    for (let cursor = startMin; cursor + durationTotal <= endMin; cursor += stepMin) {
      const label = minutesToHhmm(cursor);
      const endLabel = minutesToHhmm(cursor + durationTotal);
      const startAt = caracasLocalToUtcIso(dateKey, label);
      const endAt = caracasLocalToUtcIso(dateKey, endLabel);

      const inPast = new Date(startAt).getTime() < nowMs + 5 * 60 * 1000;
      const collides = barberBlocking.some((a) =>
        intervalsOverlap(startAt, endAt, a.startAt, a.endAt)
      );

      slots.push({
        startAt,
        endAt,
        label,
        available: !inPast && !collides,
      });
    }
  }
  return slots;
}
