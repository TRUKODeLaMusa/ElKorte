"use client";

import { useState } from "react";
import { Check, Clock, Plus, Trash2 } from "lucide-react";
import { Barber } from "@/lib/types";
import { useElKorte } from "@/lib/store";

const DAYS: { key: string; label: string }[] = [
  { key: "mon", label: "Lunes" },
  { key: "tue", label: "Martes" },
  { key: "wed", label: "Miércoles" },
  { key: "thu", label: "Jueves" },
  { key: "fri", label: "Viernes" },
  { key: "sat", label: "Sábado" },
  { key: "sun", label: "Domingo" },
];

export function ScheduleEditor({
  barbers,
  defaultBarberId,
  canSwitchBarber,
}: {
  barbers: Barber[];
  defaultBarberId: string;
  canSwitchBarber: boolean;
}) {
  const { updateBarberSchedule } = useElKorte();
  const [selectedBarberId, setSelectedBarberId] = useState(
    defaultBarberId || barbers[0]?.id || ""
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [timeError, setTimeError] = useState("");

  const barber = barbers.find((b) => b.id === selectedBarberId) || barbers[0];
  if (!barber) return null;

  const commit = (next: Record<string, [string, string][]>) => {
    updateBarberSchedule(barber.id, next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const toggleDay = (dayKey: string, enabled: boolean) => {
    const next = { ...barber.schedule };
    next[dayKey] = enabled ? [["09:00", "21:00"]] : [];
    commit(next);
  };

  const updateWindow = (
    dayKey: string,
    idx: number,
    pos: 0 | 1,
    val: string
  ) => {
    const current = (barber.schedule[dayKey] || []).map(
      (w) => [...w] as [string, string]
    );
    if (!current[idx]) return;
    current[idx][pos] = val;
    if (current[idx][0] >= current[idx][1]) {
      setTimeError("La hora de cierre debe ser posterior a la hora de inicio.");
      return;
    }
    if (current.length === 2 && current[0][1] > current[1][0]) {
      setTimeError("El segundo bloque debe iniciar después o al terminar el primero.");
      return;
    }
    setTimeError("");
    commit({ ...barber.schedule, [dayKey]: current });
  };

  const addSplitBlock = (dayKey: string) => {
    const current = (barber.schedule[dayKey] || []).map(
      (w) => [...w] as [string, string]
    );
    if (current.length >= 2) return;
    current.push(["14:00", "21:30"]);
    commit({ ...barber.schedule, [dayKey]: current });
  };

  const removeSplitBlock = (dayKey: string) => {
    const current = (barber.schedule[dayKey] || []).slice(0, 1);
    commit({ ...barber.schedule, [dayKey]: current });
  };

  const applyCopyWeekdays = () => {
    const mon = barber.schedule.mon || [];
    const copy = mon.map((w) => [...w] as [string, string]);
    commit({
      ...barber.schedule,
      tue: copy.map((w) => [...w] as [string, string]),
      wed: copy.map((w) => [...w] as [string, string]),
      thu: copy.map((w) => [...w] as [string, string]),
      fri: copy.map((w) => [...w] as [string, string]),
    });
  };

  return (
    <section className="no-print rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Clock className="h-4 w-4 text-[#D4FF00]" />
            Horario de Trabajo y Días Activos
          </h2>
          <p className="text-[11px] text-[#9CA3AF]">
            Define días activos, horario corrido o partido (mañana + tarde/noche). Se actualiza al instante en tu link de reserva.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#25D366]/15 px-2.5 py-1 text-[11px] font-bold text-[#25D366]">
              <Check className="h-3 w-3" /> Guardado
            </span>
          )}
          <button
            type="button"
            onClick={applyCopyWeekdays}
            className="whitespace-nowrap rounded-lg border border-[#D4FF00]/35 bg-[#D4FF00]/10 px-3 py-1.5 text-[11px] font-bold text-[#D4FF00] hover:bg-[#D4FF00]/20"
          >
            Copiar Lunes a Mar–Vie
          </button>
          {canSwitchBarber && barbers.length > 1 && (
            <select
              value={barber.id}
              onChange={(e) => setSelectedBarberId(e.target.value)}
              className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-3 py-1.5 text-xs font-semibold text-[#F4F1EA]"
            >
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {timeError && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-400">
          {timeError}
        </div>
      )}

      <div className="space-y-2">
        {DAYS.map(({ key, label }) => {
          const blocks = barber.schedule[key] || [];
          const active = blocks.length > 0;
          return (
            <div
              key={key}
              className={`rounded-xl border p-3 transition ${
                active
                  ? "border-[#1F242B] bg-[#0B0D0F]"
                  : "border-[#1F242B]/50 bg-[#0B0D0F]/50 opacity-70"
              }`}
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <label className="inline-flex min-w-[115px] cursor-pointer items-center gap-2 text-sm font-bold">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => toggleDay(key, e.target.checked)}
                    className="h-4 w-4 accent-[#D4FF00]"
                  />
                  <span className={active ? "text-[#F4F1EA]" : "text-[#9CA3AF]"}>
                    {label}
                  </span>
                </label>

                {!active ? (
                  <span className="text-xs font-semibold text-[#9CA3AF]">
                    Día libre
                  </span>
                ) : (
                  <div className="flex flex-1 flex-col gap-2 sm:items-end">
                    {blocks.map(([start, end], idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase text-[#9CA3AF]">
                          {idx === 0 ? "Bloque 1" : "Tarde/Noche"}
                        </span>
                        <input
                          type="time"
                          value={start}
                          onChange={(e) => updateWindow(key, idx, 0, e.target.value)}
                          className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-1.5 font-display text-xs font-bold tabular-nums text-[#F4F1EA]"
                        />
                        <span className="text-xs text-[#9CA3AF]">a</span>
                        <input
                          type="time"
                          value={end}
                          onChange={(e) => updateWindow(key, idx, 1, e.target.value)}
                          className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-1.5 font-display text-xs font-bold tabular-nums text-[#D4FF00]"
                        />
                        {idx === 1 && (
                          <button
                            type="button"
                            onClick={() => removeSplitBlock(key)}
                            title="Quitar segundo bloque"
                            className="rounded-lg border border-[#1F242B] p-1.5 text-[#9CA3AF] hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {blocks.length < 2 && (
                      <button
                        type="button"
                        onClick={() => addSplitBlock(key)}
                        className="inline-flex items-center gap-1 self-start text-[11px] font-semibold text-[#D4FF00] hover:underline sm:self-end"
                      >
                        <Plus className="h-3 w-3" /> Añadir descanso / turno partido
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
