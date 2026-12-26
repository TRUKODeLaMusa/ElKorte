"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Pencil, Plus, Printer, Trash2, X } from "lucide-react";
import { PanelShell } from "@/components/PanelShell";
import { ElKorteMark } from "@/components/Brand";
import { BarberClipperIcon, BarberToolStrip } from "@/components/BarberIcons";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { ProfilePhotosEditor } from "@/components/ProfilePhotosEditor";
import { LoyaltySettingsCard } from "@/components/LoyaltySettingsCard";
import { BranchesEditor } from "@/components/BranchesEditor";
import { useElKorte } from "@/lib/store";
import { formatBs, formatUsd, getPublicBookingUrl } from "@/lib/time";
import { Service } from "@/lib/types";

interface ServiceDraft {
  id?: string;
  barberId: string; // "" = toda la barbería
  name: string;
  description: string;
  priceUsdRef: string;
  durationMin: string;
  bufferMin: string;
  defaultCycleDays: 7 | 15 | 21 | 30;
  isActive: boolean;
}

export default function PanelAjustesPage() {
  const { state, updateTenantSettings, upsertService, deleteService } = useElKorte();
  const tenant = state.tenants.find((t) => t.id === state.session?.tenantId);
  const allTenantBarbers = state.barbers.filter(
    (b) => b.tenantId === tenant?.id && b.role !== "SUPER_ADMIN"
  );
  const barbers = allTenantBarbers.filter((b) => b.isActive);
  const branches = state.branches.filter((br) => br.tenantId === tenant?.id);
  const services = state.services.filter((s) => s.tenantId === tenant?.id);

  const isIndividualBarber = state.session?.role === "BARBER";

  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ServiceDraft | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<string | null>(null);

  const [newDraft, setNewDraft] = useState<ServiceDraft>({
    barberId: isIndividualBarber ? state.session?.barberId || "" : "",
    name: "",
    description: "",
    priceUsdRef: "12",
    durationMin: "40",
    bufferMin: "5",
    defaultCycleDays: 21,
    isActive: true,
  });

  useEffect(() => {
    if (!tenant || typeof window === "undefined") return;
    const url = `${window.location.origin}/b/${tenant.slug}`;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#0B0D0F", light: "#F4F1EA" },
    })
      .then(setQrDataUrl)
      .catch(() => undefined);
  }, [tenant]);

  if (!tenant) return <PanelShell>Sin barbería.</PanelShell>;

  const startEdit = (s: Service) => {
    setEditingId(s.id);
    setEditDraft({
      id: s.id,
      barberId: s.barberId || "",
      name: s.name,
      description: s.description,
      priceUsdRef: String(s.priceUsdRef),
      durationMin: String(s.durationMin),
      bufferMin: String(s.bufferMin),
      defaultCycleDays: s.defaultCycleDays,
      isActive: s.isActive,
    });
  };

  const handleSaveEdit = () => {
    if (!editDraft || !editDraft.name.trim()) return;
    upsertService({
      id: editDraft.id,
      tenantId: tenant.id,
      barberId: isIndividualBarber ? state.session?.barberId || null : editDraft.barberId || null,
      name: editDraft.name.trim(),
      description: editDraft.description.trim(),
      durationMin: Math.max(5, Number(editDraft.durationMin) || 40),
      bufferMin: Math.max(0, Number(editDraft.bufferMin) || 0),
      priceUsdRef: Math.max(0, Number(editDraft.priceUsdRef) || 0),
      defaultCycleDays: editDraft.defaultCycleDays,
      isActive: editDraft.isActive,
    });
    setEditingId(null);
    setEditDraft(null);
  };

  const handleAddService = () => {
    if (!newDraft.name.trim()) return;
    upsertService({
      tenantId: tenant.id,
      barberId: isIndividualBarber ? state.session?.barberId || null : newDraft.barberId || null,
      name: newDraft.name.trim(),
      description:
        newDraft.description.trim() || "Servicio personalizado de barbería.",
      durationMin: Math.max(5, Number(newDraft.durationMin) || 40),
      bufferMin: Math.max(0, Number(newDraft.bufferMin) || 0),
      priceUsdRef: Math.max(0, Number(newDraft.priceUsdRef) || 0),
      defaultCycleDays: newDraft.defaultCycleDays,
      isActive: true,
    });
    setNewDraft((prev) => ({
      ...prev,
      name: "",
      description: "",
      priceUsdRef: "12",
      durationMin: "40",
      bufferMin: "5",
      defaultCycleDays: 21,
    }));
  };

  const canEditService = (s: Service) => {
    if (!isIndividualBarber) return true;
    return !s.barberId || s.barberId === state.session?.barberId;
  };

  return (
    <PanelShell>
      <div className="space-y-6">
        <div className="no-print flex items-center gap-3">
          <ElKorteMark sizePx={40} />
          <div>
            <h1 className="flex items-center gap-2 font-display text-xl font-bold sm:text-2xl">
              Ajustes y Marca
              <BarberClipperIcon className="h-5 w-5" />
            </h1>
            <p className="text-xs text-[#9CA3AF]">
              Edita títulos, descripciones, precios en USD/Bs, duración, ciclo y asigna servicios por barbero o para todo el local.
            </p>
          </div>
        </div>

        {/* Perfil y Fotos de tu página (/b/[slug]) */}
        <ProfilePhotosEditor
          tenant={tenant}
          branches={branches}
          barbers={allTenantBarbers}
          isIndividualBarber={isIndividualBarber}
          currentBarberId={state.session?.barberId}
        />

        {/* Sedes / Sucursales (solo dueño / admin) */}
        {!isIndividualBarber && <BranchesEditor tenant={tenant} branches={branches} />}

        {/* Pago Móvil & Reglas (solo dueño / admin) */}
        {!isIndividualBarber && (
        <section className="no-print grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Datos de Pago Móvil</h2>
            <input
              value={tenant.pagoMovil.bank}
              onChange={(e) =>
                updateTenantSettings(tenant.id, {
                  pagoMovil: { ...tenant.pagoMovil, bank: e.target.value },
                })
              }
              placeholder="Banco"
              className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={tenant.pagoMovil.idNumber}
                onChange={(e) =>
                  updateTenantSettings(tenant.id, {
                    pagoMovil: { ...tenant.pagoMovil, idNumber: e.target.value },
                  })
                }
                placeholder="CI / RIF"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs tabular-nums"
              />
              <input
                value={tenant.pagoMovil.phone}
                onChange={(e) =>
                  updateTenantSettings(tenant.id, {
                    pagoMovil: { ...tenant.pagoMovil, phone: e.target.value },
                  })
                }
                placeholder="Teléfono"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <input
              value={tenant.pagoMovil.holderName}
              onChange={(e) =>
                updateTenantSettings(tenant.id, {
                  pagoMovil: { ...tenant.pagoMovil, holderName: e.target.value },
                })
              }
              placeholder="Titular"
              className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
            />
          </div>

          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Reglas de Agenda</h2>
            <label className="block text-xs text-[#9CA3AF]">
              Tasa BCV (Bs por $1)
              <input
                type="number"
                step="0.1"
                min="0.01"
                value={tenant.exchangeRateBcv}
                onChange={(e) =>
                  updateTenantSettings(tenant.id, {
                    exchangeRateBcv: Math.max(0.01, Number(e.target.value) || 0.01),
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm font-bold tabular-nums text-[#D4FF00]"
              />
            </label>
            <label className="block text-xs text-[#9CA3AF]">
              Ventana mínima para cancelar (horas antes)
              <input
                type="number"
                value={tenant.cancelWindowHours}
                onChange={(e) =>
                  updateTenantSettings(tenant.id, {
                    cancelWindowHours: Number(e.target.value) || 0,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>
        </section>
        )}

        {/* Fidelidad y Códigos de Referido (solo dueño / admin) */}
        {!isIndividualBarber && <LoyaltySettingsCard tenant={tenant} />}

        {/* Horario de Trabajo y Días Activos (por barbero) */}
        <ScheduleEditor
          barbers={barbers}
          defaultBarberId={state.session?.barberId || barbers[0]?.id || ""}
          canSwitchBarber={!isIndividualBarber}
        />

        {/* Services Full Editable CRUD */}
        <section className="no-print rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">
                Servicios y Precios (100% Editables)
              </h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Toca <strong>Editar</strong> en cualquier servicio para cambiar título, descripción, precio USD, duración, ciclo o asignarlo a un barbero.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {services.map((s) => {
              const ownerBarber = barbers.find((b) => b.id === s.barberId);
              const isEditing = editingId === s.id && editDraft;

              if (isEditing && editDraft) {
                return (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-[#D4FF00] bg-[#0B0D0F] p-4 space-y-3"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="text-[11px] text-[#9CA3AF]">
                        Título del servicio
                        <input
                          value={editDraft.name}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, name: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-semibold text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
                        />
                      </label>
                      <label className="text-[11px] text-[#9CA3AF]">
                        Disponible para
                        <select
                          value={editDraft.barberId}
                          disabled={isIndividualBarber}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, barberId: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none disabled:opacity-60"
                        >
                          {!isIndividualBarber && <option value="">Toda la barbería</option>}
                          {barbers.map((b) => (
                            <option key={b.id} value={b.id}>
                              Solo {b.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block text-[11px] text-[#9CA3AF]">
                      Descripción
                      <input
                        value={editDraft.description}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, description: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <label className="text-[11px] text-[#9CA3AF]">
                        Precio (USD)
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={editDraft.priceUsdRef}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, priceUsdRef: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-bold tabular-nums text-[#D4FF00] focus:border-[#D4FF00] focus:outline-none"
                        />
                        <span className="mt-0.5 block text-[10px] tabular-nums text-[#9CA3AF]">
                          ≈ {formatBs(Number(editDraft.priceUsdRef) || 0, tenant.exchangeRateBcv)}
                        </span>
                      </label>
                      <label className="text-[11px] text-[#9CA3AF]">
                        Duración (min)
                        <input
                          type="number"
                          min="5"
                          step="5"
                          value={editDraft.durationMin}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, durationMin: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm tabular-nums text-[#F4F1EA]"
                        />
                      </label>
                      <label className="text-[11px] text-[#9CA3AF]">
                        Buffer prep (min)
                        <input
                          type="number"
                          min="0"
                          value={editDraft.bufferMin}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, bufferMin: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm tabular-nums text-[#F4F1EA]"
                        />
                      </label>
                      <label className="text-[11px] text-[#9CA3AF]">
                        Ciclo retorno
                        <select
                          value={editDraft.defaultCycleDays}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              defaultCycleDays: Number(e.target.value) as 7 | 15 | 21 | 30,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm text-[#F4F1EA]"
                        >
                          <option value={7}>7 días (semanal)</option>
                          <option value={15}>15 días</option>
                          <option value={21}>21 días</option>
                          <option value={30}>30 días</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C9CDD3]">
                        <input
                          type="checkbox"
                          checked={editDraft.isActive}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, isActive: e.target.checked })
                          }
                          className="accent-[#D4FF00]"
                        />
                        Visible en agenda pública
                      </label>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1F242B] px-3 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F4F1EA]"
                        >
                          <X className="h-3.5 w-3.5" /> Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#D4FF00] px-4 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
                        >
                          <Check className="h-3.5 w-3.5" /> Guardar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={s.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-3 text-sm ${
                    !s.isActive ? "opacity-55" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-[#F4F1EA]">
                        {s.name}
                      </span>
                      <span className="rounded-md border border-[#1F242B] bg-[#161A1E] px-2 py-0.5 text-[10px] font-semibold text-[#C9CDD3]">
                        {ownerBarber ? `Solo ${ownerBarber.name}` : "Toda la barbería"}
                      </span>
                      {!s.isActive && (
                        <span className="rounded-md bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400">
                          Oculto
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#9CA3AF]">{s.description}</p>
                    <div className="mt-1 text-[11px] tabular-nums text-[#C9CDD3]">
                      <strong className="text-[#D4FF00]">{formatUsd(s.priceUsdRef)}</strong>{" "}
                      <span className="text-[#9CA3AF]">
                        ({formatBs(s.priceUsdRef, tenant.exchangeRateBcv)})
                      </span>{" "}
                      · {s.durationMin}m + {s.bufferMin}m prep · ciclo {s.defaultCycleDays}d
                    </div>
                  </div>
                  {canEditService(s) && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(s)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-1.5 text-xs font-bold text-[#D4FF00] hover:border-[#D4FF00]/60"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteServiceId === s.id) {
                            deleteService(s.id);
                            setConfirmDeleteServiceId(null);
                          } else {
                            setConfirmDeleteServiceId(s.id);
                          }
                        }}
                        title="Eliminar servicio"
                        className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-bold transition ${
                          confirmDeleteServiceId === s.id
                            ? "border-red-500 bg-red-600 text-white"
                            : "w-8 border-[#1F242B] bg-[#161A1E] text-[#9CA3AF] hover:text-red-400"
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
                        {confirmDeleteServiceId === s.id ? "¿Seguro?" : null}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add New Service Form */}
          <div className="rounded-2xl border border-dashed border-[#1F242B] bg-[#0B0D0F]/60 p-4 space-y-3">
            <div className="text-xs font-bold text-[#D4FF00]">+ Agregar nuevo servicio</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={newDraft.name}
                onChange={(e) => setNewDraft({ ...newDraft, name: e.target.value })}
                placeholder="Título (ej. Corte Niño, Mullet + Diseño)"
                className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA]"
              />
              <select
                value={newDraft.barberId}
                disabled={isIndividualBarber}
                onChange={(e) => setNewDraft({ ...newDraft, barberId: e.target.value })}
                className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] disabled:opacity-60"
              >
                {!isIndividualBarber && <option value="">Disponible para toda la barbería</option>}
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    Solo {b.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={newDraft.description}
              onChange={(e) => setNewDraft({ ...newDraft, description: e.target.value })}
              placeholder="Descripción breve (opcional)"
              className="w-full rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA]"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <input
                type="number"
                step="0.5"
                min="0"
                value={newDraft.priceUsdRef}
                onChange={(e) => setNewDraft({ ...newDraft, priceUsdRef: e.target.value })}
                placeholder="Precio USD"
                className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs font-bold tabular-nums text-[#D4FF00]"
              />
              <input
                type="number"
                min="5"
                value={newDraft.durationMin}
                onChange={(e) => setNewDraft({ ...newDraft, durationMin: e.target.value })}
                placeholder="Min"
                className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs tabular-nums"
              />
              <select
                value={newDraft.defaultCycleDays}
                onChange={(e) =>
                  setNewDraft({
                    ...newDraft,
                    defaultCycleDays: Number(e.target.value) as 7 | 15 | 21 | 30,
                  })
                }
                className="rounded-xl border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs"
              >
                <option value={7}>Ciclo 7d (semanal)</option>
                <option value={15}>Ciclo 15d</option>
                <option value={21}>Ciclo 21d</option>
                <option value={30}>Ciclo 30d</option>
              </select>
              <button
                type="button"
                onClick={handleAddService}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#D4FF00] px-4 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
              >
                <Plus className="h-4 w-4" /> Agregar
              </button>
            </div>
          </div>
        </section>

        {/* Brand Applications: QR Mirror Sticker + IG Story Template */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#D4FF00]/40 bg-[#0B0D0F] p-6 text-center space-y-3">
            <ElKorteMark sizePx={52} className="mx-auto" />
            <BarberToolStrip />
            <div className="font-display text-lg font-bold tracking-tight">
              {tenant.name}
            </div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#D4FF00]">
              Agenda tu próxima terapia en 10 seg
            </div>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="QR de reserva"
                className="mx-auto h-44 w-44 rounded-xl border-2 border-[#D4FF00] p-1 bg-[#F4F1EA]"
              />
            )}
            <div className="font-mono text-xs text-[#9CA3AF] break-all">
              {getPublicBookingUrl(tenant.slug)}
            </div>
            <button
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-xl bg-[#D4FF00] px-4 py-2 text-xs font-bold text-[#0B0D0F]"
            >
              <Printer className="h-4 w-4" /> Imprimir sticker de espejo
            </button>
          </div>

          <div className="no-print flex flex-col justify-between rounded-2xl border border-[#1F242B] bg-[#161A1E] p-6 space-y-4">
            <div className="space-y-3 rounded-xl border border-[#D4FF00]/30 bg-[#0B0D0F] p-5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4FF00]">
                Plantilla Historia IG / Estado WA
              </div>
              <div className="font-display text-2xl font-bold leading-tight">
                TURNOS DISPONIBLES HOY
              </div>
              <div className="text-xs text-[#C9CDD3]">
                Más que un corte, es tu terapia.
              </div>
              <div className="inline-block rounded-full bg-[#D4FF00] px-4 py-1.5 font-mono text-xs font-bold text-[#0B0D0F] break-all">
                {getPublicBookingUrl(tenant.slug)}
              </div>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Haz captura a esta tarjeta negra + lima neón y súbela a tus estados de WhatsApp o historias de Instagram con el sticker de enlace hacia <strong>/b/{tenant.slug}</strong>.
            </p>
          </div>
        </section>
      </div>
    </PanelShell>
  );
}
