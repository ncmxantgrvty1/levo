import {
  DEPARTAMENTO_SIN_ASIGNAR,
  ESTADO_INCIDENCIA_META,
  ESTADO_META,
  SEVERIDAD_INCIDENCIA_META,
  TIPO_INCIDENCIA_META,
  TIPO_META,
  normalizeDepartamento,
  normalizeTipoElemento,
  type AsignacionPersonal,
  type Elemento,
  type Incidencia,
  type Personal,
  type Plano,
  type Proyecto,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

function escapeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  // UTF-8 BOM (\uFEFF) para compatibilidad directa con Excel en Windows
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function todaySlug(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportElementosCsv({
  proyectos,
  planos,
  elementos,
}: {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
}) {
  const proyectoMap = new Map(proyectos.map((p) => [p.id, p]));
  const planoMap = new Map(planos.map((pl) => [pl.id, pl]));

  const headers = [
    "Obra",
    "Nivel / Piso",
    "Departamento",
    "Codigo",
    "Tipo",
    "Estado",
    "Dimensiones",
    "Responsable",
    "Fecha Instalacion",
    "Dias Retraso",
    "Observaciones",
  ];

  const rows = elementos.map((el) => {
    const obra = proyectoMap.get(el.proyecto_id);
    const plano = el.plano_id ? planoMap.get(el.plano_id) : undefined;
    const dept = normalizeDepartamento(el.departamento) ?? DEPARTAMENTO_SIN_ASIGNAR;
    const tipo = TIPO_META[normalizeTipoElemento(el.tipo)].label;
    const estado = ESTADO_META[el.estado]?.label ?? el.estado;
    return [
      obra?.nombre ?? el.proyecto_id,
      plano?.piso ?? el.piso ?? "",
      dept,
      el.codigo,
      tipo,
      estado,
      el.dimensiones ?? "",
      el.responsable ?? "",
      el.fecha_instalacion ?? "",
      el.dias_retraso ?? 0,
      el.observaciones ?? "",
    ];
  });

  downloadCsv(`levo-elementos-${todaySlug()}.csv`, headers, rows);
}

export function exportRetrasosCsv({
  proyectos,
  planos,
  elementos,
}: {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
}) {
  const proyectoMap = new Map(proyectos.map((p) => [p.id, p]));
  const planoMap = new Map(planos.map((pl) => [pl.id, pl]));

  const retrasados = elementos
    .filter((el) => el.estado === "observado" || (el.dias_retraso ?? 0) > 0)
    .sort((a, b) => (b.dias_retraso ?? 0) - (a.dias_retraso ?? 0));

  const headers = [
    "Obra",
    "Nivel / Piso",
    "Departamento",
    "Codigo",
    "Estado",
    "Dias Retraso",
    "Responsable",
    "Fecha Compromiso / Instalacion",
    "Observaciones",
  ];

  const rows = retrasados.map((el) => {
    const obra = proyectoMap.get(el.proyecto_id);
    const plano = el.plano_id ? planoMap.get(el.plano_id) : undefined;
    return [
      obra?.nombre ?? el.proyecto_id,
      plano?.piso ?? el.piso ?? "",
      normalizeDepartamento(el.departamento) ?? DEPARTAMENTO_SIN_ASIGNAR,
      el.codigo,
      ESTADO_META[el.estado]?.label ?? el.estado,
      el.dias_retraso ?? 0,
      el.responsable ?? "Sin asignar",
      el.fecha_instalacion ?? "",
      el.observaciones ?? "",
    ];
  });

  downloadCsv(`levo-retrasos-${todaySlug()}.csv`, headers, rows);
}

export function exportIncidenciasCsv({
  proyectos,
  planos,
  elementos,
  personal,
  incidencias,
}: {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  personal: Personal[];
  incidencias: Incidencia[];
}) {
  const proyectoMap = new Map(proyectos.map((p) => [p.id, p]));
  const planoMap = new Map(planos.map((pl) => [pl.id, pl]));
  const elementoMap = new Map(elementos.map((e) => [e.id, e]));
  const personalMap = new Map(personal.map((p) => [p.id, p]));

  const headers = [
    "Obra",
    "Titulo",
    "Tipo",
    "Severidad",
    "Estado",
    "Nivel / Piso",
    "Elemento",
    "Responsable",
    "Fecha Compromiso",
    "Descripcion",
    "Fecha Registro",
  ];

  const rows = incidencias.map((inc) => {
    const obra = proyectoMap.get(inc.proyecto_id);
    const plano = inc.plano_id ? planoMap.get(inc.plano_id) : undefined;
    const el = inc.elemento_id ? elementoMap.get(inc.elemento_id) : undefined;
    const resp = inc.responsable_id
      ? personalMap.get(inc.responsable_id)
      : undefined;
    return [
      obra?.nombre ?? inc.proyecto_id,
      inc.titulo,
      TIPO_INCIDENCIA_META[inc.tipo]?.label ?? inc.tipo,
      SEVERIDAD_INCIDENCIA_META[inc.severidad]?.label ?? inc.severidad,
      ESTADO_INCIDENCIA_META[inc.estado]?.label ?? inc.estado,
      plano?.piso ?? el?.piso ?? "",
      el?.codigo ?? "",
      resp?.nombre_completo ?? "",
      inc.fecha_compromiso ?? "",
      inc.descripcion ?? "",
      inc.created_at.slice(0, 10),
    ];
  });

  downloadCsv(`levo-incidencias-${todaySlug()}.csv`, headers, rows);
}

export function exportProductividadCsv({
  elementos,
  personal,
  asignaciones,
}: {
  elementos: Elemento[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
}) {
  const grouped = new Map<string, Elemento[]>();
  for (const el of elementos) {
    const key = el.responsable?.trim() || "Sin asignar";
    const list = grouped.get(key);
    if (list) list.push(el);
    else grouped.set(key, [el]);
  }

  const headers = [
    "Responsable / Cuadrilla",
    "Total Elementos",
    "Instalados",
    "En Proceso",
    "En Sitio",
    "Observados",
    "Pendientes",
    "Avance Ponderado (%)",
    "Con Retraso u Observados",
    "Asignaciones Activas",
  ];

  const rows = Array.from(grouped.entries())
    .map(([nombre, items]) => {
      const res = calcularResumenAvance(items);
      const retrasados = items.filter(
        (e) => e.estado === "observado" || (e.dias_retraso ?? 0) > 0
      ).length;
      const lower = nombre.toLowerCase();
      const matched =
        nombre === "Sin asignar"
          ? null
          : personal.find(
              (p) =>
                (p.cuadrilla && p.cuadrilla.toLowerCase() === lower) ||
                p.nombre_completo.toLowerCase() === lower ||
                lower.includes(p.nombre_completo.toLowerCase())
            ) ?? null;
      const asigCount = matched
        ? asignaciones.filter(
            (a) => a.personal_id === matched.id && a.activo
          ).length
        : 0;

      return [
        nombre,
        res.total,
        res.instalados,
        res.enProceso,
        res.enSitio,
        res.observados,
        res.pendientes,
        res.avancePonderadoExact,
        retrasados,
        asigCount,
      ];
    })
    .sort((a, b) => Number(b[1]) - Number(a[1]));

  downloadCsv(`levo-productividad-${todaySlug()}.csv`, headers, rows);
}
