-- ============================================================================
-- LEVO - Migración 002: Campo departamento en elementos
-- Jerarquía Nivel -> Departamento -> Elemento
-- ============================================================================

ALTER TABLE public.elementos
  ADD COLUMN IF NOT EXISTS departamento text;

CREATE INDEX IF NOT EXISTS idx_elementos_plano_departamento
  ON public.elementos (plano_id, departamento);
