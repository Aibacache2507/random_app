import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SnowfallBackground } from "@/components/SnowfallBackground";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#7f1d1d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Amigo Secreto Chile 🎁 | Sorteo Gratis por WhatsApp",
    template: "%s | Amigo Secreto 🎁",
  },
  description:
    "Organiza tu Amigo Secreto en segundos sin registrarte. Presupuesto en pesos chilenos ($ CLP), listas de deseos y envío directo por WhatsApp.",
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: siteUrl,
    siteName: "Amigo Secreto Chile 🎁",
    title: "🎁 ¡Organiza o descubre tu Amigo Secreto!",
    description:
      "Sorteo navideño gratis y sin cuentas. Abre tu link secreto para descubrir a quién le regalas y armar tu lista de deseos.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Amigo Secreto Chile 🎁 | Sorteo por WhatsApp",
    description:
      "Crea tu grupo de Amigo Secreto sin registrarte y envía los links secretos por WhatsApp.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-CL">
      <body className="font-sans antialiased selection:bg-amber-400 selection:text-red-950">
        <SnowfallBackground />
        <div className="relative z-10 flex min-h-dvh flex-col">
          <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-10">
            {children}
          </main>
          <footer className="relative z-10 border-t border-white/10 bg-black/20 py-4 text-center text-xs text-amber-100/70">
            <p>
              🎄 <strong>Amigo Secreto Chile</strong> • 100% gratis, sin cuentas
              ni anuncios
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
