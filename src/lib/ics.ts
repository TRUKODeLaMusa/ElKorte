import { Appointment, Branch, Service, Tenant } from "./types";

function toIcsUtc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function generateIcsContent(params: {
  appointment: Appointment;
  tenant: Tenant;
  service?: Service;
  branch?: Branch;
  barberName: string;
}): string {
  const { appointment, tenant, service, branch, barberName } = params;
  const title = `${service?.name || "Corte"} — ${tenant.name}`;
  const location = branch ? `${branch.name}, ${branch.address}` : tenant.city;
  const description = `Tu turno con ${barberName} en ${tenant.name}. Más que un corte, es tu terapia. Token: ${appointment.shortToken}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//El Korte//Agenda PWA//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${appointment.id}@elkorte.app`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${toIcsUtc(appointment.startAt)}`,
    `DTEND:${toIcsUtc(appointment.endAt)}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:Recordatorio: ${title}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadIcsFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
