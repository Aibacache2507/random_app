import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

function resolveSupabaseConfig(): { url: string | undefined; key: string | undefined } {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return { url, key };
}

/**
 * Crea un cliente de Supabase exclusivo para el servidor.
 * Soporta tanto SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY como
 * NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const { url, key } = resolveSupabaseConfig();

  if (!url || !key) {
    throw new Error(
      "Faltan las variables de entorno de Supabase (SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL y su clave API)."
    );
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = resolveSupabaseConfig();
  return Boolean(url && key && !url.includes("tu-proyecto-id"));
}
