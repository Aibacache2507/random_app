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
  budget_amount INTEGER NOT NULL DEFAULT 15000 CHECK (budget_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'CLP',
  event_date DATE NULL,
  event_place TEXT NULL,
  notes TEXT NULL,
  admin_token TEXT NOT NULL UNIQUE CHECK (char_length(admin_token) >= 32),
  invite_token TEXT NULL UNIQUE CHECK (invite_token IS NULL OR char_length(invite_token) >= 32),
  invite_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  allow_admin_view BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'drawn')),
  drawn_at TIMESTAMPTZ NULL,
  needs_redraw BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Si la tabla groups ya existía antes de esta actualización, agregamos las columnas nuevas:
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS invite_token TEXT UNIQUE;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS invite_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS needs_redraw BOOLEAN NOT NULL DEFAULT FALSE;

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
-- SEGURIDAD: Row Level Security (RLS)
-- Habilitamos RLS en todas las tablas SIN crear políticas públicas (anon/authenticated).
-- De esta forma, cualquier consulta directa desde el navegador (anon key) es
-- bloqueada automáticamente por PostgreSQL. Solo el servidor de Next.js con
-- SUPABASE_SERVICE_ROLE_KEY puede leer o escribir datos.
-- =============================================================================

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Revocar permisos directos al rol público y anon por seguridad adicional
REVOKE ALL ON public.groups FROM anon, authenticated;
REVOKE ALL ON public.participants FROM anon, authenticated;
REVOKE ALL ON public.assignments FROM anon, authenticated;
