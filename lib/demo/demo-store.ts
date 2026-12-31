import {
  MOCK_ASIGNACIONES_PERSONAL,
  MOCK_CLIENTES,
  MOCK_CLIENTE_CONTACTOS,
  MOCK_ELEMENTOS,
  MOCK_EMPRESA_DEMO,
  MOCK_HISTORIAL,
  MOCK_INCIDENCIAS,
  MOCK_PERSONAL,
  MOCK_PLANOS,
  MOCK_PLANOS_VERSIONES,
  MOCK_PROYECTOS,
  MOCK_USUARIOS_DEMO,
} from "@/lib/data/mock-data";
import {
  detectPlanoArchivoTipo,
  isImageFile,
} from "@/lib/supabase/storage";
import {
  normalizeTipoElemento,
  sortPlanosPorPiso,
  type AreaPersonal,
  type AsignacionPersonal,
  type ClasificacionCliente,
  type Cliente,
  type ClienteContacto,
  type Elemento,
  type EmpresaInfo,
  type EmpresaUsuarioPerfil,
  type EstadoCliente,
  type EstadoElemento,
  type EstadoIncidencia,
  type EstadoProyecto,
  type HistorialElemento,
  type Incidencia,
  type Personal,
  type Plano,
  type PlanoVersion,
  type Proyecto,
  type SeveridadIncidencia,
  type TipoArchivoPlano,
  type TipoDocumentoCliente,
  type TipoElemento,
  type TipoIncidencia,
  type TipoPersonaCliente,
  type VinculoPersonal,
} from "@/lib/types/levo";

export const DEMO_STORAGE_KEY = "levo_demo_state_v2";
export const DEMO_UPDATED_EVENT = "levo-demo-updated";

const MAX_INLINE_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB para persistencia segura en localStorage
let hasHandledReloadReset = false;

function isBrowserReload(): boolean {
  if (typeof window === "undefined" || typeof performance === "undefined") {
    return false;
  }
  try {
    const entries = performance.getEntriesByType?.("navigation");
    const navEntry = entries?.[0] as PerformanceNavigationTiming | undefined;
    return navEntry?.type === "reload";
  } catch {
    return false;
  }
}

