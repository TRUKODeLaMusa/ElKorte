import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ElKorteProvider } from "@/lib/store";
import { SwRegistrar } from "@/components/Brand";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "El Korte — Más que un corte, es tu terapia",
  description:
    "Sistema de agenda, citas y recurrencia para barberos, barberas y barberías en Venezuela. Tu silla, tu tiempo, sin interrupciones.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "El Korte",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0D0F",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} dark`}
    >
      <body className="min-h-screen bg-[#0B0D0F] text-[#F4F1EA] antialiased">
        <ElKorteProvider>
          <SwRegistrar />
          {children}
        </ElKorteProvider>
      </body>
    </html>
  );
}
