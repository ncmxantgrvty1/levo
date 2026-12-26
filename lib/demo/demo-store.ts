import {
  MOCK_ELEMENTOS,
  MOCK_HISTORIAL,
  MOCK_PLANOS,
  MOCK_PROYECTOS,
} from "@/lib/data/mock-data";
import {
  detectPlanoArchivoTipo,
  isImageFile,
} from "@/lib/supabase/storage";
import {
  normalizeTipoElemento,
  sortPlanosPorPiso,
  type Elemento,
  type EstadoElemento,
  type EstadoProyecto,
  type HistorialElemento,
  type Plano,
  type Proyecto,
  type TipoArchivoPlano,
  type TipoElemento,
} from "@/lib/types/levo";

export const DEMO_STORAGE_KEY = "levo_demo_state_v2";
export const DEMO_UPDATED_EVENT = "levo-demo-updated";

const MAX_INLINE_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB para persistencia segura en localStorage

export interface DemoState {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
}

function getInitialDemoState(): DemoState {
  return {
    proyectos: MOCK_PROYECTOS.map((p) => ({ ...p })),
    planos: MOCK_PLANOS.map((pl) => ({ ...pl })),
    elementos: MOCK_ELEMENTOS.map((el) => ({ ...el })),
    historial: MOCK_HISTORIAL.map((h) => ({ ...h })),
  };
}

function emitDemoUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DEMO_UPDATED_EVENT));
  }
}

export function loadDemoState(): DemoState {
  if (typeof window === "undefined") {
    return getInitialDemoState();
  }

  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = getInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }

    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (
      !parsed ||
      !Array.isArray(parsed.proyectos) ||
      !Array.isArray(parsed.planos) ||
      !Array.isArray(parsed.elementos) ||
      !Array.isArray(parsed.historial)
    ) {
      const initial = getInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }

    return {
      proyectos: parsed.proyectos,
      planos: parsed.planos,
      elementos: parsed.elementos,
      historial: parsed.historial,
    };
  } catch {
    return getInitialDemoState();
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Si localStorage supera su cuota, mantenemos el funcionamiento en memoria sin romper la UI.
  }
  emitDemoUpdated();
}

export function resetDemoData(): DemoState {
  const initial = getInitialDemoState();
  saveDemoState(initial);
  return initial;
}

/**
 * Convierte un archivo subido en modo demo a una URL local temporal:
 * - Imágenes pequeñas (<= 1.5 MB): Data URL base64 persistente en localStorage.
 * - PDFs o imágenes grandes: Object URL temporal en el navegador.
 */
export async function fileToDemoUrl(file: File): Promise<{
  archivoUrl: string;
  archivoTipo: TipoArchivoPlano;
}> {
  const archivoTipo = detectPlanoArchivoTipo(file);

  if (isImageFile(file) && file.size <= MAX_INLINE_IMAGE_BYTES) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(
          typeof reader.result === "string"
            ? reader.result
            : URL.createObjectURL(file)
        );
      };
      reader.onerror = () => resolve(URL.createObjectURL(file));
      reader.readAsDataURL(file);
    });
    return { archivoUrl: dataUrl, archivoTipo };
  }

  return {
    archivoUrl: URL.createObjectURL(file),
    archivoTipo,
  };
}

export interface CreateDemoProyectoInput {
  codigo: string;
  nombre: string;
  ubicacion: string;
  cliente: string;
  estado: EstadoProyecto;
  fecha_inicio?: string | null;
  fecha_entrega_estimada?: string | null;
}

export function createProyecto(input: CreateDemoProyectoInput): Proyecto {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const nuevo: Proyecto = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-proj-${Date.now()}`,
    codigo: input.codigo.trim().toUpperCase(),
    nombre: input.nombre.trim(),
    ubicacion: input.ubicacion.trim(),
    cliente: input.cliente.trim(),
    estado: input.estado,
    fecha_inicio: input.fecha_inicio || null,
    fecha_entrega_estimada: input.fecha_entrega_estimada || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    proyectos: [nuevo, ...state.proyectos],
  });

  return nuevo;
}

export interface CreateDemoPlanoInput {
  id?: string;
  proyecto_id: string;
  nombre: string;
  piso: string;
  zona: string;
  archivo_url: string;
  archivo_tipo: TipoArchivoPlano;
  ancho_px?: number | null;
  alto_px?: number | null;
}

export function createPlano(input: CreateDemoPlanoInput): Plano {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const nuevo: Plano = {
    id:
      input.id ||
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-plano-${Date.now()}`),
    proyecto_id: input.proyecto_id,
    nombre: input.nombre.trim(),
    piso: input.piso.trim(),
    zona: input.zona.trim() || "General",
    archivo_url: input.archivo_url,
    archivo_tipo: input.archivo_tipo,
    ancho_px: input.ancho_px ?? null,
    alto_px: input.alto_px ?? null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    planos: sortPlanosPorPiso([...state.planos, nuevo]),
  });

  return nuevo;
}