export interface DemoState {
  proyectos: Proyecto[];
  planos: Plano[];
  planosVersiones: PlanoVersion[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes: Cliente[];
  clienteContactos: ClienteContacto[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  incidencias: Incidencia[];
  empresaDemo: EmpresaInfo;
  usuariosDemo: EmpresaUsuarioPerfil[];
  tipologiasDepartamento?: Record<string, string>;
  departamentosPorNivel?: Record<string, string[]>;
  fechasEntregaDefaults?: Record<string, string>;
}

function getInitialDemoState(): DemoState {
  return {
    proyectos: MOCK_PROYECTOS.map((p) => ({ ...p })),
    planos: MOCK_PLANOS.map((pl) => ({ ...pl })),
    planosVersiones: MOCK_PLANOS_VERSIONES.map((pv) => ({ ...pv })),
    elementos: MOCK_ELEMENTOS.map((el) => ({ ...el })),
    historial: MOCK_HISTORIAL.map((h) => ({ ...h })),
    clientes: MOCK_CLIENTES.map((c) => ({ ...c })),
    clienteContactos: MOCK_CLIENTE_CONTACTOS.map((cc) => ({ ...cc })),
    personal: MOCK_PERSONAL.map((per) => ({ ...per })),
    asignaciones: MOCK_ASIGNACIONES_PERSONAL.map((a) => ({ ...a })),
    incidencias: MOCK_INCIDENCIAS.map((inc) => ({ ...inc })),
    empresaDemo: { ...MOCK_EMPRESA_DEMO },
    usuariosDemo: MOCK_USUARIOS_DEMO.map((u) => ({ ...u })),
    tipologiasDepartamento: {},
    departamentosPorNivel: {},
    fechasEntregaDefaults: {},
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

  if (!hasHandledReloadReset) {
    hasHandledReloadReset = true;
    if (isBrowserReload()) {
      try {
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // Ignorar errores de acceso a localStorage
      }
    }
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

    const fallback = getInitialDemoState();
    const fallbackProyectoMap = new Map(
      fallback.proyectos.map((p) => [p.id, p])
    );
    let patchedProyectoCover = false;
    const proyectosMerged = parsed.proyectos.map((p) => {
      if (!p.imagen_url) {
        const fb = fallbackProyectoMap.get(p.id);
        if (fb?.imagen_url) {
          patchedProyectoCover = true;
          return { ...p, imagen_url: fb.imagen_url };
        }
      }
      return p;
    });

    const needsBackfill =
      patchedProyectoCover ||
      !Array.isArray(parsed.clientes) ||
      !Array.isArray(parsed.clienteContactos) ||
      !Array.isArray(parsed.personal) ||
      !Array.isArray(parsed.asignaciones) ||
      !Array.isArray(parsed.planosVersiones) ||
      !Array.isArray(parsed.incidencias) ||
      !parsed.empresaDemo ||
      !Array.isArray(parsed.usuariosDemo);

    const normalized: DemoState = {
      proyectos: proyectosMerged,
      planos: parsed.planos,
      planosVersiones: Array.isArray(parsed.planosVersiones)
        ? parsed.planosVersiones
        : fallback.planosVersiones,
      elementos: parsed.elementos,
      historial: parsed.historial,
      clientes: Array.isArray(parsed.clientes)
        ? parsed.clientes
        : fallback.clientes,
      clienteContactos: Array.isArray(parsed.clienteContactos)
        ? parsed.clienteContactos
        : fallback.clienteContactos,
      personal: Array.isArray(parsed.personal)
        ? parsed.personal
        : fallback.personal,
      asignaciones: Array.isArray(parsed.asignaciones)
        ? parsed.asignaciones
        : fallback.asignaciones,
      incidencias: Array.isArray(parsed.incidencias)
        ? parsed.incidencias
        : fallback.incidencias,
      empresaDemo: parsed.empresaDemo
        ? parsed.empresaDemo
        : fallback.empresaDemo,
      usuariosDemo: Array.isArray(parsed.usuariosDemo)
        ? parsed.usuariosDemo
        : fallback.usuariosDemo,
      tipologiasDepartamento:
        parsed.tipologiasDepartamento &&
        typeof parsed.tipologiasDepartamento === "object"
          ? parsed.tipologiasDepartamento
          : {},
      departamentosPorNivel:
        parsed.departamentosPorNivel &&
        typeof parsed.departamentosPorNivel === "object"
          ? parsed.departamentosPorNivel
          : {},
      fechasEntregaDefaults:
        parsed.fechasEntregaDefaults &&
        typeof parsed.fechasEntregaDefaults === "object"
          ? parsed.fechasEntregaDefaults
          : {},
    };

    if (needsBackfill) {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(normalized));
    }

    return normalized;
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

export function clearDemoStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignorar errores de acceso a localStorage
  }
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
  cliente_id?: string | null;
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
    cliente_id: input.cliente_id ?? null,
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

export function updateProyectoCliente(
  proyectoId: string,
  clienteId: string | null,
  clienteNombre: string
): Proyecto | null {
  const state = loadDemoState();
  const target = state.proyectos.find((p) => p.id === proyectoId);
  if (!target) return null;

  const updated: Proyecto = {
    ...target,
    cliente_id: clienteId,
    cliente: clienteNombre.trim() || target.cliente,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    proyectos: state.proyectos.map((p) => (p.id === proyectoId ? updated : p)),
  });

  return updated;
}

export function updateDemoProyecto(
  proyectoId: string,
  patch: Partial<
    Pick<
      Proyecto,
      | "nombre"
      | "ubicacion"
      | "cliente"
      | "cliente_id"
      | "fecha_inicio"
      | "fecha_entrega_estimada"
      | "estado"
    >
  >
): Proyecto | null {
  const state = loadDemoState();
  const target = state.proyectos.find((p) => p.id === proyectoId);
  if (!target) return null;

  const updated: Proyecto = {
    ...target,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    proyectos: state.proyectos.map((p) => (p.id === proyectoId ? updated : p)),
  });

  return updated;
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
    nombre_archivo?: string | null;
    motivo_cambio?: string | null;
  }
): { plano: Plano; nuevaVersion: PlanoVersion | null } | null {
  const state = loadDemoState();
  const target = state.planos.find((p) => p.id === planoId);
  if (!target) return null;

  const nowIso = new Date().toISOString();
  let nuevaVersion: PlanoVersion | null = null;
  let nextVersiones = state.planosVersiones;

  // Archivar la URL anterior antes de reemplazarla
  if (target.archivo_url && target.archivo_url !== patch.archivo_url) {
    const existingForPlano = state.planosVersiones.filter(
      (v) => v.plano_id === planoId
    );
    const maxVersion = existingForPlano.reduce(
      (max, v) => (v.version > max ? v.version : max),
      0
    );

    nuevaVersion = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `demo-pv-${Date.now()}`,
      plano_id: planoId,
      version: maxVersion + 1,
      archivo_url: target.archivo_url,
      nombre_archivo: patch.nombre_archivo ?? `${target.piso} · ${target.nombre}`,
      motivo_cambio: patch.motivo_cambio?.trim() || null,
      created_at: nowIso,
    };
    nextVersiones = [nuevaVersion, ...state.planosVersiones];
  }

  const updated: Plano = {
    ...target,
    archivo_url: patch.archivo_url,
    archivo_tipo: patch.archivo_tipo,
    ancho_px: patch.ancho_px !== undefined ? patch.ancho_px : target.ancho_px,
    alto_px: patch.alto_px !== undefined ? patch.alto_px : target.alto_px,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    planos: state.planos.map((p) => (p.id === planoId ? updated : p)),
    planosVersiones: nextVersiones,
  });

  return { plano: updated, nuevaVersion };
}

