"use client";

import { useState } from "react";
import { Camera, Check, Clock, Copy, Gift, MessageCircle, Share2, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { PanelShell } from "@/components/PanelShell";
import { ElKorteMark } from "@/components/Brand";
import { BarberRazorIcon, BarberScissorsIcon } from "@/components/BarberIcons";
import { useElKorte } from "@/lib/store";
import { buildWaLink, daysSince, formatUsd, getPublicBookingUrl } from "@/lib/time";
import { COMMON_CUT_TAGS, DEFAULT_LOYALTY_CONFIG } from "@/lib/types";

export default function PanelClientesPage() {
  const { state, addOrUpdateClient, deleteClient, snoozeClientReminder, toggleClientTrusted } = useElKorte();
  const tenant = state.tenants.find((t) => t.id === state.session?.tenantId);
  const clients = state.clients.filter((c) => c.tenantId === tenant?.id);

  const isIndividualBarber = state.session?.role === "BARBER";

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+58");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [cycleDays, setCycleDays] = useState<7 | 15 | 21 | 30>(21);
  const [photoWebp, setPhotoWebp] = useState<string | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  if (!tenant) return <PanelShell>Sin barbería.</PanelShell>;

  const loyaltyCfg = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant.loyalty || {}) };

  const handleCopyRefLink = (clientId: string, code: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/b/${tenant.slug}?ref=${encodeURIComponent(code)}`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedCodeId(clientId);
    setTimeout(() => setCopiedCodeId(null), 1800);
  };

  const nowMs = Date.now();
  const dueToday = clients.filter((c) => {
    const snoozed =
      c.reminderSnoozedUntil && new Date(c.reminderSnoozedUntil).getTime() > nowMs;
    return !snoozed && daysSince(c.lastCutAt) >= c.cycleDays;
  });

  const handleToggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  /** Compress reference photo directly in browser to lightweight WebP */
  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const max = 480;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoWebp(canvas.toDataURL("image/webp", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    setFormError("");
    if (name.trim().length < 2) {
      setFormError("Escribe el nombre completo del cliente.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setFormError("Ingresa un WhatsApp válido (+58 4XX...).");
      return;
    }
    const existing = editingId ? clients.find((c) => c.id === editingId) : undefined;
    addOrUpdateClient({
      id: editingId || undefined,
      tenantId: tenant.id,
      name: name.trim(),
      phoneWa: phone,
      isVerified: existing ? existing.isVerified : true,
      isTrusted: existing ? Boolean(existing.isTrusted) : false,
      cutTags: tags,
      cutNotes: notes,
      refPhotoWebpUrl: photoWebp,
      cycleDays,
      lastCutAt: existing?.lastCutAt || null,
      noShowCount: existing?.noShowCount || 0,
      ...(existing
        ? {
            reminderSnoozedUntil: existing.reminderSnoozedUntil,
            referralCode: existing.referralCode,
            referredByClientId: existing.referredByClientId,
            referralRewardGranted: existing.referralRewardGranted,
            loyaltyStamps: existing.loyaltyStamps,
            loyaltyRewardsClaimed: existing.loyaltyRewardsClaimed,
            referralCreditUsd: existing.referralCreditUsd,
            referralsCount: existing.referralsCount,
          }
        : {}),
    });
    setShowForm(false);
    setEditingId(null);
    setName("");
    setPhone("+58");
    setNotes("");
    setTags([]);
    setPhotoWebp(undefined);
  };

  return (
    <PanelShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ElKorteMark sizePx={40} />
            <div>
              <h1 className="flex items-center gap-2 font-display text-xl font-bold sm:text-2xl">
                Clientes y Fichas
                <BarberScissorsIcon className="h-5 w-5" />
              </h1>
              <p className="text-xs text-[#9CA3AF]">
                Reactivación humana por ciclo (7 / 15 / 21 / 30 días) a costo $0 vía wa.me.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setEditingId(null);
              setName("");
              setPhone("+58");
              setTags([]);
              setNotes("");
              setPhotoWebp(undefined);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4FF00] px-4 py-2.5 text-xs font-bold text-[#0B0D0F]"
          >
            <UserPlus className="h-4 w-4" /> Nuevo cliente
          </button>
        </div>

        {/* Hoy les toca corte */}
        <section className="rounded-2xl border border-[#D4FF00]/40 bg-[#161A1E] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#D4FF00]">
            <BarberRazorIcon className="h-6 w-6" />
            <h2 className="font-display text-lg font-bold">
              Hoy les toca corte ({dueToday.length})
            </h2>
          </div>
          {dueToday.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">
              Todos tus clientes están al día con su ciclo.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {dueToday.map((c) => {
                const days = daysSince(c.lastCutAt);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3"
                  >
                    <div>
                      <div className="font-display text-sm font-bold">{c.name}</div>
                      <div className="text-[11px] text-[#9CA3AF]">
                        Hace <strong className="tabular-nums text-[#D4FF00]">{days} días</strong> · ciclo {c.cycleDays}d
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => snoozeClientReminder(c.id, 7)}
                        title="Posponer 7 días (sin borrar ficha)"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-2 text-[11px] font-semibold text-[#9CA3AF] hover:border-[#D4FF00]/50 hover:text-[#F4F1EA]"
                      >
                        <Clock className="h-3.5 w-3.5" /> +7d
                      </button>
                      <a
                        href={buildWaLink(
                          c.phoneWa,
                          `Hola ${c.name}! Ya pasaron ${days} días desde tu último corte en ${tenant.name}. ¿Te aparto tus 40 minutos esta semana? Agenda directo aquí: ${getPublicBookingUrl(tenant.slug)}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-[#0B0D0F]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Invitar
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Client Cards */}
        <section className="grid gap-3 md:grid-cols-2">
          {clients.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {c.refPhotoWebpUrl ? (
                    <img
                      src={c.refPhotoWebpUrl}
                      alt={c.name}
                      className="h-12 w-12 rounded-xl object-cover border border-[#1F242B]"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#1F242B] bg-[#0B0D0F] font-display text-lg font-bold text-[#D4FF00]">
                      {c.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="font-display text-base font-bold">{c.name}</div>
                    <div className="text-[11px] tabular-nums text-[#9CA3AF]">{c.phoneWa}</div>
                  </div>
                </div>
                <button
                  onClick={() => toggleClientTrusted(c.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                    c.isTrusted
                      ? "border-[#25D366]/50 bg-[#25D366]/15 text-[#25D366]"
                      : "border-[#1F242B] bg-[#0B0D0F] text-[#9CA3AF]"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {c.isTrusted ? "Confianza (sin OTP)" : "Marcar confianza"}
                </button>
              </div>

              {c.cutTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {c.cutTags.map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-[#1F242B] bg-[#0B0D0F] px-2 py-0.5 text-[11px] text-[#C9CDD3]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {c.cutNotes && (
                <p className="text-xs text-[#9CA3AF]">{c.cutNotes}</p>
              )}

              {/* Tarjeta de sellos & Código de referido */}
              <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3 space-y-2.5">
                {loyaltyCfg.enabled && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#C9CDD3]">
                        <Gift className="h-3.5 w-3.5 text-[#D4FF00]" />
                        Sellos: <strong className="tabular-nums text-[#F4F1EA]">{c.loyaltyStamps ?? 0}/{loyaltyCfg.stampsRequired}</strong>
                      </span>
                      {(c.loyaltyStamps ?? 0) >= loyaltyCfg.stampsRequired ? (
                        <span className="rounded-full bg-[#D4FF00] px-2 py-0.5 text-[10px] font-bold text-[#0B0D0F]">
                          Premio disponible
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#9CA3AF]">
                          Canjeados: {c.loyaltyRewardsClaimed ?? 0}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {Array.from({ length: loyaltyCfg.stampsRequired }, (_, idx) => {
                        const filled = idx < (c.loyaltyStamps ?? 0);
                        return (
                          <span
                            key={idx}
                            className={`h-2.5 flex-1 min-w-[10px] rounded-full transition ${
                              filled ? "bg-[#D4FF00]" : "bg-[#1F242B]"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {loyaltyCfg.referralEnabled && c.referralCode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F242B] pt-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#1F242B] bg-[#161A1E] px-2 py-0.5 font-mono font-bold text-[#D4FF00]">
                        <Share2 className="h-3 w-3" />
                        {c.referralCode}
                      </span>
                      {(c.referralCreditUsd ?? 0) > 0 && (
                        <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#25D366]">
                          Crédito {formatUsd(c.referralCreditUsd ?? 0)}
                        </span>
                      )}
                      <span className="text-[10px] text-[#9CA3AF]">
                        ({c.referralsCount ?? 0} ref.)
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyRefLink(c.id, c.referralCode!)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#1F242B] bg-[#161A1E] px-2 py-1 text-[10px] font-semibold text-[#C9CDD3] hover:text-[#F4F1EA]"
                      >
                        {copiedCodeId === c.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#25D366]" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Link
                          </>
                        )}
                      </button>
                      <a
                        href={buildWaLink(
                          c.phoneWa,
                          `Hola ${c.name}! Aquí tienes tu código de referido en ${tenant.name}: *${c.referralCode}*. Compártelo con tus panas y cada vez que un cliente nuevo se corte con tu código ganas $${loyaltyCfg.referralRewardUsd.toFixed(2)} de descuento! Link directo: ${getPublicBookingUrl(tenant.slug, c.referralCode)}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-[#25D366] px-2 py-1 text-[10px] font-bold text-[#0B0D0F]"
                      >
                        <MessageCircle className="h-3 w-3" /> Enviar
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[#1F242B] pt-2.5 text-[11px] text-[#9CA3AF]">
                <span>Ciclo {c.cycleDays}d · No-shows: {c.noShowCount}</span>
                <button
                  onClick={() => {
                    setEditingId(c.id);
                    setName(c.name);
                    setPhone(c.phoneWa);
                    setTags(c.cutTags);
                    setNotes(c.cutNotes);
                    setCycleDays(c.cycleDays);
                    setPhotoWebp(c.refPhotoWebpUrl);
                    setShowForm(true);
                  }}
                  className="font-bold text-[#D4FF00] hover:underline"
                >
                  Editar ficha
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Form */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
              <h2 className="font-display text-lg font-bold">
                {editingId ? "Editar ficha técnica" : "Nuevo cliente"}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre completo"
                  className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+58 412..."
                  className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[#C9CDD3]">
                  Tags de corte (1 toque)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_CUT_TAGS.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => handleToggleTag(t)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        tags.includes(t)
                          ? "border-[#D4FF00] bg-[#D4FF00] text-[#0B0D0F]"
                          : "border-[#1F242B] bg-[#0B0D0F] text-[#C9CDD3]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Notas (ej. remolino atrás, usa cera mate...)"
                className="w-full rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
              />
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs text-[#C9CDD3]">
                  <Camera className="h-4 w-4 text-[#D4FF00]" />
                  Foto referencia (WebP)
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
                  />
                </label>
                <select
                  value={cycleDays}
                  onChange={(e) => setCycleDays(Number(e.target.value) as 7 | 15 | 21 | 30)}
                  className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-3 py-2 text-xs"
                >
                  <option value={7}>Ciclo 7 días (semanal)</option>
                  <option value={15}>Ciclo 15 días</option>
                  <option value={21}>Ciclo 21 días</option>
                  <option value={30}>Ciclo 30 días</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {editingId && !isIndividualBarber ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteId === editingId) {
                        deleteClient(editingId);
                        setConfirmDeleteId(null);
                        setEditingId(null);
                        setShowForm(false);
                      } else {
                        setConfirmDeleteId(editingId);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      confirmDeleteId === editingId
                        ? "border-red-500 bg-red-600 text-white"
                        : "border-red-500/40 bg-red-950/30 text-red-400 hover:bg-red-500/20"
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {confirmDeleteId === editingId ? "¿Seguro? Borrar" : "Eliminar ficha"}
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      setFormError("");
                      setShowForm(false);
                    }}
                    className="rounded-xl border border-[#1F242B] px-4 py-2.5 text-xs font-semibold text-[#C9CDD3]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="rounded-xl bg-[#D4FF00] px-5 py-2.5 text-xs font-bold text-[#0B0D0F]"
                  >
                    Guardar ficha
                  </button>
                </div>
              </div>
              {formError && (
                <div className="text-xs font-semibold text-red-400">{formError}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </PanelShell>
  );
}
