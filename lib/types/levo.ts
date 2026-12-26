export type EstadoElemento =
  | "pendiente"
  | "en_sitio"
  | "en_proceso"
  | "instalado"
  | "observado";

export type TipoElemento =
  | "ventana"
  | "mampara"
  | "puerta"
  | "muro_cortina"
  | "baranda";

export type TipoArchivoPlano = "pdf" | "imagen";

export type EstadoProyecto = "planificacion" | "en_ejecucion" | "pausado" | "completado";

export interface EmpresaInfo {
  id: string;
  nombre: string;
  plan: string | null;
}

export interface PerfilUsuario {
  nombre_completo: string | null;
  rol: string | null;
  empresa: EmpresaInfo | null;
}

export interface Proyecto {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string;
  cliente: string;
  estado: EstadoProyecto;
  fecha_inicio: string | null;
  fecha_entrega_estimada: string | null;
  created_at: string;
  updated_at: string;
}

export interface Plano {
  id: string;
  proyecto_id: string;
  nombre: string;
  piso: string;
  zona: string;
  archivo_url: string;
  archivo_tipo: TipoArchivoPlano;
  ancho_px: number | null;
  alto_px: number | null;
  created_at: string;
  updated_at: string;
}

export interface Elemento {
  id: string;
  proyecto_id: string;
  plano_id: string | null;
  codigo: string;
  tipo: TipoElemento;
  piso: string;
  zona: string;
  departamento?: string | null;
  dimensiones: string;
  especificacion: string | null;
  estado: EstadoElemento;
  pos_x: number;
  pos_y: number;
  responsable: string | null;
  fecha_programada: string | null;
  fecha_instalacion: string | null;
  motivo_retraso: string | null;
  dias_retraso: number;
  evidencia_url: string | null;
  observaciones: string | null;
  created_at: string;
  updated_at: string;
}

export interface HistorialElemento {
  id: string;
  elemento_id: string;
  estado_anterior: EstadoElemento | null;
  estado_nuevo: EstadoElemento;
  comentario: string | null;
  motivo_retraso: string | null;
  evidencia_url: string | null;
  usuario_email: string | null;
  created_at: string;
}

export interface GeminiElementoSugerido {
  codigo: string;
  tipo: TipoElemento | string;
  piso: string;
  zona: string;
  departamento?: string | null;
  dimensiones?: string;
  ancho_mm?: number | null;
  alto_mm?: number | null;
  especificacion?: string;
  descripcion?: string;
}

export interface CuadroVanoRow {
  id: string;
  codigo: string;
  tipo: TipoElemento;
  piso: string;
  zona: string;
  departamento: string;
  ancho: string;
  alto: string;
  notas: string;
}

export interface ParsePlanoResponse {
  elementos: GeminiElementoSugerido[];
  resumen?: string;
  modelo?: string;
  model?: string;
}

export const ESTADOS_ORDEN: EstadoElemento[] = [
  "instalado",
  "en_proceso",
  "en_sitio",
  "pendiente",
  "observado",
];

export interface EstadoMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  barClass: string;
  markerClass: string;
  ringClass: string;
  dotClass: string;
  cellClass: string;
}

export const ESTADO_META: Record<EstadoElemento, EstadoMeta> = {
  pendiente: {
    label: "Pendiente",
    shortLabel: "Pend.",
    description: "Fabricado o por despachar a obra",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
    barClass: "bg-slate-400 dark:bg-slate-500",
    markerClass: "bg-slate-600 text-white border-white",
    ringClass: "ring-slate-400/50",
    dotClass: "bg-slate-500",
    cellClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700",
  },
  en_sitio: {
    label: "En sitio",
    shortLabel: "Sitio",
    description: "Material recepcionado en piso/zona",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700",
    barClass: "bg-sky-500",
    markerClass: "bg-sky-600 text-white border-white",
    ringClass: "ring-sky-400/50",
    dotClass: "bg-sky-500",
    cellClass:
      "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800",
  },
  en_proceso: {
    label: "En proceso",
    shortLabel: "Proceso",
    description: "Montaje, sellado o regulación en curso",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700",
    barClass: "bg-amber-500",
    markerClass: "bg-amber-500 text-slate-950 border-white",
    ringClass: "ring-amber-400/50",
    dotClass: "bg-amber-500",
    cellClass:
      "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800",
  },
  instalado: {
    label: "Instalado",
    shortLabel: "Inst.",
    description: "Instalado, sellado y liberado",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700",
    barClass: "bg-emerald-500",
    markerClass: "bg-emerald-600 text-white border-white",
    ringClass: "ring-emerald-400/50",
    dotClass: "bg-emerald-500",
    cellClass:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800",
  },
  observado: {
    label: "Observado",
    shortLabel: "Obs.",
    description: "Con observación, daño o retraso reportado",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700",
    barClass: "bg-rose-500",
    markerClass: "bg-rose-600 text-white border-white",
    ringClass: "ring-rose-400/60",
    dotClass: "bg-rose-500",
    cellClass:
      "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800",
  },
};

