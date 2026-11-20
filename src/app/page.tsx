import React from "react";
import { CreateGroupSection } from "@/components/CreateGroupSection";
import { isSupabaseConfigured } from "@/lib/supabase-admin";

export default function HomePage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-6">
      {!configured && (
        <div className="rounded-2xl border-2 border-amber-400/80 bg-amber-950/80 p-4 text-xs text-amber-100 shadow-lg">
          <p className="font-extrabold text-amber-300">
            ⚙️ Configuración pendiente de Supabase
          </p>
          <p className="mt-1 leading-relaxed">
            Para guardar grupos y participantes, configura{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              SUPABASE_URL
            </code>{" "}
            y{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              SUPABASE_SERVICE_ROLE_KEY
            </code>{" "}
            en tu archivo{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              .env.local
            </code>{" "}
            o en Vercel siguiendo el archivo{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              README.md
            </code>
            .
          </p>
        </div>
      )}

      <CreateGroupSection />
    </div>
  );
}
