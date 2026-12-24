export type EstadoElemento =
  | "pendiente"
  | "en_sitio"
  | "en_proceso"
  | "instalado"
  | "observado";

export type TipoElemento = "ventana" | "mampara" | "puerta" | "muro_cortina";

export type TipoArchivoPlano = "pdf" | "imagen";

export type EstadoProyecto = "planificacion" | "en_ejecucion" | "pausado" | "completado";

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
  tipo: TipoElemento;
  piso: string;
  zona: string;
  dimensiones: string;
  especificacion?: string;
}

export interface ParsePlanoResponse {
  elementos: GeminiElementoSugerido[];
  resumen: string;
  modelo: string;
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
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    barClass: "bg-slate-400",
    markerClass: "bg-slate-600 text-white border-white",
    ringClass: "ring-slate-400/50",
    dotClass: "bg-slate-500",
    cellClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  en_sitio: {
    label: "En sitio",
    shortLabel: "Sitio",
    description: "Material recepcionado en piso/zona",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-300",
    barClass: "bg-sky-500",
    markerClass: "bg-sky-600 text-white border-white",
    ringClass: "ring-sky-400/50",
    dotClass: "bg-sky-500",
    cellClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  en_proceso: {
    label: "En proceso",
    shortLabel: "Proceso",
    description: "Montaje, sellado o regulación en curso",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    barClass: "bg-amber-500",
    markerClass: "bg-amber-500 text-slate-950 border-white",
    ringClass: "ring-amber-400/50",
    dotClass: "bg-amber-500",
    cellClass: "bg-amber-50 text-amber-900 border-amber-200",
  },
  instalado: {
    label: "Instalado",
    shortLabel: "Inst.",
    description: "Instalado, sellado y liberado",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
    barClass: "bg-emerald-500",
    markerClass: "bg-emerald-600 text-white border-white",
    ringClass: "ring-emerald-400/50",
    dotClass: "bg-emerald-500",
    cellClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  observado: {
    label: "Observado",
    shortLabel: "Obs.",
    description: "Con observación, daño o retraso reportado",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-300",
    barClass: "bg-rose-500",
    markerClass: "bg-rose-600 text-white border-white",
    ringClass: "ring-rose-400/60",
    dotClass: "bg-rose-500",
    cellClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
};

export const TIPO_META: Record<TipoElemento, { label: string; shortLabel: string }> = {
  ventana: { label: "Ventana", shortLabel: "V" },
  mampara: { label: "Mampara", shortLabel: "M" },
  puerta: { label: "Puerta", shortLabel: "P" },
  muro_cortina: { label: "Muro cortina", shortLabel: "MC" },
};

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