export const PROYECTO_ESTADO_META: Record<
  EstadoProyecto,
  { label: string; badgeClass: string }
> = {
  planificacion: {
    label: "Planificación",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
  },
  en_ejecucion: {
    label: "En ejecución",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700",
  },
  pausado: {
    label: "Pausada",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700",
  },
  completado: {
    label: "Finalizada",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700",
  },
};

export const DEPARTAMENTO_SIN_ASIGNAR = "Sin asignar";

export function normalizeDepartamento(departamento?: string | null): string {
  const clean = departamento?.trim();
  return clean || DEPARTAMENTO_SIN_ASIGNAR;
}

export const TIPO_META: Record<TipoElemento, { label: string; shortLabel: string }> = {
  ventana: { label: "Ventana", shortLabel: "V" },
  mampara: { label: "Mampara", shortLabel: "M" },
  puerta: { label: "Puerta", shortLabel: "P" },
  muro_cortina: { label: "Muro cortina", shortLabel: "MC" },
  baranda: { label: "Baranda", shortLabel: "B" },
};

/** Normaliza cualquier texto de tipo de elemento al enum permitido por `public.elementos`. */
export function normalizeTipoElemento(raw?: string | null): TipoElemento {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (
    val === "ventana" ||
    val === "mampara" ||
    val === "puerta" ||
    val === "muro_cortina" ||
    val === "baranda"
  ) {
    return val;
  }
  if (val.includes("muro") || val.includes("cortina") || val.includes("fachada")) {
    return "muro_cortina";
  }
  if (val.includes("baranda") || val.includes("pasamano")) {
    return "baranda";
  }
  if (val.includes("mampara") || val.includes("corrediza")) {
    return "mampara";
  }
  if (val.includes("puerta")) {
    return "puerta";
  }
  return "ventana";
}

function getPisoSortRank(piso: string): number {
  const normalized = piso.trim().toLowerCase();
  const numMatch = normalized.match(/-?\d+/);
  const num = numMatch ? Number.parseInt(numMatch[0], 10) : 0;

  if (normalized.includes("sotano") || normalized.includes("sótano")) {
    return -1000 - Math.abs(num || 1);
  }
  if (normalized.includes("semisotano") || normalized.includes("semisótano")) {
    return -500;
  }
  if (normalized.includes("azotea") || normalized.includes("techo") || normalized.includes("cubierta")) {
    return 10000;
  }
  if (numMatch) {
    return num;
  }
  return 5000;
}

/** Ordena niveles de obra en orden arquitectónico natural (Sótanos -> Pisos -> Azotea). */
export function sortPlanosPorPiso(planos: Plano[]): Plano[] {
  return [...planos].sort((a, b) => {
    const rankA = getPisoSortRank(a.piso);
    const rankB = getPisoSortRank(b.piso);
    if (rankA !== rankB) return rankA - rankB;
    return a.piso.localeCompare(b.piso, "es", { numeric: true });
  });
}

/** Devuelve metadatos de estado con respaldo seguro ante valores nulos o desconocidos. */
export function getEstadoMeta(estado?: string | null): EstadoMeta {
  if (estado && Object.prototype.hasOwnProperty.call(ESTADO_META, estado)) {
    return ESTADO_META[estado as EstadoElemento];
  }
  return {
    ...ESTADO_META.pendiente,
    label: estado?.trim() || ESTADO_META.pendiente.label,
    shortLabel: estado?.trim() || ESTADO_META.pendiente.shortLabel,
  };
}

/** Devuelve metadatos de tipo con respaldo seguro ante valores nulos o desconocidos. */
export function getTipoMeta(
  tipo?: string | null
): { label: string; shortLabel: string } {
  if (tipo && Object.prototype.hasOwnProperty.call(TIPO_META, tipo)) {
    return TIPO_META[tipo as TipoElemento];
  }
  const clean = tipo?.trim();
  return {
    label: clean || "Elemento",
    shortLabel: clean ? clean.slice(0, 2).toUpperCase() : "EL",
  };
}

export const MOTIVOS_RETRASO_COMUNES: string[] = [
  "Vano fuera de plomo / nivel",
  "Frente de obra bloqueado por otro gremio",
  "Vidrio observado o roto en transporte",
  "Falta de perfil / accesorio de aluminio",
  "Clima / restricción de izaje",
  "Cambio de ingeniería pendiente",
];
