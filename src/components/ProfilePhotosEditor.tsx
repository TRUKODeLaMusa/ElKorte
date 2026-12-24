"use client";

import { useEffect, useState } from "react";
import {
  Camera,
  Check,
  ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Barber, BarberRole, Branch, Tenant } from "@/lib/types";
import { useElKorte } from "@/lib/store";
import { ElKorteMark } from "./Brand";

function compressToWebp(
  file: File,
  maxWidth: number,
  quality: number,
  onDone: (dataUrl: string) => void
) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      onDone(canvas.toDataURL("image/webp", quality));
    };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}

interface BarberDraft {
  id?: string;
  branchId: string;
  name: string;
  specialty: string;
  phoneWa: string;
  emailGoogle: string;
  role: BarberRole;
  isActive: boolean;
}

const EMPTY_BARBER_DRAFT: BarberDraft = {
  branchId: "",
  name: "",
  specialty: "",
  phoneWa: "+58",
  emailGoogle: "",
  role: "BARBER",
  isActive: true,
};

export function ProfilePhotosEditor({
  tenant,
  branches,
  barbers,
  isIndividualBarber,
  currentBarberId,
}: {
  tenant: Tenant;
  branches: Branch[];
  barbers: Barber[];
  isIndividualBarber: boolean;
  currentBarberId?: string;
}) {
  const { updateTenantSettings, updateBarberAvatar, upsertBarber, deleteBarber } =
    useElKorte();

  const [bizName, setBizName] = useState(tenant.name);
  const [bizTagline, setBizTagline] = useState(tenant.tagline);
  const [savedMsg, setSavedMsg] = useState<string>("");

  const [editingBarberId, setEditingBarberId] = useState<string | null>(null);
  const [showAddBarber, setShowAddBarber] = useState(false);
  const [barberDraft, setBarberDraft] = useState<BarberDraft>(EMPTY_BARBER_DRAFT);
  const [barberError, setBarberError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setBizName(tenant.name);
    setBizTagline(tenant.tagline);
  }, [tenant.id, tenant.name, tenant.tagline]);

  const flashSaved = (label = "Guardado") => {
    setSavedMsg(label);
    setTimeout(() => setSavedMsg(""), 2200);
  };

  const handleSaveBusiness = () => {
    updateTenantSettings(tenant.id, {
      name: bizName.trim() || tenant.name,
      tagline: bizTagline.trim(),
    });
    flashSaved("Perfil guardado");
  };

  const startEditBarber = (b: Barber) => {
    setShowAddBarber(false);
    setBarberError("");
    setConfirmDeleteId(null);
    setEditingBarberId(b.id);
    setBarberDraft({
      id: b.id,
      branchId: b.branchId || branches[0]?.id || "",
      name: b.name,
      specialty: b.specialty,
      phoneWa: b.phoneWa,
      emailGoogle: b.emailGoogle,
      role: b.role,
      isActive: b.isActive,
    });
  };

  const startAddBarber = () => {
    setEditingBarberId(null);
    setBarberError("");
    setConfirmDeleteId(null);
    setBarberDraft({ ...EMPTY_BARBER_DRAFT, branchId: branches[0]?.id || "" });
    setShowAddBarber(true);
  };

  const handleSaveBarber = () => {
    if (!barberDraft.name.trim()) {
      setBarberError("Escribe el nombre del barbero o barbera.");
      return;
    }
    const cleanEmail =
      barberDraft.emailGoogle.trim().toLowerCase() ||
      `${barberDraft.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "")}@${tenant.slug}.ve`;

    const existing = editingBarberId
      ? barbers.find((b) => b.id === editingBarberId)
      : undefined;

    upsertBarber({
      id: editingBarberId || undefined,
      tenantId: tenant.id,
      branchId: barberDraft.branchId || existing?.branchId || branches[0]?.id || "",
      emailGoogle: cleanEmail,
      role: barberDraft.role,
      name: barberDraft.name.trim(),
      phoneWa: barberDraft.phoneWa || "+58",
      specialty: barberDraft.specialty.trim() || "Fade & Barba",
      avatarUrl: existing?.avatarUrl,
      isActive: barberDraft.isActive,
      schedule: existing?.schedule,
    });
    setEditingBarberId(null);
    setShowAddBarber(false);
    setBarberDraft({ ...EMPTY_BARBER_DRAFT });
    setBarberError("");
    flashSaved(editingBarberId ? "Barbero actualizado" : "Barbero agregado");
  };

  const visibleBarbers = barbers.filter(
    (b) => !isIndividualBarber || b.id === currentBarberId
  );

  return (
    <section className="no-print rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <ImageIcon className="h-4 w-4 text-[#D4FF00]" />
            Perfil y Fotos de tu Página (/b/{tenant.slug})
          </h2>
          <p className="text-[11px] text-[#9CA3AF]">
            Personaliza el nombre, eslogan, logo, banner y gestiona todo tu equipo de barberos. Las imágenes se comprimen a WebP.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#25D366]/15 px-3 py-1 text-[11px] font-bold text-[#25D366]">
            <Check className="h-3.5 w-3.5" /> {savedMsg}
          </span>
        )}
      </div>

      {/* Name & tagline with explicit Save button */}
      {!isIndividualBarber && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[11px] text-[#9CA3AF]">
              Nombre del negocio
              <input
                value={bizName}
                onChange={(e) => {
                  setBizName(e.target.value);
                  updateTenantSettings(tenant.id, { name: e.target.value });
                }}
                className="mt-1 w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm font-semibold text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
            </label>
            <label className="text-[11px] text-[#9CA3AF]">
              Eslogan / subtítulo
              <input
                value={bizTagline}
                onChange={(e) => {
                  setBizTagline(e.target.value);
                  updateTenantSettings(tenant.id, { tagline: e.target.value });
                }}
                className="mt-1 w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#9CA3AF]">
              Los cambios se guardan en tiempo real; usa el botón si deseas confirmar.
            </span>
            <button
              type="button"
              onClick={handleSaveBusiness}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4FF00] px-4 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
            >
              <Save className="h-3.5 w-3.5" /> Guardar cambios
            </button>
          </div>
        </div>
      )}

      {/* Business Logo + Banner */}
      {!isIndividualBarber && (
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-4 flex flex-col items-center gap-3 text-center">
            <div className="text-xs font-bold text-[#C9CDD3]">
              Logo / Foto de perfil
            </div>
            {tenant.logoUrl ? (
              <div
                style={{ width: 64, height: 64, minWidth: 64, minHeight: 64 }}
                className="overflow-hidden rounded-xl border border-[#D4FF00]/50 bg-[#0B0D0F]"
              >
                <img
                  src={tenant.logoUrl}
                  alt={tenant.name}
                  width={64}
                  height={64}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              </div>
            ) : (
              <ElKorteMark sizePx={64} />
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#D4FF00] px-3 py-1.5 text-[11px] font-bold text-[#0B0D0F] hover:brightness-105">
                <Camera className="h-3.5 w-3.5" /> Subir logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      compressToWebp(f, 360, 0.8, (url) => {
                        updateTenantSettings(tenant.id, { logoUrl: url });
                        flashSaved("Logo guardado");
                      });
                    }
                  }}
                />
              </label>
              {tenant.logoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    updateTenantSettings(tenant.id, { logoUrl: undefined });
                    flashSaved("Logo restablecido");
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1F242B] px-2.5 py-1.5 text-[11px] font-semibold text-[#9CA3AF] hover:text-[#F4F1EA]"
                >
                  <RotateCcw className="h-3 w-3" /> Por defecto
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-8 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#C9CDD3]">
                Banner principal de tu barbería
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#D4FF00] px-3 py-1.5 text-[11px] font-bold text-[#0B0D0F] hover:brightness-105">
                  <Camera className="h-3.5 w-3.5" /> Cambiar banner
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        compressToWebp(f, 1200, 0.78, (url) => {
                          updateTenantSettings(tenant.id, { bannerUrl: url });
                          flashSaved("Banner guardado");
                        });
                      }
                    }}
                  />
                </label>
                {tenant.bannerUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updateTenantSettings(tenant.id, { bannerUrl: undefined });
                      flashSaved("Banner quitado");
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1F242B] px-2.5 py-1.5 text-[11px] font-semibold text-[#9CA3AF] hover:text-[#F4F1EA]"
                  >
                    <RotateCcw className="h-3 w-3" /> Quitar
                  </button>
                )}
              </div>
            </div>
            <div className="relative h-28 overflow-hidden rounded-xl border border-[#1F242B]">
              <img
                src={tenant.bannerUrl || "/images/hero-tools.jpg"}
                alt="Banner barbería"
                className="h-full w-full object-cover object-center opacity-80"
              />
            </div>
          </div>
        </div>
      )}

      {/* Barber Team CRUD + Avatars */}
      <div className="space-y-3 border-t border-[#1F242B] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-[#F4F1EA]">
              Equipo de Barberos ({visibleBarbers.length})
            </div>
            <div className="text-[11px] text-[#9CA3AF]">
              Sube fotos, edita datos de contacto, desactiva o elimina integrantes y agrega nuevos barberos.
            </div>
          </div>
          {!isIndividualBarber && (
            <button
              type="button"
              onClick={startAddBarber}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4FF00] px-3.5 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" /> Agregar barbero
            </button>
          )}
        </div>

        {/* Add/Edit Barber Inline Form */}
        {(showAddBarber || editingBarberId) && (
          <div className="rounded-xl border border-[#D4FF00]/60 bg-[#0B0D0F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#D4FF00]">
                {editingBarberId ? "Editar barbero / barbera" : "Nuevo barbero / barbera"}
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddBarber(false);
                  setEditingBarberId(null);
                  setBarberError("");
                }}
                className="text-[#9CA3AF] hover:text-[#F4F1EA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={barberDraft.name}
                onChange={(e) => setBarberDraft({ ...barberDraft, name: e.target.value })}
                placeholder="Nombre completo o apodo"
                className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
              <input
                value={barberDraft.specialty}
                onChange={(e) =>
                  setBarberDraft({ ...barberDraft, specialty: e.target.value })
                }
                placeholder="Especialidad (ej. Skin Fade & Barba)"
                className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
              <input
                value={barberDraft.phoneWa}
                onChange={(e) =>
                  setBarberDraft({ ...barberDraft, phoneWa: e.target.value })
                }
                placeholder="WhatsApp (+58...)"
                className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs tabular-nums text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
              <input
                value={barberDraft.emailGoogle}
                onChange={(e) =>
                  setBarberDraft({ ...barberDraft, emailGoogle: e.target.value })
                }
                placeholder="Correo Google (para iniciar sesión)"
                className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={barberDraft.role}
                  onChange={(e) =>
                    setBarberDraft({
                      ...barberDraft,
                      role: e.target.value as BarberRole,
                    })
                  }
                  className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-1.5 text-xs text-[#F4F1EA]"
                >
                  <option value="BARBER">Rol: Barbero / Barbera</option>
                  <option value="OWNER">Rol: Dueño / Encargado</option>
                </select>
                {branches.length > 1 && (
                  <select
                    value={barberDraft.branchId || branches[0]?.id || ""}
                    onChange={(e) =>
                      setBarberDraft({ ...barberDraft, branchId: e.target.value })
                    }
                    className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-1.5 text-xs text-[#F4F1EA]"
                  >
                    {branches.map((br) => (
                      <option key={br.id} value={br.id}>
                        {br.name}
                      </option>
                    ))}
                  </select>
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#C9CDD3]">
                  <input
                    type="checkbox"
                    checked={barberDraft.isActive}
                    onChange={(e) =>
                      setBarberDraft({ ...barberDraft, isActive: e.target.checked })
                    }
                    className="accent-[#D4FF00]"
                  />
                  Activo en agenda
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddBarber(false);
                    setEditingBarberId(null);
                    setBarberError("");
                  }}
                  className="rounded-lg border border-[#1F242B] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#F4F1EA]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveBarber}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D4FF00] px-4 py-1.5 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
                >
                  <Check className="h-3.5 w-3.5" /> Guardar barbero
                </button>
              </div>
            </div>
            {barberError && (
              <div className="text-[11px] font-semibold text-red-400">{barberError}</div>
            )}
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleBarbers.map((b) => (
            <div
              key={b.id}
              className={`flex flex-col gap-2.5 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3 ${
                !b.isActive ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                {b.avatarUrl ? (
                  <img
                    src={b.avatarUrl}
                    alt={b.name}
                    width={44}
                    height={44}
                    style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, objectFit: "cover" }}
                    className="shrink-0 rounded-full border border-[#D4FF00]/50"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#1F242B] bg-[#161A1E] font-display text-sm font-bold text-[#D4FF00]">
                    {b.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-[#F4F1EA]">
                      {b.name}
                    </span>
                    {!b.isActive && (
                      <span className="shrink-0 rounded bg-red-500/20 px-1.5 py-0.5 text-[9px] font-bold text-red-400">
                        Inactivo
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-[#9CA3AF]">
                    {b.specialty}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <label className="cursor-pointer text-[10px] font-bold text-[#D4FF00] hover:underline">
                      Subir foto
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            compressToWebp(f, 320, 0.8, (url) => {
                              updateBarberAvatar(b.id, url);
                              flashSaved("Foto actualizada");
                            });
                          }
                        }}
                      />
                    </label>
                    {b.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => updateBarberAvatar(b.id, undefined)}
                        className="text-[10px] text-[#9CA3AF] hover:text-red-400"
                      >
                        Quitar foto
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#1F242B] pt-2">
                <span className="truncate font-mono text-[10px] text-[#9CA3AF]">
                  {b.emailGoogle}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditBarber(b)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#1F242B] bg-[#161A1E] px-2 py-1 text-[10px] font-bold text-[#D4FF00] hover:border-[#D4FF00]/60"
                  >
                    <Pencil className="h-3 w-3" /> Editar
                  </button>
                  {!isIndividualBarber && b.id !== currentBarberId && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDeleteId === b.id) {
                          deleteBarber(b.id);
                          setConfirmDeleteId(null);
                          flashSaved("Barbero eliminado");
                        } else {
                          setConfirmDeleteId(b.id);
                        }
                      }}
                      title="Eliminar barbero"
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                        confirmDeleteId === b.id
                          ? "border-red-500 bg-red-600 text-white"
                          : "border-[#1F242B] bg-[#161A1E] text-[#9CA3AF] hover:text-red-400"
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                      {confirmDeleteId === b.id ? "¿Seguro?" : ""}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
