-- ============================================================================
-- LEVO - Migración inicial (001_init_levo.sql)
-- Control de instalación y entrega de vidrio y aluminio en obra
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Función utilitaria para actualizar updated_at automáticamente
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Tabla: proyectos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.proyectos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nombre text NOT NULL,
  ubicacion text NOT NULL,
  cliente text NOT NULL,
  estado text NOT NULL DEFAULT 'en_ejecucion'
    CHECK (estado IN ('planificacion', 'en_ejecucion', 'pausado', 'completado')),
  fecha_inicio date,
  fecha_entrega_estimada date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_proyectos_updated_at
  BEFORE UPDATE ON public.proyectos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Tabla: planos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.planos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  piso text NOT NULL,
  zona text NOT NULL DEFAULT 'General',
  archivo_url text NOT NULL,
  archivo_tipo text NOT NULL DEFAULT 'pdf'
    CHECK (archivo_tipo IN ('pdf', 'imagen')),
  ancho_px integer,
  alto_px integer,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_planos_proyecto_piso
  ON public.planos (proyecto_id, piso);

CREATE TRIGGER trg_planos_updated_at
  BEFORE UPDATE ON public.planos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Tabla: elementos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.elementos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
  plano_id uuid REFERENCES public.planos(id) ON DELETE SET NULL,
  codigo text NOT NULL,
  tipo text NOT NULL
    CHECK (tipo IN ('ventana', 'mampara', 'puerta', 'muro_cortina')),
  piso text NOT NULL,
  zona text NOT NULL,
  dimensiones text NOT NULL,
  especificacion text,
  estado text NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'en_sitio', 'en_proceso', 'instalado', 'observado')),
  pos_x numeric(5,2) NOT NULL DEFAULT 50.00
    CHECK (pos_x >= 0 AND pos_x <= 100),
  pos_y numeric(5,2) NOT NULL DEFAULT 50.00
    CHECK (pos_y >= 0 AND pos_y <= 100),
  responsable text,
  fecha_programada date,
  fecha_instalacion date,
  motivo_retraso text,
  dias_retraso integer NOT NULL DEFAULT 0 CHECK (dias_retraso >= 0),
  evidencia_url text,
  observaciones text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_elementos_proyecto_codigo UNIQUE (proyecto_id, codigo)
);

CREATE INDEX IF NOT EXISTS idx_elementos_proyecto_estado
  ON public.elementos (proyecto_id, estado);

CREATE INDEX IF NOT EXISTS idx_elementos_plano_id
  ON public.elementos (plano_id);

CREATE INDEX IF NOT EXISTS idx_elementos_piso_zona
  ON public.elementos (piso, zona);

CREATE INDEX IF NOT EXISTS idx_elementos_responsable
  ON public.elementos (responsable);

CREATE INDEX IF NOT EXISTS idx_elementos_retrasos
  ON public.elementos (proyecto_id, dias_retraso DESC)
  WHERE estado = 'observado' OR dias_retraso > 0;

CREATE TRIGGER trg_elementos_updated_at
  BEFORE UPDATE ON public.elementos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Tabla: historial_elementos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.historial_elementos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  elemento_id uuid NOT NULL REFERENCES public.elementos(id) ON DELETE CASCADE,
  estado_anterior text
    CHECK (estado_anterior IS NULL OR estado_anterior IN ('pendiente', 'en_sitio', 'en_proceso', 'instalado', 'observado')),
  estado_nuevo text NOT NULL
    CHECK (estado_nuevo IN ('pendiente', 'en_sitio', 'en_proceso', 'instalado', 'observado')),
  comentario text,
  motivo_retraso text,
  evidencia_url text,
  usuario_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  usuario_email text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_historial_elemento_fecha
  ON public.historial_elementos (elemento_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS) - Políticas básicas autenticadas
-- ----------------------------------------------------------------------------
ALTER TABLE public.proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.elementos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_elementos ENABLE ROW LEVEL SECURITY;

-- Proyectos
CREATE POLICY "proyectos_authenticated_select"
  ON public.proyectos FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "proyectos_authenticated_insert"
  ON public.proyectos FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "proyectos_authenticated_update"
  ON public.proyectos FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "proyectos_authenticated_delete"
  ON public.proyectos FOR DELETE TO authenticated
  USING (true);

-- Planos
CREATE POLICY "planos_authenticated_select"
  ON public.planos FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "planos_authenticated_insert"
  ON public.planos FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "planos_authenticated_update"
  ON public.planos FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "planos_authenticated_delete"
  ON public.planos FOR DELETE TO authenticated
  USING (true);

-- Elementos
CREATE POLICY "elementos_authenticated_select"
  ON public.elementos FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "elementos_authenticated_insert"
  ON public.elementos FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "elementos_authenticated_update"
  ON public.elementos FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "elementos_authenticated_delete"
  ON public.elementos FOR DELETE TO authenticated
  USING (true);

-- Historial de elementos
CREATE POLICY "historial_authenticated_select"
  ON public.historial_elementos FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "historial_authenticated_insert"
  ON public.historial_elementos FOR INSERT TO authenticated
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 6. Supabase Realtime (opcional: descomentar si la publicación existe)
-- ----------------------------------------------------------------------------
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.elementos;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.historial_elementos;

-- ----------------------------------------------------------------------------
-- 7. Documentación de Buckets de Storage requeridos en Supabase
-- ----------------------------------------------------------------------------
-- Crear manualmente desde Supabase Dashboard -> Storage (o ejecutar SQL con rol owner):
--
-- A) Bucket `planos-pdf`
--    - Uso: Almacenamiento de planos arquitectónicos en PDF o imagen (PNG/JPG/WEBP).
--    - Acceso sugerido: Privado con Signed URLs o Público de solo lectura si los planos no son confidenciales.
--    - Ruta sugerida: `<proyecto_id>/<piso>/<archivo>`
--
-- B) Bucket `evidencias-obra`
--    - Uso: Fotografías de campo tomadas desde móvil/tablet al instalar u observar elementos.
--    - Acceso sugerido: Público (para previsualización rápida) o Privado con Signed URLs.
--    - Ruta sugerida: `<proyecto_id>/<elemento_id>/<timestamp>.<ext>`
--
-- Ejemplo SQL para crear los buckets y políticas básicas autenticadas:
--
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES
--   ('planos-pdf', 'planos-pdf', true),
--   ('evidencias-obra', 'evidencias-obra', true)
-- ON CONFLICT (id) DO NOTHING;
--
-- CREATE POLICY "storage_planos_authenticated_all"
--   ON storage.objects FOR ALL TO authenticated
--   USING (bucket_id IN ('planos-pdf', 'evidencias-obra'))
--   WITH CHECK (bucket_id IN ('planos-pdf', 'evidencias-obra'));