export function updateDemoPlano(
  planoId: string,
  patch: { piso?: string; nombre?: string; zona?: string }
): Plano | null {
  const state = loadDemoState();
  const target = state.planos.find((p) => p.id === planoId);
  if (!target) return null;

  const nowIso = new Date().toISOString();
  const nextPiso = patch.piso?.trim() || target.piso;
  const updated: Plano = {
    ...target,
    piso: nextPiso,
    nombre: patch.nombre?.trim() || target.nombre,
    zona: patch.zona !== undefined ? patch.zona.trim() : target.zona,
    updated_at: nowIso,
  };

  const nextElementos =
    nextPiso !== target.piso
      ? state.elementos.map((el) =>
          el.plano_id === planoId
            ? { ...el, piso: nextPiso, updated_at: nowIso }
            : el
        )
      : state.elementos;

  saveDemoState({
    ...state,
    planos: sortPlanosPorPiso(
      state.planos.map((p) => (p.id === planoId ? updated : p))
    ),
    elementos: nextElementos,
  });

  return updated;
}

export function deleteDemoPlano(planoId: string): boolean {
  const state = loadDemoState();
  if (!state.planos.some((p) => p.id === planoId)) return false;

  const removedElementoIds = new Set(
    state.elementos.filter((e) => e.plano_id === planoId).map((e) => e.id)
  );

  saveDemoState({
    ...state,
    planos: state.planos.filter((p) => p.id !== planoId),
    planosVersiones: state.planosVersiones.filter(
      (v) => v.plano_id !== planoId
    ),
    elementos: state.elementos.filter((e) => e.plano_id !== planoId),
    historial: state.historial.filter(
      (h) => !removedElementoIds.has(h.elemento_id)
    ),
  });

  return true;
}

export function setDemoDepartamentoTipologia(
  proyectoId: string,
  dep: string,
  tipologia: string
): void {
  const cleanDep = dep.trim().toLowerCase();
  const cleanTip = tipologia.trim();
  if (!cleanDep) return;
  const state = loadDemoState();
  const nextMap = { ...(state.tipologiasDepartamento ?? {}) };
  const key = `${proyectoId}::${cleanDep}`;
  if (cleanTip) {
    nextMap[key] = cleanTip;
  } else {
    delete nextMap[key];
  }
  saveDemoState({
    ...state,
    tipologiasDepartamento: nextMap,
  });
}

