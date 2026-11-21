import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import "./globals.css";
import { SnowfallBackground } from "@/components/SnowfallBackground";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

const SUPPORT_WHATSAPP_URL =
  "https://wa.me/56932781669?text=" +
  encodeURIComponent(
    "🎄 ¡Hola! Tengo una consulta o duda sobre la app de Amigo Secreto."
  );

export const viewport: Viewport = {
  themeColor: "#7f1d1d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Amigo Secreto 🎁 | Sorteo Gratis por WhatsApp",
    template: "%s | Amigo Secreto 🎁",
  },
  description:
    "Organiza tu Amigo Secreto en segundos sin registrarte. Presupuesto, listas de deseos y envío directo por WhatsApp.",
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: siteUrl,
    siteName: "Amigo Secreto 🎁",
    title: "🎁 ¡Organiza o descubre tu Amigo Secreto!",
    description:
      "Sorteo navideño gratis y sin cuentas. Abre tu link secreto para descubrir a quién le regalas y armar tu lista de deseos.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Amigo Secreto 🎁 | Sorteo por WhatsApp",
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

          {/* Botón flotante de soporte por WhatsApp (+56932781669) */}
          <div className=" fixed bottom-4 right-4 z-30">
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="¿Dudas o consultas? Escríbenos por WhatsApp"
              className="flex items-center gap-2 rounded-full border-2 border-emerald-300/60 bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-emerald-950 shadow-xl transition hover:scale-105 hover:brightness-105 active:scale-95"
            >
              <MessageCircle className="h-4 w-4 fill-emerald-950" />
              <span>¿Dudas? WhatsApp</span>
            </a>
          </div>

          <footer className="relative z-10 border-t border-white/10 bg-black/30 px-4 py-5 text-center text-xs text-amber-100/75">
            <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-2.5">
              <p>
                🎄 <strong>Amigo Secreto</strong> • 100% gratis, sin cuentas ni
                anuncios
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={SUPPORT_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-1 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/30"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  ¿Dudas o perdiste tu link? WhatsApp +56 9 3278 1669
                </a>
                <Link
                  href="/super-admin"
                  className="text-[11px] font-semibold text-amber-200/40 transition hover:text-amber-200/80"
                >
                  Super Admin
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
