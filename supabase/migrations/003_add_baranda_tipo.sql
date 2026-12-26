-- ============================================================================
-- LEVO - Migración 003: Permitir tipo 'baranda' en public.elementos
-- ============================================================================

ALTER TABLE public.elementos
  DROP CONSTRAINT IF EXISTS elementos_tipo_check;

ALTER TABLE public.elementos
  ADD CONSTRAINT elementos_tipo_check
  CHECK (tipo IN ('ventana', 'mampara', 'puerta', 'muro_cortina', 'baranda'));
