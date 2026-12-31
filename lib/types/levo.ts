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
  ruc?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  email_contacto?: string | null;
}

export interface PerfilUsuario {
  id?: string;
  nombre_completo: string | null;
  rol: string | null;
  empresa: EmpresaInfo | null;
}

export interface EmpresaUsuarioPerfil {
  id: string;
  nombre_completo: string | null;
  rol: string | null;
  email?: string | null;
  created_at?: string | null;
}

export interface Proyecto {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string;
  cliente: string;
  cliente_id?: string | null;
  imagen_url?: string | null;
  estado: EstadoProyecto;
  fecha_inicio: string | null;
  fecha_entrega_estimada: string | null;
  created_at: string;
  updated_at: string;
}

export type TipoPersonaCliente = "empresa" | "persona";
export type TipoDocumentoCliente = "RUC" | "DNI" | "CE" | "PASAPORTE";
export type ClasificacionCliente =
  | "constructora"
  | "inmobiliaria"
  | "arquitectura"
  | "particular"
  | "corporativo"
  | "otro";
export type EstadoCliente = "activo" | "inactivo" | "prospecto";

export interface Cliente {
  id: string;
  empresa_id?: string;
  tipo_persona: TipoPersonaCliente;
  razon_social: string;
  nombre_comercial: string | null;
  tipo_documento: TipoDocumentoCliente;
  numero_documento: string;
  clasificacion: ClasificacionCliente;
  origen: string | null;
  estado: EstadoCliente;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  notas: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClienteContacto {
  id: string;
  empresa_id?: string;
  cliente_id: string;
  nombre: string;
  cargo: string | null;
  telefono: string | null;
  email: string | null;
  es_principal: boolean;
  created_at: string;
}

export type VinculoPersonal = "interno" | "externo";
export type AreaPersonal =
  | "gerencia"
  | "administracion"
  | "ingenieria_supervision"
  | "produccion"
  | "instalacion"
  | "servicio_externo";

export interface Personal {
  id: string;
  empresa_id?: string;
  perfil_id: string | null;
  nombre_completo: string;
  documento: string | null;
  vinculo: VinculoPersonal;
  area: AreaPersonal;
  cuadrilla: string | null;
  especialidad: string | null;
  telefono: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface AsignacionPersonal {
  id: string;
  empresa_id?: string;
  personal_id: string;
  proyecto_id: string;
  plano_id: string | null;
  departamento: string | null;
  rol_en_obra: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  activo: boolean;
  created_at: string;
}

export interface PerfilDisponible {
  id: string;
  nombre_completo: string | null;
  rol: string | null;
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

export interface PlanoVersion {
  id: string;
  empresa_id?: string;
  plano_id: string;
  version: number;
  archivo_url: string;
  nombre_archivo: string | null;
  motivo_cambio: string | null;
  created_by?: string | null;
  created_at: string;
}

export type TipoIncidencia =
  | "observacion"
  | "dano_vidrio"
  | "error_medida"
  | "falta_material"
  | "retraso"
  | "reposicion"
  | "otro";

export type SeveridadIncidencia = "baja" | "media" | "alta" | "critica";

export type EstadoIncidencia =
  | "abierta"
  | "en_gestion"
  | "resuelta"
  | "cerrada";

export interface Incidencia {
  id: string;
  empresa_id?: string;
  proyecto_id: string;
  plano_id: string | null;
  elemento_id: string | null;
  tipo: TipoIncidencia;
  severidad: SeveridadIncidencia;
  estado: EstadoIncidencia;
  titulo: string;
  descripcion: string | null;
  responsable_id: string | null;
  evidencia_url: string | null;
  fecha_compromiso: string | null;
  created_by?: string | null;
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

export function inferTipologiaDepartamento(
  departamento?: string | null
): string {
  const clean = departamento?.trim();
  if (!clean || clean.toLowerCase() === "sin asignar") {
    return DEPARTAMENTO_SIN_ASIGNAR;
  }
  const match = clean.match(
    /(?:^|\b)(?:dpto\.?|depto\.?|departamento)?\s*(\d{2,4})(?:\b|$)/i
  );
  if (match && match[1]) {
    const digits = match[1];
    const suffix = digits.length >= 2 ? digits.slice(-2) : digits.padStart(2, "0");
    return `X${suffix}`;
  }
  return clean;
}

export const TIPOLOGIAS_SUGERIDAS = [
  "X01",
  "X02",
  "X03",
  "X04",
  "Áreas Comunes",
  "Fachada",
  "Lobby",
] as const;

export function getPisoSortRank(piso: string): number {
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

export const CLASIFICACION_CLIENTE_META: Record<
  ClasificacionCliente,
  { label: string }
> = {
  constructora: { label: "Constructora" },
  inmobiliaria: { label: "Inmobiliaria" },
  arquitectura: { label: "Estudio de Arquitectura" },
  particular: { label: "Particular" },
  corporativo: { label: "Corporativo" },
  otro: { label: "Otro" },
};

export const ESTADO_CLIENTE_META: Record<
  EstadoCliente,
  { label: string; badgeClass: string }
> = {
  activo: {
    label: "Activo",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700",
  },
  prospecto: {
    label: "Prospecto",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700",
  },
  inactivo: {
    label: "Inactivo",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
  },
};

export const AREA_PERSONAL_META: Record<
  AreaPersonal,
  { label: string; badgeClass: string }
> = {
  gerencia: {
    label: "Gerencia",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-300 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-700",
  },
  administracion: {
    label: "Administración",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
  },
  ingenieria_supervision: {
    label: "Ingeniería / Supervisión",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700",
  },
  produccion: {
    label: "Producción / Planta",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700",
  },
  instalacion: {
    label: "Instalación en Obra",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700",
  },
  servicio_externo: {
    label: "Servicio Externo",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-300 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-700",
  },
};

export const VINCULO_PERSONAL_META: Record<
  VinculoPersonal,
  { label: string; badgeClass: string }
> = {
  interno: {
    label: "Interno",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800",
  },
  externo: {
    label: "Externo / Subcontrata",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
  },
};

export const TIPO_INCIDENCIA_META: Record<
  TipoIncidencia,
  { label: string }
> = {
  observacion: { label: "Observación en obra" },
  dano_vidrio: { label: "Daño / rotura de vidrio" },
  error_medida: { label: "Error de medida / vano" },
  falta_material: { label: "Falta de material / accesorio" },
  retraso: { label: "Retraso de frente" },
  reposicion: { label: "Reposición" },
  otro: { label: "Otro" },
};

export const SEVERIDAD_INCIDENCIA_META: Record<
  SeveridadIncidencia,
  { label: string; badgeClass: string }
> = {
  baja: {
    label: "Baja",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
  },
  media: {
    label: "Media",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700",
  },
  alta: {
    label: "Alta",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700",
  },
  critica: {
    label: "Crítica",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700",
  },
};

export const ESTADO_INCIDENCIA_META: Record<
  EstadoIncidencia,
  { label: string; badgeClass: string }
> = {
  abierta: {
    label: "Abierta",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700",
  },
  en_gestion: {
    label: "En gestión",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700",
  },
  resuelta: {
    label: "Resuelta",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700",
  },
  cerrada: {
    label: "Cerrada",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
  },
};
