"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  MessageCircle,
  Scissors,
} from "lucide-react";
import { ElKorteLogo, ElKorteMark } from "@/components/Brand";
import {
  BarberClipperIcon,
  BarberPoleIcon,
  BarberRazorIcon,
  BarberScissorsIcon,
  BarberToolStrip,
} from "@/components/BarberIcons";
import { buildWaLink } from "@/lib/time";

const PAINS = [
  {
    icon: BarberClipperIcon,
    title: "Sin atender el celular mientras cortas",
    text: "Deja de cortar con una mano y responder '¿tienes chance hoy?' con la otra.",
  },
  {
    icon: BarberRazorIcon,
    title: "Blindaje anti-embarques",
    text: "Cero gente que te pide turno y te deja embarcado: cliente nuevo se verifica con código por WhatsApp.",
  },
  {
    icon: BarberScissorsIcon,
    title: "Caja clara en USD y Bs",
    text: "Tu caja clara en dólares y bolívares (BCV, Pago Móvil, Zelle, Binance) sin sacar cuentas en servilletas.",
  },
  {
    icon: BarberPoleIcon,
    title: "Modo Emergencia Venezuela",
    text: "¿Se fue la luz? Un toque en Modo Emergencia pausa tu agenda y avisa a tus clientes.",
  },
];

const PLANS = [
  {
    name: "Independiente",
    price: 10,
    subtitle: "Para el barbero o barbera con silla propia",
    features: [
      "1 silla con agenda blindada",
      "Link directo /b/tu-nombre para Instagram",
      "+ Walk-in en 2 toques y ficha técnica",
      "Caja bimoneda USD / Bs (tasa BCV editable)",
      "Sticker QR imprimible para tu espejo",
    ],
    highlighted: false,
  },
  {
    name: "Barbería",
    price: 25,
    subtitle: "El plan ideal para equipos en crecimiento",
    features: [
      "Hasta 4 sillas con horarios partidos",
      "Aviso de retraso en sala (+15 / +30 min)",
      "Reactivación humana por ciclo (7/15/21/30 días)",
      "Modo Emergencia (luz, retraso o cerrado)",
      "Tarjeta de 'Turnos disponibles hoy' para IG",
    ],
    highlighted: true,
  },
  {
    name: "Multi-Sede",
    price: 45,
    subtitle: "Para marcas con varias sucursales",
    features: [
      "Sillas ilimitadas y hasta 3 sedes",
      "Control de roles (Dueño / Barbero / Admin)",
      "Caja consolidada por sede y barbero",
      "Cuota extendida de avisos y soporte directo",
      "Personalización completa de marca",
    ],
    highlighted: false,
  },
];

const ADMIN_WA = "+584264225228";

