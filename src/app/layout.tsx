import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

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
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
