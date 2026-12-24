"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  LogOut,
  Mail,
  Settings,
  Shield,
  Users,
  Wallet,
  WifiOff,
} from "lucide-react";
import { useElKorte } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { ElKorteLogo, ElKorteMark } from "./Brand";

const NAV_ITEMS = [
  { href: "/panel/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/panel/clientes", label: "Clientes", icon: Users },
  { href: "/panel/caja", label: "Caja", icon: Wallet },
  { href: "/panel/ajustes", label: "Ajustes", icon: Settings },
];

export function PanelShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    state,
    hydrated,
    isOffline,
    syncError,
    loginStaffByEmail,
    loginStaffWithSupabase,
    loginStaffWithGoogle,
    logoutStaff,
    switchAdminTenant,
  } = useElKorte();
  const [sbEmail, setSbEmail] = useState("");
  const [sbPassword, setSbPassword] = useState("");
  const [sbLoading, setSbLoading] = useState(false);
  const [sbError, setSbError] = useState("");

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbEmail.trim() || !sbPassword) {
      setSbError("Ingresa tu correo y contraseña.");
      return;
    }
    setSbLoading(true);
    setSbError("");
    const res = await loginStaffWithSupabase(sbEmail, sbPassword);
    setSbLoading(false);
    if (!res.ok) {
      setSbError(res.error || "No se pudo iniciar sesión.");
    }
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D0F] text-[#9CA3AF]">
        Cargando panel...
      </div>
    );
  }

  if (!state.session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D0F] px-4 py-10 text-[#F4F1EA]">
        <div className="w-full max-w-md rounded-2xl border border-[#1F242B] bg-[#161A1E] p-6 space-y-5 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <ElKorteMark sizePx={48} />
            <h1 className="mt-3 font-display text-2xl font-bold">
              Panel El Korte
            </h1>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              {isSupabaseConfigured
                ? "Inicia sesión con tu cuenta de staff autorizada."
                : "Selector rápido en modo demo local."}
            </p>
          </div>

          {isSupabaseConfigured ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={sbLoading}
                onClick={async () => {
                  setSbError("");
                  const res = await loginStaffWithGoogle(pathname || "/panel/agenda");
                  if (!res.ok && res.error) setSbError(res.error);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1F242B] bg-[#0B0D0F] py-2.5 text-xs font-bold text-[#F4F1EA] hover:border-[#D4FF00]/60 disabled:opacity-50"
              >
                Continuar con Google
              </button>
              {syncError && (
                <p className="text-[11px] font-semibold text-red-400">{syncError}</p>
              )}
              <div className="text-center text-[10px] uppercase tracking-wider text-[#6B7280]">
                o con correo y contraseña
              </div>
              <form
                onSubmit={handleSupabaseLogin}
                className="space-y-2.5 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-4"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4FF00]">
                  <Mail className="h-3.5 w-3.5" />
                  Iniciar sesión con Supabase
                </div>
                <input
                  type="email"
                  value={sbEmail}
                  onChange={(e) => setSbEmail(e.target.value)}
                  placeholder="correo@barberia.ve"
                  className="w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
                />
                <input
                  type="password"
                  value={sbPassword}
                  onChange={(e) => setSbPassword(e.target.value)}
                  placeholder="Contraseña"
                  className="w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4FF00] focus:outline-none"
                />
                {sbError && (
                  <p className="text-[11px] font-semibold text-red-400">{sbError}</p>
                )}
                <button
                  type="submit"
                  disabled={sbLoading}
                  className="w-full rounded-lg bg-[#D4FF00] py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105 disabled:opacity-50"
                >
                  {sbLoading ? "Verificando..." : "Entrar con correo"}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => loginStaffByEmail("carlos@elchamo.ve")}
                className="flex w-full items-center justify-between rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-4 py-3 text-left text-sm hover:border-[#D4FF00] transition"
              >
                <div>
                  <div className="font-bold text-[#F4F1EA]">Carlos &quot;El Chamo&quot;</div>
                  <div className="text-[11px] text-[#9CA3AF]">Dueño · Barbería El Chamo</div>
                </div>
                <span className="rounded-full bg-[#D4FF00] px-2.5 py-0.5 text-[10px] font-bold text-[#0B0D0F]">
                  OWNER
                </span>
              </button>

              <button
                type="button"
                onClick={() => loginStaffByEmail("valeria@elchamo.ve")}
                className="flex w-full items-center justify-between rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-4 py-3 text-left text-sm hover:border-[#D4FF00] transition"
              >
                <div>
                  <div className="font-bold text-[#F4F1EA]">Valeria Rivas</div>
                  <div className="text-[11px] text-[#9CA3AF]">Barbera · Barbería El Chamo</div>
                </div>
                <span className="rounded-full border border-[#1F242B] px-2.5 py-0.5 text-[10px] font-bold text-[#C9CDD3]">
                  BARBER
                </span>
              </button>

              <button
                type="button"
                onClick={() => loginStaffByEmail("admin@elkorte.app")}
                className="flex w-full items-center justify-between rounded-xl border border-[#D4FF00]/40 bg-[#D4FF00]/10 px-4 py-3 text-left text-sm hover:border-[#D4FF00] transition"
              >
                <div>
                  <div className="font-bold text-[#D4FF00]">Administrador Maestro</div>
                  <div className="text-[11px] text-[#C9CDD3]">admin@elkorte.app · Control total</div>
                </div>
                <Shield className="h-4 w-4 text-[#D4FF00]" />
              </button>
            </div>
          )}

          <div className="text-center">
            <Link href="/" className="text-xs text-[#9CA3AF] hover:text-[#F4F1EA]">
              ← Volver a la landing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tenant = state.tenants.find((t) => t.id === state.session?.tenantId);

  return (
    <div className="min-h-screen bg-[#0B0D0F] pb-20 text-[#F4F1EA] md:pb-0">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#1F242B] bg-[#0B0D0F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-4">
            <Link href="/">
              <ElKorteLogo size="sm" />
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[#D4FF00] text-[#0B0D0F]"
                        : "text-[#9CA3AF] hover:bg-[#161A1E] hover:text-[#F4F1EA]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              {state.session.role === "SUPER_ADMIN" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4FF00]/40 px-3 py-2 text-xs font-bold text-[#D4FF00] hover:bg-[#D4FF00]/10"
                >
                  <Shield className="h-4 w-4" />
                  Admin Maestro
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {state.session.role === "SUPER_ADMIN" && state.tenants.length > 1 && (
              <select
                value={state.session.tenantId}
                onChange={(e) => switchAdminTenant(e.target.value)}
                title="Cambiar barbería activa"
                className="max-w-[150px] truncate rounded-lg border border-[#D4FF00]/40 bg-[#161A1E] px-2.5 py-1.5 text-[11px] font-bold text-[#D4FF00] focus:outline-none"
              >
                {state.tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
            <Link
              href={`/b/${tenant?.slug || "ponte-chiki-barberia"}`}
              className="hidden rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-1.5 text-[11px] font-semibold text-[#C9CDD3] hover:border-[#D4FF00]/50 sm:inline-flex"
            >
              Ver link público
            </Link>
            <button
              onClick={logoutStaff}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F242B] bg-[#161A1E] p-2 text-[#9CA3AF] hover:text-[#F4F1EA]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {syncError && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs font-semibold text-red-300">
            Error de sincronización: {syncError}
          </div>
        )}
        {children}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#1F242B] bg-[#0B0D0F]/95 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold ${
                  active ? "text-[#D4FF00]" : "text-[#9CA3AF]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
