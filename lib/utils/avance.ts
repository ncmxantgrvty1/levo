import type { Elemento, HistorialElemento, Proyecto } from "@/lib/types/levo";

export interface ResumenAvance {
  total: number;
  instalados: number;
  enProceso: number;
  enSitio: number;
  enProcesoTotal: number;
  observados: number;
  pendientes: number;
  avancePonderadoPct: number;
  avancePonderadoExact: number;
}

export interface PuntoCurvaAvance {
  fechaIso: string;
  label: string;
  planificado: number | null;
  real: number | null;
  proyeccion: number | null;
}

export interface ProyeccionObra {
  fechaInicioIso: string;
  fechaEntregaIso: string;
  fechaCorteIso: string;
  fechaProyectadaIso: string | null;
  avanceActualPct: number;
  avancePlanificadoHoyPct: number;
  velocidadDiariaPct: number;
  /** Positivo = días de retraso proyectado; 0 o negativo = en plazo / adelantada */
  diasDesviacion: number;
  estadoCronograma: "completada" | "en_plazo" | "retraso" | "sin_datos";
  serie: PuntoCurvaAvance[];
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Peso ponderado por estado del elemento:
 * - instalado / aprobado: 1.0 (100%)
 * - observado: 0.75 (75%)
 * - en_proceso / en_sitio / intermedios: 0.40 (40%)
 * - pendiente: 0.0 (0%)
 */
export function getPesoEstado(estado?: string | null): number {
  const normalized = String(estado ?? "").trim().toLowerCase();
  if (normalized === "instalado" || normalized === "aprobado") return 1.0;
  if (normalized === "observado") return 0.75;
  if (
    normalized === "en_proceso" ||
    normalized === "en_sitio" ||
    normalized === "en_fabricacion" ||
    normalized === "en_transito"
  ) {
    return 0.4;
  }
  return 0.0;
}

/** Calcula los contadores y el % de avance ponderado de un conjunto de elementos. */
export function calcularResumenAvance(elementos: Elemento[]): ResumenAvance {
  const total = elementos.length;
  let instalados = 0;
  let enProceso = 0;
  let enSitio = 0;
  let observados = 0;
  let pendientes = 0;
  let sumaPonderada = 0;

  for (const el of elementos) {
    const peso = getPesoEstado(el.estado);
    sumaPonderada += peso;

    if (el.estado === "instalado") {
      instalados += 1;
    } else if (el.estado === "observado") {
      observados += 1;
    } else if (el.estado === "en_proceso") {
      enProceso += 1;
    } else if (el.estado === "en_sitio") {
      enSitio += 1;
    } else {
      pendientes += 1;
    }
  }

  const avancePonderadoExact = total > 0 ? (sumaPonderada / total) * 100 : 0;

  return {
    total,
    instalados,
    enProceso,
    enSitio,
    enProcesoTotal: enProceso + enSitio,
    observados,
    pendientes,
    avancePonderadoPct: Math.round(avancePonderadoExact),
    avancePonderadoExact: Number(avancePonderadoExact.toFixed(1)),
  };
}

function toDayStart(dateInput: string | Date): Date {
  const d =
    typeof dateInput === "string"
      ? new Date(
          dateInput.length === 10 ? `${dateInput}T00:00:00Z` : dateInput
        )
      : new Date(dateInput.getTime());
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCHours(0, 0, 0, 0);
    return fallback;
  }
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * MS_PER_DAY);
}

