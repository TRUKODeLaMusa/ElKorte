"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, LogOut, Pencil, Plus, RotateCcw, Shield, Trash2, X } from "lucide-react";
import { useElKorte } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { ElKorteMark } from "@/components/Brand";
import { BarberToolStrip } from "@/components/BarberIcons";
import {
  PLAN_PRICES,
  TENANT_STATUS_LABELS,
  TenantPlan,
  TenantStatus,
} from "@/lib/types";

export default function SuperAdminPage() {
  const {
    state,
    hydrated,
    syncError,
    loginStaffByEmail,
    loginStaffWithSupabase,
    loginStaffWithGoogle,
    logoutStaff,
    adminUpdateTenant,
    adminDeleteTenant,
    adminCreateTenant,
    upsertBranch,
    resetDemoData,
  } = useElKorte();

  const [emailInput, setEmailInput] = useState(isSupabaseConfigured ? "" : "admin@elkorte.app");
  const [passwordInput, setPasswordInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCity, setNewCity] = useState("Caracas");
  const [newWa, setNewWa] = useState("+58");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newPlan, setNewPlan] = useState<TenantPlan>("INDEPENDIENTE");
  const [newError, setNewError] = useState("");
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editWa, setEditWa] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editMapsUrl, setEditMapsUrl] = useState("");
  const [editError, setEditError] = useState("");
  const [confirmDeleteTenantId, setConfirmDeleteTenantId] = useState<string | null>(null);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D0F] text-[#9CA3AF]">
        Cargando Admin Maestro...
      </div>
    );
  }

  const isSuperAdmin = state.session?.role === "SUPER_ADMIN";

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D0F] px-4 text-[#F4F1EA]">
        <div className="w-full max-w-md rounded-2xl border border-[#D4FF00]/40 bg-[#161A1E] p-6 space-y-5">
          <div className="flex flex-col items-center text-center">
            <ElKorteMark sizePx={52} />
            <BarberToolStrip className="mt-3" />
            <h1 className="mt-3 font-display text-2xl font-bold">
              Login Maestro — Super Admin
            </h1>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Control central de barberías, planes, estados y cuotas de El Korte.
            </p>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-[#C9CDD3]">
              {isSupabaseConfigured ? (
                "Correo Super-Admin (Supabase Auth)"
              ) : (
                <>
                  Correo Google autorizado (demo:{" "}
                  <span className="font-mono text-[#D4FF00]">admin@elkorte.app</span>)
                </>
              )}
            </label>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="admin@elkorte.app"
              className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-2.5 text-sm text-[#F4F1EA]"
            />
            {isSupabaseConfigured && (
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Contraseña"
                className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3.5 py-2.5 text-sm text-[#F4F1EA]"
              />
            )}
            {authError && <p className="text-xs text-red-400">{authError}</p>}
          </div>
          <button
            type="button"
            disabled={authLoading}
            onClick={async () => {
              if (isSupabaseConfigured) {
                if (!emailInput.trim() || !passwordInput) {
                  setAuthError("Ingresa correo y contraseña.");
                  return;
                }
                setAuthLoading(true);
                const res = await loginStaffWithSupabase(emailInput, passwordInput);
                setAuthLoading(false);
                if (!res.ok) {
                  setAuthError(res.error || "Credenciales inválidas.");
                } else {
                  setAuthError("");
                }
                return;
              }
              const s = loginStaffByEmail(emailInput);
              if (!s || s.role !== "SUPER_ADMIN") {
                setAuthError("Este correo no tiene permisos de Administrador Maestro.");
              } else {
                setAuthError("");
              }
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4FF00] py-3 text-sm font-bold text-[#0B0D0F] disabled:opacity-50"
          >
            <Shield className="h-4 w-4" />
            {authLoading ? "Verificando..." : "Entrar como Super-Admin"}
          </button>
          {isSupabaseConfigured && (
            <button
              type="button"
              disabled={authLoading}
              onClick={async () => {
                setAuthError("");
                const res = await loginStaffWithGoogle("/admin");
                if (!res.ok && res.error) setAuthError(res.error);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1F242B] bg-[#0B0D0F] py-2.5 text-xs font-bold text-[#F4F1EA] hover:border-[#D4FF00]/60 disabled:opacity-50"
            >
              Continuar con Google
            </button>
          )}
          <div className="text-center">
            <Link href="/" className="text-xs text-[#9CA3AF] hover:text-[#F4F1EA]">
              ← Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const mrr = state.tenants
    .filter((t) => t.status === "ACTIVE")
    .reduce((acc, t) => acc + PLAN_PRICES[t.plan], 0);

  return (
    <div className="min-h-screen bg-[#0B0D0F] px-4 py-6 text-[#F4F1EA]">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F242B] pb-4">
          <div className="flex items-center gap-3">
            <ElKorteMark sizePx={40} />
            <div>
              <h1 className="font-display text-xl font-bold">
                Super-Admin <span className="text-[#D4FF00]">El Korte</span>
              </h1>
              <p className="text-xs text-[#9CA3AF]">
                Sesión maestra: {state.session?.email}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/panel"
              className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs font-semibold text-[#C9CDD3]"
            >
              Ir al Panel Demo
            </Link>
            {!isSupabaseConfigured && (
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-1 rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#9CA3AF] hover:text-[#F4F1EA]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
              </button>
            )}
            <button
              onClick={logoutStaff}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Salir
            </button>
          </div>
        </header>

        {/* KPIs */}
        {syncError && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs font-semibold text-red-300">
            Error de sincronización: {syncError}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4">
            <div className="text-xs text-[#9CA3AF]">Barberías totales</div>
            <div className="mt-1 font-display text-3xl font-bold tabular-nums">
              {state.tenants.length}
            </div>
          </div>
          <div className="rounded-2xl border border-[#D4FF00]/40 bg-[#161A1E] p-4">
            <div className="text-xs text-[#9CA3AF]">MRR Activo</div>
            <div className="mt-1 font-display text-3xl font-bold tabular-nums text-[#D4FF00]">
              ${mrr}
            </div>
          </div>
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4">
            <div className="text-xs text-[#9CA3AF]">En Prueba (TRIAL)</div>
            <div className="mt-1 font-display text-3xl font-bold tabular-nums text-[#25D366]">
              {state.tenants.filter((t) => t.status === "TRIAL").length}
            </div>
          </div>
          <div className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4">
            <div className="text-xs text-[#9CA3AF]">Gracia / Suspendidas</div>
            <div className="mt-1 font-display text-3xl font-bold tabular-nums text-amber-300">
              {state.tenants.filter((t) => t.status === "GRACE_PERIOD" || t.status === "SUSPENDED").length}
            </div>
          </div>
        </div>

        {/* Create new tenant */}
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Tenants (Barberías)</h2>
          <button
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4FF00] px-4 py-2 text-xs font-bold text-[#0B0D0F]"
          >
            <Plus className="h-4 w-4" /> Nueva barbería
          </button>
        </div>

        {showNew && (
          <div className="grid gap-3 rounded-2xl border border-[#D4FF00]/40 bg-[#161A1E] p-4 sm:grid-cols-6">
            <input
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
              }}
              placeholder="Nombre barbería"
              className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
            />
            <input
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="slug-url"
              className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs font-mono"
            />
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="Ciudad"
              className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
            />
            <input
              value={newWa}
              onChange={(e) => setNewWa(e.target.value)}
              placeholder="+58 WhatsApp"
              className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs tabular-nums"
            />
            <input
              type="email"
              value={newOwnerEmail}
              onChange={(e) => setNewOwnerEmail(e.target.value)}
              placeholder="Correo Google dueño (opcional)"
              className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value as TenantPlan)}
                className="flex-1 rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-2 py-2 text-xs"
              >
                <option value="INDEPENDIENTE">$10</option>
                <option value="BARBERIA">$25</option>
                <option value="MULTI_SEDE">$45</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const cleanSlug = newSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
                  if (!newName.trim() || !cleanSlug) {
                    setNewError("Escribe un nombre y un slug válido.");
                    return;
                  }
                  if (state.tenants.some((t) => t.slug === cleanSlug)) {
                    setNewError(`Ya existe una barbería con el slug /b/${cleanSlug}.`);
                    return;
                  }
                  adminCreateTenant({
                    name: newName,
                    slug: cleanSlug,
                    city: newCity,
                    whatsappAdmin: newWa,
                    plan: newPlan,
                    ownerEmail: newOwnerEmail || undefined,
                  });
                  setNewError("");
                  setNewName("");
                  setNewSlug("");
                  setNewOwnerEmail("");
                  setShowNew(false);
                }}
                className="rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-[#0B0D0F]"
              >
                Crear
              </button>
            </div>
            {newError && (
              <div className="sm:col-span-6 text-xs font-semibold text-red-400">
                {newError}
              </div>
            )}
          </div>
        )}

        {/* Edit tenant */}
        {editingTenantId && (
          <div className="rounded-2xl border border-[#D4FF00]/60 bg-[#161A1E] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#D4FF00]">Editar barbería</span>
              <button
                type="button"
                onClick={() => {
                  setEditingTenantId(null);
                  setEditError("");
                }}
                className="text-[#9CA3AF] hover:text-[#F4F1EA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nombre"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
              />
              <input
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                placeholder="slug-url"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs font-mono"
              />
              <input
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                placeholder="Ciudad"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
              />
              <input
                value={editWa}
                onChange={(e) => setEditWa(e.target.value)}
                placeholder="+58 WhatsApp"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Dirección exacta de la sede (ej. Av. Francisco de Miranda, Local 4)"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
              />
              <input
                value={editMapsUrl}
                onChange={(e) => setEditMapsUrl(e.target.value)}
                placeholder="Enlace Google Maps (opcional)"
                className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
              />
            </div>
            {editError && <div className="text-xs font-semibold text-red-400">{editError}</div>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTenantId(null);
                  setEditError("");
                }}
                className="rounded-lg border border-[#1F242B] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanSlug = editSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
                  if (!editName.trim() || !cleanSlug) {
                    setEditError("Escribe un nombre y un slug válido.");
                    return;
                  }
                  if (
                    state.tenants.some(
                      (t) => t.slug === cleanSlug && t.id !== editingTenantId
                    )
                  ) {
                    setEditError(`Ya existe otra barbería con el slug /b/${cleanSlug}.`);
                    return;
                  }
                  adminUpdateTenant(editingTenantId, {
                    name: editName,
                    slug: cleanSlug,
                    city: editCity,
                    whatsappAdmin: editWa,
                  });
                  if (editAddress.trim()) {
                    const primaryBranch = state.branches.find(
                      (br) => br.tenantId === editingTenantId
                    );
                    upsertBranch({
                      id: primaryBranch?.id,
                      tenantId: editingTenantId,
                      name: primaryBranch?.name || `Sede ${editCity.trim() || "Principal"}`,
                      address: editAddress.trim(),
                      mapsUrl: editMapsUrl.trim() || primaryBranch?.mapsUrl || "https://maps.google.com",
                    });
                  }
                  setEditingTenantId(null);
                  setEditError("");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#D4FF00] px-4 py-1.5 text-xs font-bold text-[#0B0D0F]"
              >
                <Check className="h-3.5 w-3.5" /> Guardar cambios
              </button>
            </div>
          </div>
        )}

        {/* Tenants table */}
        <div className="overflow-x-auto rounded-2xl border border-[#1F242B] bg-[#161A1E]">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#1F242B] text-[#9CA3AF]">
              <tr>
                <th className="px-4 py-3">Barbería / Link</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Cuota WA</th>
                <th className="px-4 py-3">Acceso</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F242B]">
              {state.tenants.map((t) => {
                const mainBranch = state.branches.find((br) => br.tenantId === t.id);
                return (
                <tr key={t.id}>
                  <td className="px-4 py-3">
                    <div className="font-display text-sm font-bold text-[#F4F1EA]">
                      {t.name}
                    </div>
                    <Link
                      href={`/b/${t.slug}`}
                      className="font-mono text-[11px] text-[#D4FF00] hover:underline"
                    >
                      /b/{t.slug}
                    </Link>
                    {mainBranch && (
                      <div className="mt-0.5 text-[10px] text-[#9CA3AF] truncate max-w-[220px]">
                        {mainBranch.address}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={t.plan}
                      onChange={(e) =>
                        adminUpdateTenant(t.id, { plan: e.target.value as TenantPlan })
                      }
                      className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2 py-1 text-xs"
                    >
                      <option value="INDEPENDIENTE">Independiente ($10)</option>
                      <option value="BARBERIA">Barbería ($25)</option>
                      <option value="MULTI_SEDE">Multi-Sede ($45)</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={t.status}
                      onChange={(e) =>
                        adminUpdateTenant(t.id, { status: e.target.value as TenantStatus })
                      }
                      className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2 py-1 text-xs font-bold"
                    >
                      {(Object.keys(TENANT_STATUS_LABELS) as TenantStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {TENANT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#C9CDD3]">
                    {t.waQuotaUsed} / {t.waQuotaLimit}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        t.status === "ACTIVE" || t.status === "TRIAL"
                          ? "bg-[#25D366]/15 text-[#25D366]"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {t.status === "ACTIVE" || t.status === "TRIAL"
                        ? "Reservas OK"
                        : "Bloqueado"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteTenantId(null);
                          setEditError("");
                          setEditingTenantId(t.id);
                          setEditName(t.name);
                          setEditSlug(t.slug);
                          setEditCity(t.city);
                          setEditWa(t.whatsappAdmin);
                          setEditAddress(mainBranch?.address || "");
                          setEditMapsUrl(mainBranch?.mapsUrl || "");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1F242B] bg-[#0B0D0F] px-2.5 py-1 text-[11px] font-bold text-[#D4FF00] hover:border-[#D4FF00]/60"
                      >
                        <Pencil className="h-3 w-3" /> Editar
                      </button>
                      {t.id === state.session?.tenantId ? (
                        <span
                          title="No puedes eliminar la barbería principal de tu sesión Super-Admin"
                          className="rounded-lg border border-[#1F242B] px-2 py-1 text-[10px] text-[#6B7280]"
                        >
                          Principal
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDeleteTenantId === t.id) {
                              adminDeleteTenant(t.id);
                              setConfirmDeleteTenantId(null);
                            } else {
                              setConfirmDeleteTenantId(t.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            confirmDeleteTenantId === t.id
                              ? "border-red-500 bg-red-600 text-white"
                              : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF] hover:text-red-400"
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                          {confirmDeleteTenantId === t.id ? "¿Seguro?" : ""}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Link href="/" className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] hover:text-[#F4F1EA]">
          <ArrowLeft className="h-3.5 w-3.5" /> Volver a la Landing
        </Link>
      </div>
    </div>
  );
}