export default function LandingPage() {
  const trialWaHref = buildWaLink(
    ADMIN_WA,
    "Hola! Quiero activar mi cuenta de prueba gratis (7 días) de El Korte para mi barbería."
  );

  return (
    <div className="min-h-screen bg-[#0B0D0F] text-[#F4F1EA]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#1F242B] bg-[#0B0D0F]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="shrink-0">
            <ElKorteLogo size="sm" />
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-[#9CA3AF] md:flex">
            <a href="#dolores" className="hover:text-[#F4F1EA] transition-colors">
              Beneficios
            </a>
            <a href="#planes" className="hover:text-[#F4F1EA] transition-colors">
              Planes
            </a>
            <Link
              href="/b/ponte-chiki-barberia"
              className="hover:text-[#D4FF00] transition-colors"
            >
              Ver Demo
            </Link>
            <Link
              href="/panel"
              className="hover:text-[#F4F1EA] transition-colors"
            >
              Panel Barbero
            </Link>
            <Link
              href="/admin"
              className="hover:text-[#F4F1EA] transition-colors"
            >
              Admin
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/panel"
              className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4FF00]/50 transition-colors"
            >
              Entrar
            </Link>
            <a
              href={trialWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-110 transition"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Prueba 7 días</span>
              <span className="sm:hidden">Activar</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hero con fotografía editorial centrada para que se luzca junto al logo */}
      <section className="relative overflow-hidden border-b border-[#1F242B]">
        <img
          src="/images/hero-tools.jpg"
          alt="Herramientas de barbería El Korte"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[42%_50%] opacity-70 brightness-115 contrast-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0D0F]/90 via-[#0B0D0F]/45 to-[#0B0D0F]/25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D0F] via-transparent to-[#0B0D0F]/30" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-12 md:items-center md:py-24">
          <div className="md:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4FF00]/30 bg-[#161A1E] px-3.5 py-1.5 text-xs font-semibold text-[#D4FF00]">
              <Scissors className="h-3.5 w-3.5" />
              PWA para barberos y barberas en Venezuela
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F4F1EA] sm:text-5xl lg:text-6xl">
              Más que un corte, es tu terapia.{" "}
              <span className="text-[#D4FF00]">
                Tu silla, tu tiempo, sin interrupciones.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#C9CDD3] sm:text-lg">
              Para barberos y barberas que saben que en 40 minutos se cambia un
              ánimo y se construye lealtad. Nosotros gestionamos las citas; tú
              encárgate de la conexión.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <a
                href={trialWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 py-3.5 text-sm font-bold text-[#0B0D0F] shadow-lg shadow-[#25D366]/15 hover:brightness-110 transition"
              >
                <MessageCircle className="h-4 w-4" />
                Activar prueba gratis (7 días)
              </a>
              <Link
                href="/b/ponte-chiki-barberia"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4FF00] px-6 py-3.5 text-sm font-bold text-[#0B0D0F] hover:brightness-105 transition"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Probar demo de reserva
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D4FF00]" />
                Sin descargar apps
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#25D366]" />
                WhatsApp + Pago Móvil
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F4F1EA]" />
                Agenda offline en cortes de luz
              </span>
            </div>
          </div>

          {/* Visual Brand Card con logotipo proporcionado */}
          <div className="md:col-span-5">
            <div className="relative rounded-2xl border border-[#D4FF00]/30 bg-[#161A1E]/90 p-5 shadow-2xl backdrop-blur-md space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-6 text-center">
                <div
                  style={{ width: 132, height: 132 }}
                  className="overflow-hidden rounded-2xl border border-[#D4FF00]/45 bg-[#0B0D0F] shadow-lg shadow-[#D4FF00]/10"
                >
                  <img
                    src="/images/el-korte-logo.jpg"
                    alt="Logotipo El Korte"
                    width={132}
                    height={132}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="font-display text-lg font-bold tracking-tight text-[#F4F1EA]">
                    EL <span className="text-[#D4FF00]">KORTE</span>
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    Agenda blindada · Caja USD/Bs · WhatsApp
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] p-2.5">
                  <div className="font-display text-lg font-bold tabular-nums text-[#D4FF00]">
                    40m
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">Tu terapia</div>
                </div>
                <div className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] p-2.5">
                  <div className="font-display text-lg font-bold tabular-nums text-[#F4F1EA]">
                    $10
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">Desde / mes</div>
                </div>
                <div className="rounded-lg border border-[#1F242B] bg-[#0B0D0F] p-2.5">
                  <div className="font-display text-lg font-bold tabular-nums text-[#25D366]">
                    1-Toque
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">WhatsApp</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dolores */}
      <section id="dolores" className="border-t border-[#1F242B] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4FF00]">
              Hecho para la calle real
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Menos chat desordenado. Más sillas llenas.
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PAINS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 hover:border-[#D4FF00]/40 transition-colors"
                >
                  <div className="mb-4 inline-flex h-13 w-13 items-center justify-center rounded-xl border border-[#D4FF00]/40 bg-[#0B0D0F] shadow-md shadow-[#D4FF00]/10">
                    <Icon className="h-8 w-8" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Planes */}
      <section id="planes" className="border-t border-[#1F242B] bg-[#0B0D0F] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4FF00]">
                Planes transparentes
              </div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Sin letras pequeñas ni comisiones por corte
              </h2>
            </div>
            <p className="text-sm text-[#9CA3AF]">
              Paga mensual en USD o al cambio BCV por Pago Móvil / Zelle / Binance.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col rounded-2xl border p-6 ${
                  plan.highlighted
                    ? "border-[#D4FF00] bg-[#161A1E] shadow-xl shadow-[#D4FF00]/5"
                    : "border-[#1F242B] bg-[#161A1E]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="rounded-full bg-[#D4FF00] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0D0F]">
                      Más elegido
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#9CA3AF]">{plan.subtitle}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold tabular-nums text-[#F4F1EA]">
                    ${plan.price}
                  </span>
                  <span className="text-sm text-[#9CA3AF]">/ mes</span>
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm text-[#C9CDD3]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D4FF00]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href={buildWaLink(
                    ADMIN_WA,
                    `Hola! Quiero activar el plan ${plan.name} ($${plan.price}/mes) de El Korte con 7 días gratis.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-7 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                    plan.highlighted
                      ? "bg-[#D4FF00] text-[#0B0D0F] hover:brightness-105"
                      : "border border-[#1F242B] bg-[#0B0D0F] text-[#F4F1EA] hover:border-[#D4FF00]/60"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  Empezar gratis 7 días
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Cierre comercial */}
      <section className="border-t border-[#1F242B] py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#D4FF00]/30 bg-[#161A1E] p-8 text-center sm:p-12 space-y-5">
            <div className="flex flex-col items-center gap-3">
              <ElKorteMark sizePx={56} />
              <BarberToolStrip />
            </div>
            <blockquote className="font-display text-2xl font-bold leading-snug text-[#F4F1EA] sm:text-3xl">
              “El cliente no solo paga por el degradado; paga por sus 40 minutos
              de paz contigo. Con El Korte, ese tiempo se respeta, se agenda solo
              y se cobra claro en dólares y bolívares.”
            </blockquote>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/b/ponte-chiki-barberia"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4FF00] px-6 py-3.5 text-sm font-bold text-[#0B0D0F] hover:brightness-105 transition"
              >
                Ver demo Ponte Chiki Barbería
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/panel"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-6 py-3.5 text-sm font-semibold text-[#F4F1EA] hover:border-[#D4FF00]/50 transition"
              >
                Explorar Panel Barbero
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F242B] bg-[#0B0D0F] px-6 py-3.5 text-sm font-semibold text-[#9CA3AF] hover:text-[#F4F1EA] transition"
              >
                Acceso Admin Maestro
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#1F242B] py-8 text-center text-xs text-[#9CA3AF]">
        <div className="mx-auto max-w-6xl px-4">
          El Korte © {new Date().getFullYear()} — Hecho para el oficio de la barbería en Venezuela.
        </div>
      </footer>
    </div>
  );
}