function diffDays(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

function formatShortLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * Construye la curva de Avance Planificado vs. Real y Proyección de Término
 * usando los estados actuales, historial_elementos y fechas de proyecto.
 */
export function calcularProyeccionObra(
  proyecto: Proyecto,
  elementos: Elemento[],
  historial: HistorialElemento[] = [],
  referenceDate?: Date
): ProyeccionObra {
  const today = toDayStart(referenceDate ?? new Date());
  const todayIso = toIsoDate(today);

  const fallbackInicio = addDays(today, -60);
  const fechaInicio = proyecto.fecha_inicio
    ? toDayStart(proyecto.fecha_inicio)
    : fallbackInicio;
  const rawEntrega = proyecto.fecha_entrega_estimada
    ? toDayStart(proyecto.fecha_entrega_estimada)
    : addDays(fechaInicio, 120);
  const fechaEntrega =
    rawEntrega.getTime() > fechaInicio.getTime()
      ? rawEntrega
      : addDays(fechaInicio, 60);

  const fechaInicioIso = toIsoDate(fechaInicio);
  const fechaEntregaIso = toIsoDate(fechaEntrega);

  const resumenActual = calcularResumenAvance(elementos);
  const avanceActualPct = resumenActual.avancePonderadoExact;

  if (elementos.length === 0) {
    return {
      fechaInicioIso,
      fechaEntregaIso,
      fechaCorteIso: todayIso,
      fechaProyectadaIso: null,
      avanceActualPct: 0,
      avancePlanificadoHoyPct: 0,
      velocidadDiariaPct: 0,
      diasDesviacion: 0,
      estadoCronograma: "sin_datos",
      serie: [],
    };
  }

  // Reconstruir eventos de cambio de peso por elemento para calcular evolución acumulada
  const eventsByDate = new Map<string, Array<{ elementoId: string; peso: number }>>();
  const histByElemento = new Map<string, HistorialElemento[]>();

  for (const h of historial) {
    const list = histByElemento.get(h.elemento_id);
    if (list) list.push(h);
    else histByElemento.set(h.elemento_id, [h]);
  }

  for (const el of elementos) {
    const elHist = (histByElemento.get(el.id) ?? []).slice().sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    );

    if (elHist.length > 0) {
      for (const h of elHist) {
        const day = toIsoDate(toDayStart(h.created_at));
        const clampedDay =
          day < fechaInicioIso
            ? fechaInicioIso
            : day > todayIso
            ? todayIso
            : day;
        const arr = eventsByDate.get(clampedDay) ?? [];
        arr.push({ elementoId: el.id, peso: getPesoEstado(h.estado_nuevo) });
        eventsByDate.set(clampedDay, arr);
      }
      // Garantizar que el último punto hasta hoy refleje el estado actual del elemento
      const lastHist = elHist[elHist.length - 1];
      if (lastHist.estado_nuevo !== el.estado) {
        const day = toIsoDate(toDayStart(el.updated_at));
        const clampedDay =
          day < fechaInicioIso
            ? fechaInicioIso
            : day > todayIso
            ? todayIso
            : day;
        const arr = eventsByDate.get(clampedDay) ?? [];
        arr.push({ elementoId: el.id, peso: getPesoEstado(el.estado) });
        eventsByDate.set(clampedDay, arr);
      }
    } else if (getPesoEstado(el.estado) > 0) {
      const refIso =
        el.estado === "instalado" && el.fecha_instalacion
          ? el.fecha_instalacion
          : el.updated_at;
      const day = toIsoDate(toDayStart(refIso));
      const clampedDay =
        day < fechaInicioIso
          ? fechaInicioIso
          : day > todayIso
          ? todayIso
          : day;
      const arr = eventsByDate.get(clampedDay) ?? [];
      arr.push({ elementoId: el.id, peso: getPesoEstado(el.estado) });
      eventsByDate.set(clampedDay, arr);
    }
  }

  // Calcular velocidad diaria promedio desde fechaInicio hasta hoy
  const diasTranscurridos = Math.max(1, diffDays(fechaInicio, today));
  const totalDiasPlan = Math.max(1, diffDays(fechaInicio, fechaEntrega));

  const avancePlanificadoHoyPct = Number(
    Math.min(
      100,
      Math.max(0, (diffDays(fechaInicio, today) / totalDiasPlan) * 100)
    ).toFixed(1)
  );

  const velocidadDiariaPct =
    avanceActualPct > 0 ? avanceActualPct / diasTranscurridos : 0;

  let fechaProyectada: Date | null = null;
  let diasDesviacion = 0;
  let estadoCronograma: ProyeccionObra["estadoCronograma"] = "en_plazo";

  if (avanceActualPct >= 99.9) {
    fechaProyectada = today;
    diasDesviacion = diffDays(fechaEntrega, today);
    estadoCronograma = "completada";
  } else if (velocidadDiariaPct > 0) {
    const diasRestantes = Math.ceil(
      (100 - avanceActualPct) / velocidadDiariaPct
    );
    // Tope de seguridad de 730 días para no desbordar la gráfica
    const cappedDias = Math.min(730, Math.max(1, diasRestantes));
    fechaProyectada = addDays(today, cappedDias);
    diasDesviacion = diffDays(fechaEntrega, fechaProyectada);
    estadoCronograma = diasDesviacion > 0 ? "retraso" : "en_plazo";
  } else {
    estadoCronograma =
      today.getTime() > fechaEntrega.getTime() ? "retraso" : "sin_datos";
    diasDesviacion = Math.max(0, diffDays(fechaEntrega, today));
  }

  const fechaProyectadaIso = fechaProyectada
    ? toIsoDate(fechaProyectada)
    : null;

  // Horizonte máximo del eje X: mayor entre entrega contractual, hoy y fecha proyectada
  const maxDate = new Date(
    Math.max(
      fechaEntrega.getTime(),
      today.getTime(),
      fechaProyectada ? fechaProyectada.getTime() : today.getTime()
    )
  );

  // Construir puntos muestreados cada ~7 días + fechas clave (inicio, hoy, entrega, proyectada)
  const totalSpanDays = Math.max(7, diffDays(fechaInicio, maxDate));
  const stepDays = Math.max(5, Math.ceil(totalSpanDays / 18));

  const keyDates = new Set<string>([
    fechaInicioIso,
    todayIso,
    fechaEntregaIso,
  ]);
  if (fechaProyectadaIso) keyDates.add(fechaProyectadaIso);

  for (let offset = 0; offset <= totalSpanDays; offset += stepDays) {
    keyDates.add(toIsoDate(addDays(fechaInicio, offset)));
  }

  const sortedDates = Array.from(keyDates).sort();
  const sortedEventDays = Array.from(eventsByDate.keys()).sort();

  const currentWeights = new Map<string, number>();
  let eventCursor = 0;

  const serie: PuntoCurvaAvance[] = sortedDates.map((iso) => {
    const d = toDayStart(iso);

    // Aplicar eventos acumulados hasta `iso` (inclusive)
    while (
      eventCursor < sortedEventDays.length &&
      sortedEventDays[eventCursor] <= iso
    ) {
      const evList = eventsByDate.get(sortedEventDays[eventCursor]) ?? [];
      for (const ev of evList) {
        currentWeights.set(ev.elementoId, ev.peso);
      }
      eventCursor += 1;
    }

    // Planificado
    let planificado: number | null = null;
    if (d.getTime() <= fechaEntrega.getTime()) {
      const pct = Math.max(
        0,
        Math.min(100, (diffDays(fechaInicio, d) / totalDiasPlan) * 100)
      );
      planificado = Number(pct.toFixed(1));
    } else {
      planificado = 100;
    }

    // Real (hasta hoy)
    let real: number | null = null;
    if (iso <= todayIso) {
      if (iso === todayIso) {
        real = avanceActualPct;
      } else {
        let sum = 0;
        for (const w of currentWeights.values()) {
          sum += w;
        }
        real = Number(((sum / elementos.length) * 100).toFixed(1));
      }
    }

    // Proyección (desde hoy hasta fechaProyectada)
    let proyeccion: number | null = null;
    if (iso >= todayIso && fechaProyectada && fechaProyectadaIso) {
      if (iso === todayIso) {
        proyeccion = avanceActualPct;
      } else if (iso <= fechaProyectadaIso) {
        const projSpan = Math.max(1, diffDays(today, fechaProyectada));
        const pct =
          avanceActualPct +
          ((100 - avanceActualPct) * diffDays(today, d)) / projSpan;
        proyeccion = Number(Math.min(100, pct).toFixed(1));
      }
    }

    return {
      fechaIso: iso,
      label: formatShortLabel(iso),
      planificado,
      real,
      proyeccion,
    };
  });

  return {
    fechaInicioIso,
    fechaEntregaIso,
    fechaCorteIso: todayIso,
    fechaProyectadaIso,
    avanceActualPct,
    avancePlanificadoHoyPct,
    velocidadDiariaPct: Number(velocidadDiariaPct.toFixed(2)),
    diasDesviacion,
    estadoCronograma,
    serie,
  };
}