export function addDemoDepartamentoToNivel(
  proyectoId: string,
  piso: string,
  dep: string
): void {
  const cleanPiso = piso.trim().toLowerCase();
  const cleanDep = dep.trim();
  if (!cleanPiso || !cleanDep) return;
  const state = loadDemoState();
  const key = `${proyectoId}::${cleanPiso}`;
  const current = state.departamentosPorNivel?.[key] ?? [];
  if (current.includes(cleanDep)) return;
  saveDemoState({
    ...state,
    departamentosPorNivel: {
      ...(state.departamentosPorNivel ?? {}),
      [key]: [...current, cleanDep],
    },
  });
}

export function setDemoFechaEntregaDefault(
  scopeKey: string,
  fecha: string | null
): void {
  const state = loadDemoState();
  const next = { ...(state.fechasEntregaDefaults ?? {}) };
  if (fecha && fecha.trim()) {
    next[scopeKey] = fecha.trim();
  } else {
    delete next[scopeKey];
  }
  saveDemoState({
    ...state,
    fechasEntregaDefaults: next,
  });
}

export function applyDemoFechaEntregaToElementos(
  proyectoId: string,
  fecha: string,
  filter?: { piso?: string; departamento?: string }
): void {
  const cleanFecha = fecha.trim();
  if (!cleanFecha) return;
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const pisoNorm = filter?.piso?.trim().toLowerCase();
  const depNorm = filter?.departamento?.trim().toLowerCase();

  const nextElementos = state.elementos.map((el) => {
    if (el.proyecto_id !== proyectoId) return el;
    if (pisoNorm && el.piso.trim().toLowerCase() !== pisoNorm) return el;
    if (
      depNorm &&
      (el.departamento?.trim() || "Sin asignar").toLowerCase() !== depNorm
    ) {
      return el;
    }
    return { ...el, fecha_programada: cleanFecha, updated_at: nowIso };
  });

  saveDemoState({
    ...state,
    elementos: nextElementos,
  });
}

export function renameDemoDepartamento(
  planoId: string,
  oldDep: string,
  newDep: string
): boolean {
  const cleanNew = newDep.trim();
  if (!cleanNew) return false;
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const oldNorm = oldDep.trim().toLowerCase();

  const nextElementos = state.elementos.map((el) => {
    if (el.plano_id !== planoId) return el;
    const elDep = (el.departamento?.trim() || "Sin asignar").toLowerCase();
    if (elDep === oldNorm) {
      return { ...el, departamento: cleanNew, updated_at: nowIso };
    }
    return el;
  });

  saveDemoState({
    ...state,
    elementos: nextElementos,
  });

  return true;
}

