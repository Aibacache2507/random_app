"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { SnowfallBackground } from "@/components/SnowfallBackground";

const SUPPORT_WHATSAPP_URL =
  "https://wa.me/56932781669?text=" +
  encodeURIComponent(
    "🎄 ¡Hola! Tengo una consulta o duda sobre la app de Amigo Secreto."
  );

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isEnaex = pathname?.startsWith("/enaex");

  if (isEnaex) {
    return (
      <div
        style={{ colorScheme: "light" }}
        className="relative min-h-dvh bg-[#F4F6F9] text-[#38414A] selection:bg-[#E30613] selection:text-white"
      >
        <div className="relative z-10 flex min-h-dvh flex-col">
          <div className="h-1.5 w-full bg-[#E30613]" />
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            {children}
          </main>
          <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-500">
            <p>
              <strong className="text-[#38414A]">Enaex</strong> • Sistema de
              Selección Aleatoria — Control Alcohol y Drogas
            </p>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <>
      <SnowfallBackground />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-10">
          {children}
        </main>

        {/* Botón flotante de soporte por WhatsApp (+56932781669) */}
        <div className="fixed bottom-4 right-4 z-30">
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
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