export function updatePlanoArchivo(
  planoId: string,
  patch: {
    archivo_url: string;
    archivo_tipo: TipoArchivoPlano;
    ancho_px?: number | null;
    alto_px?: number | null;
  }
): Plano | null {
  const state = loadDemoState();
  const target = state.planos.find((p) => p.id === planoId);
  if (!target) return null;

  const updated: Plano = {
    ...target,
    archivo_url: patch.archivo_url,
    archivo_tipo: patch.archivo_tipo,
    ancho_px: patch.ancho_px !== undefined ? patch.ancho_px : target.ancho_px,
    alto_px: patch.alto_px !== undefined ? patch.alto_px : target.alto_px,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    planos: state.planos.map((p) => (p.id === planoId ? updated : p)),
  });

  return updated;
}

export interface CreateDemoElementoInput {
  id?: string;
  proyecto_id: string;
  plano_id: string | null;
  codigo: string;
  tipo: TipoElemento | string;
  piso: string;
  zona: string;
  departamento?: string | null;
  dimensiones: string;
  especificacion?: string | null;
  estado?: EstadoElemento;
  pos_x: number;
  pos_y: number;
  responsable?: string | null;
  observaciones?: string | null;
}

export function createElemento(
  input: CreateDemoElementoInput,
  comentarioInicial = "Elemento registrado en modo demo"
): { elemento: Elemento; historial: HistorialElemento } {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const elementoId =
    input.id ||
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `demo-el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  const estadoInicial: EstadoElemento = input.estado ?? "pendiente";

  const elemento: Elemento = {
    id: elementoId,
    proyecto_id: input.proyecto_id,
    plano_id: input.plano_id,
    codigo: input.codigo.trim().toUpperCase(),
    tipo: normalizeTipoElemento(input.tipo),
    piso: input.piso.trim() || "Piso 01",
    zona: input.zona.trim() || "General",
    departamento: input.departamento?.trim() || null,
    dimensiones: input.dimensiones.trim() || "Por definir",
    especificacion: input.especificacion ?? null,
    estado: estadoInicial,
    pos_x: input.pos_x,
    pos_y: input.pos_y,
    responsable: input.responsable ?? null,
    fecha_programada: null,
    fecha_instalacion: null,
    motivo_retraso: null,
    dias_retraso: 0,
    evidencia_url: null,
    observaciones: input.observaciones ?? null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const historial: HistorialElemento = {
    id: `demo-hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    elemento_id: elemento.id,
    estado_anterior: null,
    estado_nuevo: estadoInicial,
    comentario: comentarioInicial,
    motivo_retraso: null,
    evidencia_url: null,
    usuario_email: "demo@levo.local",
    created_at: nowIso,
  };

  saveDemoState({
    ...state,
    elementos: [...state.elementos, elemento],
    historial: [historial, ...state.historial],
  });

  return { elemento, historial };
}

export function updateElementoEstado(
  elementoId: string,
  patch: Partial<Elemento>,
  registro?: {
    comentario?: string;
    motivo_retraso?: string | null;
    evidencia_url?: string | null;
  }
): { elemento: Elemento; historial: HistorialElemento } | null {
  const state = loadDemoState();
  const current = state.elementos.find((e) => e.id === elementoId);
  if (!current) return null;

  const nowIso = new Date().toISOString();
  const updated: Elemento = {
    ...current,
    ...patch,
    updated_at: nowIso,
  };

  const historial: HistorialElemento = {
    id: `demo-hist-${Date.now()}`,
    elemento_id: elementoId,
    estado_anterior: current.estado,
    estado_nuevo: updated.estado,
    comentario: registro?.comentario ?? null,
    motivo_retraso: registro?.motivo_retraso ?? null,
    evidencia_url: registro?.evidencia_url ?? null,
    usuario_email: "demo@levo.local",
    created_at: nowIso,
  };

  saveDemoState({
    ...state,
    elementos: state.elementos.map((e) => (e.id === elementoId ? updated : e)),
    historial: [historial, ...state.historial],
  });

  return { elemento: updated, historial };
}

export function updateElementoUbicacion(
  elementoId: string,
  posX: number,
  posY: number
): Elemento | null {
  const state = loadDemoState();
  const current = state.elementos.find((e) => e.id === elementoId);
  if (!current) return null;

  const updated: Elemento = {
    ...current,
    pos_x: posX,
    pos_y: posY,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    elementos: state.elementos.map((e) => (e.id === elementoId ? updated : e)),
  });

  return updated;
}

export function deleteElemento(elementoId: string): boolean {
  const state = loadDemoState();
  const exists = state.elementos.some((e) => e.id === elementoId);
  if (!exists) return false;

  saveDemoState({
    ...state,
    elementos: state.elementos.filter((e) => e.id !== elementoId),
    historial: state.historial.filter((h) => h.elemento_id !== elementoId),
  });

  return true;
}

export function getDemoObraDetail(proyectoId: string): {
  proyecto: Proyecto | null;
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
} {
  const state = loadDemoState();
  const proyecto =
    state.proyectos.find((p) => p.id === proyectoId) ??
    state.proyectos[0] ??
    null;
  if (!proyecto) {
    return { proyecto: null, planos: [], elementos: [], historial: [] };
  }

  const planos = sortPlanosPorPiso(
    state.planos.filter((pl) => pl.proyecto_id === proyecto.id)
  );
  const elementos = state.elementos.filter(
    (el) => el.proyecto_id === proyecto.id
  );
  const ids = new Set(elementos.map((e) => e.id));
  const historial = state.historial.filter((h) => ids.has(h.elemento_id));

  return { proyecto, planos, elementos, historial };
}
