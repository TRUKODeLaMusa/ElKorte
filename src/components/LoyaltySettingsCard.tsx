"use client";

import { Gift, Share2 } from "lucide-react";
import { useElKorte } from "@/lib/store";
import { DEFAULT_LOYALTY_CONFIG, LoyaltyConfig, LoyaltyRewardType, Tenant } from "@/lib/types";

export function LoyaltySettingsCard({ tenant }: { tenant: Tenant }) {
  const { updateTenantSettings } = useElKorte();
  const cfg: LoyaltyConfig = { ...DEFAULT_LOYALTY_CONFIG, ...(tenant.loyalty || {}) };

  const patchCfg = (patch: Partial<LoyaltyConfig>) => {
    updateTenantSettings(tenant.id, {
      loyalty: { ...cfg, ...patch },
    });
  };

  return (
    <section className="no-print rounded-2xl border border-[#D4FF00]/30 bg-[#161A1E] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Gift className="h-4 w-4 text-[#D4FF00]" />
            Fidelidad y Códigos de Referido
          </h2>
          <p className="text-[11px] text-[#9CA3AF]">
            Premia la constancia con tarjeta de sellos digital y el boca a boca por WhatsApp (costo $0).
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Tarjeta de sellos */}
        <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold text-[#F4F1EA]">
              Tarjeta de sellos
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C9CDD3]">
              <input
                type="checkbox"
                checked={cfg.enabled}
                onChange={(e) => patchCfg({ enabled: e.target.checked })}
                className="accent-[#D4FF00]"
              />
              {cfg.enabled ? "Activa" : "Pausada"}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-[#9CA3AF]">
              Sellos para premio
              <input
                type="number"
                min={2}
                max={20}
                value={cfg.stampsRequired}
                onChange={(e) =>
                  patchCfg({
                    stampsRequired: Math.max(2, Math.min(20, Number(e.target.value) || 6)),
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-bold tabular-nums text-[#D4FF00]"
              />
            </label>
            <label className="text-[11px] text-[#9CA3AF]">
              Tipo de premio
              <select
                value={cfg.rewardType}
                onChange={(e) =>
                  patchCfg({ rewardType: e.target.value as LoyaltyRewardType })
                }
                className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-2.5 py-2 text-xs text-[#F4F1EA]"
              >
                <option value="PERCENT">% de descuento</option>
                <option value="FIXED_USD">Monto fijo (USD)</option>
                <option value="FREE_SERVICE">Servicio gratis</option>
              </select>
            </label>
          </div>

          {cfg.rewardType !== "FREE_SERVICE" && (
            <label className="block text-[11px] text-[#9CA3AF]">
              {cfg.rewardType === "PERCENT"
                ? "Porcentaje de descuento (%)"
                : "Descuento en USD (ref. BCV)"}
              <input
                type="number"
                min={1}
                step={cfg.rewardType === "PERCENT" ? 5 : 0.5}
                max={cfg.rewardType === "PERCENT" ? 100 : 100}
                value={cfg.rewardValue}
                onChange={(e) =>
                  patchCfg({ rewardValue: Math.max(1, Number(e.target.value) || 1) })
                }
                className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-bold tabular-nums text-[#F4F1EA]"
              />
            </label>
          )}

          <p className="text-[11px] text-[#9CA3AF]">
            Ejemplo: al completar{" "}
            <strong className="text-[#D4FF00]">{cfg.stampsRequired} citas</strong>, el cliente gana{" "}
            <strong className="text-[#F4F1EA]">
              {cfg.rewardType === "FREE_SERVICE"
                ? "1 servicio gratis"
                : cfg.rewardType === "PERCENT"
                  ? `${cfg.rewardValue}% de descuento`
                  : `$${cfg.rewardValue.toFixed(2)} de descuento`}
            </strong>
            .
          </p>
        </div>

        {/* Códigos de referido */}
        <div className="rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#F4F1EA]">
              <Share2 className="h-3.5 w-3.5 text-[#25D366]" />
              Códigos de referido
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C9CDD3]">
              <input
                type="checkbox"
                checked={cfg.referralEnabled}
                onChange={(e) => patchCfg({ referralEnabled: e.target.checked })}
                className="accent-[#25D366]"
              />
              {cfg.referralEnabled ? "Activos" : "Pausados"}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-[#9CA3AF]">
              Premio al que invita ($)
              <input
                type="number"
                min={0}
                step={0.5}
                value={cfg.referralRewardUsd}
                onChange={(e) =>
                  patchCfg({
                    referralRewardUsd: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-bold tabular-nums text-[#25D366]"
              />
            </label>
            <label className="text-[11px] text-[#9CA3AF]">
              Bienvenida amigo ($)
              <input
                type="number"
                min={0}
                step={0.5}
                value={cfg.referredWelcomeUsd}
                onChange={(e) =>
                  patchCfg({
                    referredWelcomeUsd: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-sm font-bold tabular-nums text-[#F4F1EA]"
              />
            </label>
          </div>

          <p className="text-[11px] text-[#9CA3AF]">
            Antifraude: el crédito de{" "}
            <strong className="text-[#25D366]">${cfg.referralRewardUsd.toFixed(2)}</strong> se suma{" "}
            <strong className="text-[#F4F1EA]">solo cuando el cliente nuevo completa y paga</strong> su primera cita (y bloquea autorreferidos con el mismo número).
          </p>
        </div>
      </div>
    </section>
  );
}
