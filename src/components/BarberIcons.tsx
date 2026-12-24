import React from "react";

interface IconProps {
  className?: string;
}

/** Tijera minimalista de precisión — Marfil + pivote y brillo Lima Neón */
export function BarberScissorsIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="9" cy="23" r="3.6" stroke="#F4F1EA" strokeWidth="1.9" />
      <circle cx="15" cy="25" r="3.1" stroke="#F4F1EA" strokeWidth="1.9" />
      <path d="M11.5 20.5L23.5 5.5" stroke="#F4F1EA" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M14.5 22L26.5 9.5" stroke="#D4FF00" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="17.2" cy="14.5" r="1.8" fill="#D4FF00" />
    </svg>
  );
}

/** Navaja recta clásica — Marfil + filo/pivote Lima Neón */
export function BarberRazorIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 10L17 18L19.5 14.5L7.5 6.5C6.5 5.8 5 6.5 5 8V10Z"
        stroke="#F4F1EA"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 9.5L17 17.2"
        stroke="#D4FF00"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M19 16L8 25C6.8 26 8 27.5 9.5 26.8L22 18.5"
        stroke="#F4F1EA"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M22 17L26.5 19.8" stroke="#F4F1EA" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="20.2" cy="16.6" r="1.8" fill="#D4FF00" />
    </svg>
  );
}

/** Máquina clipper inalámbrica — Marfil + cuchilla/LED Lima Neón */
export function BarberClipperIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M11.5 6H20.5V9L22 12V24C22 26 20.5 27.2 18.5 27.2H13.5C11.5 27.2 10 26 10 24V12L11.5 9V6Z"
        stroke="#F4F1EA"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M12 6V3.5M14.7 6V3.5M17.3 6V3.5M20 6V3.5" stroke="#D4FF00" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M12.5 13H19.5" stroke="#F4F1EA" strokeWidth="1.7" strokeLinecap="round" />
      <rect x="14.7" y="18.5" width="2.6" height="5" rx="1.2" fill="#D4FF00" />
    </svg>
  );
}

/** Poste clásico de barbería minimalista — Marfil + franjas Lima Neón */
export function BarberPoleIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="10.5" y="7" width="11" height="18" rx="1.8" stroke="#F4F1EA" strokeWidth="1.9" />
      <path d="M9.5 7H22.5M9.5 25H22.5" stroke="#F4F1EA" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="16" cy="4.3" r="1.7" stroke="#D4FF00" strokeWidth="1.6" />
      <circle cx="16" cy="27.7" r="1.7" stroke="#D4FF00" strokeWidth="1.6" />
      <path d="M10.8 12L21.2 8.2M10.8 22.8L21.2 19" stroke="#F4F1EA" strokeWidth="1.7" />
      <path d="M10.8 17.5L21.2 13.5" stroke="#D4FF00" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

/** Franja editorial reutilizable de íconos de barbería para cabeceras y cierres */
export function BarberToolStrip({ className = "" }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-3 rounded-full border border-[#D4FF00]/30 bg-[#0B0D0F]/85 px-4 py-1.5 backdrop-blur-sm ${className}`}
    >
      <BarberClipperIcon className="h-5 w-5" />
      <span className="h-3 w-px bg-[#1F242B]" />
      <BarberScissorsIcon className="h-5 w-5" />
      <span className="h-3 w-px bg-[#1F242B]" />
      <BarberRazorIcon className="h-5 w-5" />
      <span className="h-3 w-px bg-[#1F242B]" />
      <BarberPoleIcon className="h-5 w-5" />
    </div>
  );
}
