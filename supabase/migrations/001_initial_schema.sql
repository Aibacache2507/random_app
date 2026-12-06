-- =============================================================================
-- AMIGO SECRETO CHILE - Migración SQL para Supabase (PostgreSQL)
-- Instrucciones: Copia y pega todo este script en el SQL Editor de Supabase
-- y presiona "Run".
-- =============================================================================

-- Habilitar extensión pgcrypto para UUIDs aleatorios
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabla de Grupos (groups)
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  country TEXT NULL,
  budget_amount INTEGER NOT NULL DEFAULT 15000 CHECK (budget_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'CLP',
  event_date DATE NULL,
  event_place TEXT NULL,
  notes TEXT NULL,
  admin_token TEXT NOT NULL UNIQUE CHECK (char_length(admin_token) >= 32),
  invite_token TEXT NULL UNIQUE CHECK (invite_token IS NULL OR char_length(invite_token) >= 32),
  invite_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  allow_admin_view BOOLEAN NOT NULL DEFAULT FALSE,
  view_results_requested_at TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'drawn')),
  drawn_at TIMESTAMPTZ NULL,
  needs_redraw BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Si la tabla groups ya existía antes de esta actualización, agregamos las columnas nuevas:
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS invite_token TEXT UNIQUE;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS invite_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS needs_redraw BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS view_results_requested_at TIMESTAMPTZ NULL;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS country TEXT NULL;

-- 2. Tabla de Participantes (participants)
CREATE TABLE IF NOT EXISTS public.participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  phone TEXT NULL,
  token TEXT NOT NULL UNIQUE CHECK (char_length(token) >= 32),
  wishlist JSONB NOT NULL DEFAULT '[]'::jsonb,
  link_opened_at TIMESTAMPTZ NULL,
  profile_completed_at TIMESTAMPTZ NULL,
  viewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Si la tabla participants ya existía antes, agregamos las columnas nuevas de seguimiento:
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS link_opened_at TIMESTAMPTZ NULL;
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS profile_completed_at TIMESTAMPTZ NULL;

-- 3. Tabla de Asignaciones del Sorteo (assignments)
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  giver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assignments_group_giver_unique UNIQUE (group_id, giver_id),
  CONSTRAINT assignments_group_receiver_unique UNIQUE (group_id, receiver_id),
  CONSTRAINT assignments_no_self_gift CHECK (giver_id <> receiver_id)
);

-- Índices para búsquedas rápidas por token y claves foráneas
CREATE INDEX IF NOT EXISTS idx_groups_admin_token ON public.groups(admin_token);
CREATE INDEX IF NOT EXISTS idx_groups_invite_token ON public.groups(invite_token);
CREATE INDEX IF NOT EXISTS idx_participants_token ON public.participants(token);
CREATE INDEX IF NOT EXISTS idx_participants_group_id ON public.participants(group_id);
CREATE INDEX IF NOT EXISTS idx_assignments_group_id ON public.assignments(group_id);
CREATE INDEX IF NOT EXISTS idx_assignments_giver_id ON public.assignments(giver_id);

-- =============================================================================
-- SEGURIDAD Y PERMISOS EN SUPABASE
-- Nota: Todo acceso a datos se realiza desde las Server Actions de Next.js
-- (el navegador nunca consulta Supabase directamente).
-- Habilitamos RLS y políticas para que funcione tanto con SUPABASE_SERVICE_ROLE_KEY
-- como con NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY desde el servidor de Next.js.
-- =============================================================================

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.groups TO anon, authenticated, service_role;
GRANT ALL ON public.participants TO anon, authenticated, service_role;
GRANT ALL ON public.assignments TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "server_access_groups" ON public.groups;
CREATE POLICY "server_access_groups" ON public.groups FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "server_access_participants" ON public.participants;
CREATE POLICY "server_access_participants" ON public.participants FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "server_access_assignments" ON public.assignments;
CREATE POLICY "server_access_assignments" ON public.assignments FOR ALL USING (true) WITH CHECK (true);