export function deleteDemoDepartamento(
  planoId: string,
  dep: string,
  deleteElements = false
): boolean {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const depNorm = dep.trim().toLowerCase();

  const matchingIds = new Set(
    state.elementos
      .filter((el) => {
        if (el.plano_id !== planoId) return false;
        const elDep = (el.departamento?.trim() || "Sin asignar").toLowerCase();
        return elDep === depNorm;
      })
      .map((el) => el.id)
  );

  if (deleteElements) {
    saveDemoState({
      ...state,
      elementos: state.elementos.filter((el) => !matchingIds.has(el.id)),
      historial: state.historial.filter((h) => !matchingIds.has(h.elemento_id)),
    });
  } else {
    saveDemoState({
      ...state,
      elementos: state.elementos.map((el) =>
        matchingIds.has(el.id)
          ? { ...el, departamento: null, updated_at: nowIso }
          : el
      ),
    });
  }

  return true;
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
  fecha_programada?: string | null;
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
    fecha_programada: input.fecha_programada ?? null,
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
    id: `demo-hist-${crypto.randomUUID()}`,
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

// ---------------------------------------------------------------------------
// CRUD Local: Clientes y Contactos
// ---------------------------------------------------------------------------
export interface DemoClienteInput {
  tipo_persona: TipoPersonaCliente;
  razon_social: string;
  nombre_comercial?: string | null;
  tipo_documento: TipoDocumentoCliente;
  numero_documento: string;
  clasificacion: ClasificacionCliente;
  origen?: string | null;
  estado: EstadoCliente;
  direccion?: string | null;
  telefono?: string | null;
  email?: string | null;
  notas?: string | null;
}

export function createDemoCliente(input: DemoClienteInput): Cliente {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const nuevo: Cliente = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-cli-${Date.now()}`,
    tipo_persona: input.tipo_persona,
    razon_social: input.razon_social.trim(),
    nombre_comercial: input.nombre_comercial?.trim() || null,
    tipo_documento: input.tipo_documento,
    numero_documento: input.numero_documento.trim(),
    clasificacion: input.clasificacion,
    origen: input.origen?.trim() || "directo",
    estado: input.estado,
    direccion: input.direccion?.trim() || null,
    telefono: input.telefono?.trim() || null,
    email: input.email?.trim() || null,
    notas: input.notas?.trim() || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    clientes: [nuevo, ...state.clientes],
  });
  return nuevo;
}

export function updateDemoCliente(
  clienteId: string,
  patch: Partial<DemoClienteInput>
): Cliente | null {
  const state = loadDemoState();
  const current = state.clientes.find((c) => c.id === clienteId);
  if (!current) return null;

  const updated: Cliente = {
    ...current,
    ...patch,
    razon_social:
      patch.razon_social !== undefined
        ? patch.razon_social.trim()
        : current.razon_social,
    numero_documento:
      patch.numero_documento !== undefined
        ? patch.numero_documento.trim()
        : current.numero_documento,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    clientes: state.clientes.map((c) => (c.id === clienteId ? updated : c)),
  });
  return updated;
}

export function deleteDemoCliente(clienteId: string): boolean {
  const state = loadDemoState();
  if (!state.clientes.some((c) => c.id === clienteId)) return false;

  saveDemoState({
    ...state,
    clientes: state.clientes.filter((c) => c.id !== clienteId),
    clienteContactos: state.clienteContactos.filter(
      (cc) => cc.cliente_id !== clienteId
    ),
    proyectos: state.proyectos.map((p) =>
      p.cliente_id === clienteId ? { ...p, cliente_id: null } : p
    ),
  });
  return true;
}

export interface DemoClienteContactoInput {
  cliente_id: string;
  nombre: string;
  cargo?: string | null;
  telefono?: string | null;
  email?: string | null;
  es_principal: boolean;
}

export function createDemoClienteContacto(
  input: DemoClienteContactoInput
): ClienteContacto {
  const state = loadDemoState();
  const nuevo: ClienteContacto = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-cc-${Date.now()}`,
    cliente_id: input.cliente_id,
    nombre: input.nombre.trim(),
    cargo: input.cargo?.trim() || null,
    telefono: input.telefono?.trim() || null,
    email: input.email?.trim() || null,
    es_principal: input.es_principal,
    created_at: new Date().toISOString(),
  };

  const nextContactos = input.es_principal
    ? state.clienteContactos.map((cc) =>
        cc.cliente_id === input.cliente_id ? { ...cc, es_principal: false } : cc
      )
    : state.clienteContactos;

  saveDemoState({
    ...state,
    clienteContactos: [nuevo, ...nextContactos],
  });
  return nuevo;
}

export function updateDemoClienteContacto(
  contactoId: string,
  patch: Partial<DemoClienteContactoInput>
): ClienteContacto | null {
  const state = loadDemoState();
  const current = state.clienteContactos.find((cc) => cc.id === contactoId);
  if (!current) return null;

  const updated: ClienteContacto = {
    ...current,
    ...patch,
    nombre:
      patch.nombre !== undefined ? patch.nombre.trim() : current.nombre,
  };

  const nextContactos = state.clienteContactos.map((cc) => {
    if (cc.id === contactoId) return updated;
    if (patch.es_principal && cc.cliente_id === current.cliente_id) {
      return { ...cc, es_principal: false };
    }
    return cc;
  });

  saveDemoState({
    ...state,
    clienteContactos: nextContactos,
  });
  return updated;
}

