"use client";

import { useEffect } from "react";

export function SwRegistrar() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);
  return null;
}

export function ElKorteLogo({
  size = "md",
  showSeal = false,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  showSeal?: boolean;
  className?: string;
}) {
  const px = size === "sm" ? 36 : size === "lg" ? 48 : 40;
  const sealPx = size === "sm" ? 28 : size === "lg" ? 38 : 32;
  const textSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-2xl"
        : "text-lg";

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div
        style={{ width: px, height: px, minWidth: px, minHeight: px }}
        className="shrink-0 overflow-hidden rounded-lg border border-[#D4FF00]/45 bg-[#0B0D0F] shadow-sm shadow-[#D4FF00]/10"
      >
        <img
          src="/images/el-korte-logo.jpg"
          alt="El Korte"
          width={px}
          height={px}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
      {showSeal && <ElKorteMark sizePx={sealPx} />}
      <div className="leading-tight whitespace-nowrap">
        <div
          className={`font-display ${textSize} font-bold tracking-tight text-[#F4F1EA]`}
        >
          EL <span className="text-[#D4FF00]">KORTE</span>
        </div>
        <div className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#9CA3AF]">
          Studio &amp; Agenda
        </div>
      </div>
    </div>
  );
}

/** Sello / Ícono industrial hexagonal con la "K", navaja y tijeras (proporcional y blindado) */
export function ElKorteMark({
  className = "",
  sizePx = 40,
}: {
  className?: string;
  sizePx?: number;
}) {
  return (
    <div
      style={{ width: sizePx, height: sizePx, minWidth: sizePx, minHeight: sizePx }}
      className={`${className} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D4FF00]/50 bg-[#0B0D0F] shadow-md shadow-[#D4FF00]/10`}
    >
      <img
        src="/images/seal-k.jpg"
        alt="Sello El Korte"
        width={sizePx}
        height={sizePx}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    </div>
  );
}
