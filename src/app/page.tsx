import React from "react";
import { CreateGroupSection } from "@/components/CreateGroupSection";
import { isSupabaseConfigured } from "@/lib/supabase-admin";

export default function HomePage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-6">
      {!configured && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-950/75 p-3.5 text-xs text-amber-100 shadow-lg">
          <p className="font-extrabold text-amber-300">
            🧪 Modo de Prueba Local Activo
          </p>
          <p className="mt-1 leading-relaxed text-amber-100/90">
            Puedes crear grupos, agregar 5 participantes, sortear y abrir cada
            link personal ahora mismo. Cuando despliegues en Vercel, configura{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              SUPABASE_URL
            </code>{" "}
            y{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
              SUPABASE_SERVICE_ROLE_KEY
            </code>{" "}
            para usar tu base de datos PostgreSQL de Supabase.
          </p>
        </div>
      )}

      <CreateGroupSection />
    </div>
  );
}