export function deleteDemoClienteContacto(contactoId: string): boolean {
  const state = loadDemoState();
  if (!state.clienteContactos.some((cc) => cc.id === contactoId)) return false;

  saveDemoState({
    ...state,
    clienteContactos: state.clienteContactos.filter(
      (cc) => cc.id !== contactoId
    ),
  });
  return true;
}

// ---------------------------------------------------------------------------
// CRUD Local: Personal y Asignaciones
// ---------------------------------------------------------------------------
export interface DemoPersonalInput {
  perfil_id?: string | null;
  nombre_completo: string;
  documento?: string | null;
  vinculo: VinculoPersonal;
  area: AreaPersonal;
  cuadrilla?: string | null;
  especialidad?: string | null;
  telefono?: string | null;
  activo: boolean;
}

export function createDemoPersonal(input: DemoPersonalInput): Personal {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const nuevo: Personal = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-per-${Date.now()}`,
    perfil_id: input.perfil_id ?? null,
    nombre_completo: input.nombre_completo.trim(),
    documento: input.documento?.trim() || null,
    vinculo: input.vinculo,
    area: input.area,
    cuadrilla: input.cuadrilla?.trim() || null,
    especialidad: input.especialidad?.trim() || null,
    telefono: input.telefono?.trim() || null,
    activo: input.activo,
    created_at: nowIso,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    personal: [nuevo, ...state.personal],
  });
  return nuevo;
}

export function updateDemoPersonal(
  personalId: string,
  patch: Partial<DemoPersonalInput>
): Personal | null {
  const state = loadDemoState();
  const current = state.personal.find((p) => p.id === personalId);
  if (!current) return null;

  const updated: Personal = {
    ...current,
    ...patch,
    nombre_completo:
      patch.nombre_completo !== undefined
        ? patch.nombre_completo.trim()
        : current.nombre_completo,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    personal: state.personal.map((p) => (p.id === personalId ? updated : p)),
  });
  return updated;
}

export function deleteDemoPersonal(personalId: string): boolean {
  const state = loadDemoState();
  if (!state.personal.some((p) => p.id === personalId)) return false;

  saveDemoState({
    ...state,
    personal: state.personal.filter((p) => p.id !== personalId),
    asignaciones: state.asignaciones.filter(
      (a) => a.personal_id !== personalId
    ),
  });
  return true;
}

export interface DemoAsignacionInput {
  personal_id: string;
  proyecto_id: string;
  plano_id?: string | null;
  departamento?: string | null;
  rol_en_obra?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  activo: boolean;
}

export function createDemoAsignacion(
  input: DemoAsignacionInput
): AsignacionPersonal {
  const state = loadDemoState();
  const nuevo: AsignacionPersonal = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-asig-${Date.now()}`,
    personal_id: input.personal_id,
    proyecto_id: input.proyecto_id,
    plano_id: input.plano_id || null,
    departamento: input.departamento?.trim() || null,
    rol_en_obra: input.rol_en_obra?.trim() || "supervisor",
    fecha_inicio: input.fecha_inicio || null,
    fecha_fin: input.fecha_fin || null,
    activo: input.activo,
    created_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    asignaciones: [nuevo, ...state.asignaciones],
  });
  return nuevo;
}

export function updateDemoAsignacion(
  asignacionId: string,
  patch: Partial<DemoAsignacionInput>
): AsignacionPersonal | null {
  const state = loadDemoState();
  const current = state.asignaciones.find((a) => a.id === asignacionId);
  if (!current) return null;

  const updated: AsignacionPersonal = {
    ...current,
    ...patch,
  };

  saveDemoState({
    ...state,
    asignaciones: state.asignaciones.map((a) =>
      a.id === asignacionId ? updated : a
    ),
  });
  return updated;
}

export function deleteDemoAsignacion(asignacionId: string): boolean {
  const state = loadDemoState();
  if (!state.asignaciones.some((a) => a.id === asignacionId)) return false;

  saveDemoState({
    ...state,
    asignaciones: state.asignaciones.filter((a) => a.id !== asignacionId),
  });
  return true;
}

// ---------------------------------------------------------------------------
// CRUD Local: Incidencias y Reposiciones
// ---------------------------------------------------------------------------
export interface DemoIncidenciaInput {
  proyecto_id: string;
  plano_id?: string | null;
  elemento_id?: string | null;
  tipo: TipoIncidencia;
  severidad: SeveridadIncidencia;
  estado: EstadoIncidencia;
  titulo: string;
  descripcion?: string | null;
  responsable_id?: string | null;
  evidencia_url?: string | null;
  fecha_compromiso?: string | null;
}

export function createDemoIncidencia(input: DemoIncidenciaInput): Incidencia {
  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const nueva: Incidencia = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-inc-${Date.now()}`,
    proyecto_id: input.proyecto_id,
    plano_id: input.plano_id || null,
    elemento_id: input.elemento_id || null,
    tipo: input.tipo,
    severidad: input.severidad,
    estado: input.estado,
    titulo: input.titulo.trim(),
    descripcion: input.descripcion?.trim() || null,
    responsable_id: input.responsable_id || null,
    evidencia_url: input.evidencia_url || null,
    fecha_compromiso: input.fecha_compromiso || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  saveDemoState({
    ...state,
    incidencias: [nueva, ...state.incidencias],
  });
  return nueva;
}

export function updateDemoIncidencia(
  incidenciaId: string,
  patch: Partial<DemoIncidenciaInput>
): Incidencia | null {
  const state = loadDemoState();
  const current = state.incidencias.find((i) => i.id === incidenciaId);
  if (!current) return null;

  const updated: Incidencia = {
    ...current,
    ...patch,
    titulo:
      patch.titulo !== undefined ? patch.titulo.trim() : current.titulo,
    updated_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    incidencias: state.incidencias.map((i) =>
      i.id === incidenciaId ? updated : i
    ),
  });
  return updated;
}

export function deleteDemoIncidencia(incidenciaId: string): boolean {
  const state = loadDemoState();
  if (!state.incidencias.some((i) => i.id === incidenciaId)) return false;

  saveDemoState({
    ...state,
    incidencias: state.incidencias.filter((i) => i.id !== incidenciaId),
  });
  return true;
}

// ---------------------------------------------------------------------------
// CRUD Local: Administración de Empresa y Usuarios (Modo Demo)
// ---------------------------------------------------------------------------
export function updateDemoEmpresa(patch: {
  nombre?: string;
  ruc?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  email_contacto?: string | null;
}): EmpresaInfo {
  const state = loadDemoState();
  const updated: EmpresaInfo = {
    ...state.empresaDemo,
    ...patch,
    nombre: patch.nombre?.trim() || state.empresaDemo.nombre,
  };
  saveDemoState({
    ...state,
    empresaDemo: updated,
  });
  return updated;
}

export function createDemoUsuario(input: {
  nombre_completo: string;
  email: string;
  rol: string;
}): EmpresaUsuarioPerfil {
  const state = loadDemoState();
  const nuevo: EmpresaUsuarioPerfil = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-usr-${Date.now()}`,
    nombre_completo: input.nombre_completo.trim(),
    email: input.email.trim(),
    rol: input.rol,
    created_at: new Date().toISOString(),
  };

  saveDemoState({
    ...state,
    usuariosDemo: [nuevo, ...state.usuariosDemo],
  });
  return nuevo;
}

export function updateDemoUsuarioRol(
  userId: string,
  rol: string
): EmpresaUsuarioPerfil | null {
  const state = loadDemoState();
  const current = state.usuariosDemo.find((u) => u.id === userId);
  if (!current) return null;

  const updated: EmpresaUsuarioPerfil = { ...current, rol };
  saveDemoState({
    ...state,
    usuariosDemo: state.usuariosDemo.map((u) =>
      u.id === userId ? updated : u
    ),
  });
  return updated;
}
