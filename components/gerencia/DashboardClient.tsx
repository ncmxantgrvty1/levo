"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileDown,
  Filter,
  History,
  Layers,
  Loader2,
  Plus,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { NuevaObraModal } from "@/components/gerencia/NuevaObraModal";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import {
  getEstadoMeta,
  PROYECTO_ESTADO_META,
  type Cliente,
  type Elemento,
  type HistorialElemento,
  type PerfilUsuario,
  type Plano,
  type Proyecto,
} from "@/lib/types/levo";
import {
  calcularProyeccionObra,
  calcularResumenAvance,
} from "@/lib/utils/avance";
import { exportReporteGerencialPdf } from "@/lib/utils/pdf-report";

interface DashboardClientProps {
  proyectos: Proyecto[];
  planos?: Plano[];
  elementos: Elemento[];
  historial?: HistorialElemento[];
  clientes?: Cliente[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

type PeriodoFiltro = "7d" | "30d" | "90d" | "all";

const PERIODOS: Array<{ value: PeriodoFiltro; label: string; days: number | null }> = [
  { value: "7d", label: "7 días", days: 7 },
  { value: "30d", label: "30 días", days: 30 },
  { value: "90d", label: "90 días", days: 90 },
  { value: "all", label: "Todo", days: null },
];

function formatDateShort(iso?: string | null): string {
  if (!iso) return "Por definir";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function DashboardClient({
  proyectos,
  planos = [],
  elementos,
  historial = [],
  clientes = [],
  isDemoMode,
  userEmail,
  perfil,
}: DashboardClientProps) {
  const router = useRouter();
  const [referenceDate] = useState<Date>(() => new Date());
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [historialList, setHistorialList] =
    useState<HistorialElemento[]>(historial);
  const [clientesList, setClientesList] = useState<Cliente[]>(clientes);
  const [periodo, setPeriodo] = useState<PeriodoFiltro>("30d");
  const [nuevaObraOpen, setNuevaObraOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const syncFromDemo = () => {
      const state = loadDemoState();
      setProyectosList(state.proyectos);
      setPlanosList(state.planos);
      setElementosList(state.elementos);
      setHistorialList(state.historial);
      setClientesList(state.clientes);
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const proyectoMap = useMemo(
    () => new Map(proyectosList.map((p) => [p.id, p])),
    [proyectosList]
  );

  const elementoMap = useMemo(
    () => new Map(elementosList.map((e) => [e.id, e])),
    [elementosList]
  );

  // Análisis proyectado por obra
  const analisisObras = useMemo(() => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    return proyectosList.map((proyecto) => {
      const elems = elementosList.filter((e) => e.proyecto_id === proyecto.id);
      const elemIds = new Set(elems.map((e) => e.id));
      const hist = historialList.filter((h) => elemIds.has(h.elemento_id));
      const resumen = calcularResumenAvance(elems);
      const proyeccion = calcularProyeccionObra(
        proyecto,
        elems,
        hist,
        referenceDate
      );

      let diasHastaEntrega: number | null = null;
      if (proyecto.fecha_entrega_estimada) {
        const entrega = new Date(`${proyecto.fecha_entrega_estimada}T00:00:00Z`);
        const hoy = new Date(referenceDate);
        hoy.setUTCHours(0, 0, 0, 0);
        diasHastaEntrega = Math.round(
          (entrega.getTime() - hoy.getTime()) / MS_PER_DAY
        );
      }

      const observadosObra = elems.filter(
        (e) => e.estado === "observado" || e.dias_retraso > 0
      ).length;

      return {
        proyecto,
        resumen,
        proyeccion,
        diasHastaEntrega,
        observadosObra,
      };
    });
  }, [proyectosList, elementosList, historialList, referenceDate]);

  // Filtrar historial según período seleccionado
  const historialFiltrado = useMemo(() => {
    const selectedCfg = PERIODOS.find((p) => p.value === periodo);
    const sorted = [...historialList].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    if (!selectedCfg?.days) return sorted;

    const cutoffMs =
      referenceDate.getTime() - selectedCfg.days * 24 * 60 * 60 * 1000;
    return sorted.filter((h) => {
      const ts = new Date(h.created_at).getTime();
      return Number.isFinite(ts) && ts >= cutoffMs;
    });
  }, [historialList, periodo, referenceDate]);

  // KPIs ejecutivos globales
  const kpis = useMemo(() => {
    const resumenGlobal = calcularResumenAvance(elementosList);
    const obrasActivas = proyectosList.filter(
      (p) => p.estado === "en_ejecucion"
    ).length;
    const obrasPorIniciar = proyectosList.filter(
      (p) => p.estado === "planificacion"
    ).length;
    const obrasRetrasadas = analisisObras.filter(
      (a) => a.proyeccion.estadoCronograma === "retraso"
    ).length;
    const proximasAVencer = analisisObras.filter(
      (a) =>
        a.proyecto.estado !== "completado" &&
        a.diasHastaEntrega !== null &&
        a.diasHastaEntrega <= 35
    ).length;

    return {
      totalObras: proyectosList.length,
      obrasActivas,
      obrasPorIniciar,
      obrasRetrasadas,
      proximasAVencer,
      resumenGlobal,
      movimientosPeriodo: historialFiltrado.length,
    };
  }, [proyectosList, elementosList, analisisObras, historialFiltrado]);

  const obrasAtencion = useMemo(() => {
    return [...analisisObras]
      .filter(
        (a) =>
          a.proyeccion.estadoCronograma === "retraso" || a.observadosObra > 0
      )
      .sort((a, b) => {
        if (
          a.proyeccion.estadoCronograma === "retraso" &&
          b.proyeccion.estadoCronograma !== "retraso"
        ) {
          return -1;
        }
        if (
          b.proyeccion.estadoCronograma === "retraso" &&
          a.proyeccion.estadoCronograma !== "retraso"
        ) {
          return 1;
        }
        if (b.proyeccion.diasDesviacion !== a.proyeccion.diasDesviacion) {
          return b.proyeccion.diasDesviacion - a.proyeccion.diasDesviacion;
        }
        return b.observadosObra - a.observadosObra;
      });
  }, [analisisObras]);

  const proximasEntregas = useMemo(() => {
    return [...analisisObras]
      .filter((a) => a.proyecto.fecha_entrega_estimada)
      .sort((a, b) =>
        (a.proyecto.fecha_entrega_estimada ?? "").localeCompare(
          b.proyecto.fecha_entrega_estimada ?? ""
        )
      );
  }, [analisisObras]);

  function handleObraCreada(nuevaObra: Proyecto) {
    setProyectosList((prev) => [nuevaObra, ...prev]);
    setNuevaObraOpen(false);
    router.push(`/obras/${nuevaObra.id}`);
    router.refresh();
  }

  function handleExportPdf() {
    setExportingPdf(true);
    try {
      exportReporteGerencialPdf({
        empresaNombre: perfil?.empresa?.nombre ?? null,
        isDemoMode,
        proyectos: proyectosList,
        planos: planosList,
        elementos: elementosList,
        historial: historialList,
      });
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Inicio — Dashboard Ejecutivo"
      subtitle="Panorama consolidado de avance, riesgos de entrega y actividad operativa"
    >
      <div className="space-y-5">
        {/* Barra ejecutiva de acciones y filtro por período */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              <Filter className="h-3.5 w-3.5" />
              Período de actividad:
            </span>
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {PERIODOS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPeriodo(item.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    periodo === item.value
                      ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1 tabular-nums">
              {kpis.movimientosPeriodo}{" "}
              {kpis.movimientosPeriodo === 1 ? "movimiento" : "movimientos"} en
              el período
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {proyectosList.length > 0 && (
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors disabled:opacity-60"
              >
                {exportingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
                ) : (
                  <FileDown className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                )}
                Exportar Reporte Gerencial (PDF)
              </button>
            )}

            <button
              type="button"
              onClick={() => setNuevaObraOpen(true)}
              className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              + Nueva obra
            </button>

            <Link
              href="/obras"
              className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Ver portafolio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Estado vacío si la empresa aún no registra obras */}
        {proyectosList.length === 0 ? (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center shadow-xs">
            <div className="h-14 w-14 rounded-2xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 mx-auto mb-4">
              <Building2 className="h-7 w-7" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {perfil?.empresa?.nombre
                ? `Bienvenido a ${perfil.empresa.nombre}.`
                : "Bienvenido a levo."}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-lg mx-auto">
              Aún no tienes obras registradas — crea tu primera obra para
              comenzar el control de carpintería y seguimiento en obra.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setNuevaObraOpen(true)}
                className="h-11 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <Plus className="h-4 w-4" />
                + Nueva obra
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* 5 Tarjetas KPI ejecutivas clicables */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <Link
                href="/obras?estado=en_ejecucion"
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600 p-4 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Obras activas</span>
                  <Building2 className="h-4 w-4 text-sky-500" />
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                  {kpis.obrasActivas}{" "}
                  <span className="text-xs font-medium text-slate-400">
                    / {kpis.totalObras}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between">
                  <span>{kpis.obrasPorIniciar} por iniciar</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-sky-500 transition-opacity" />
                </p>
              </Link>

              <Link
                href="/obras?filtro=retrasadas"
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600 p-4 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 text-xs font-medium">
                  <span>Obras retrasadas</span>
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                </div>
                <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1.5 tabular-nums">
                  {kpis.obrasRetrasadas}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between">
                  <span>Según ritmo proyectado</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-rose-500 transition-opacity" />
                </p>
              </Link>

              <Link
                href="/obras?filtro=por_vencer"
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 p-4 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 text-xs font-medium">
                  <span>Próximas a vencer</span>
                  <CalendarClock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1.5 tabular-nums">
                  {kpis.proximasAVencer}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between">
                  <span>Entrega ≤ 35 días</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-amber-500 transition-opacity" />
                </p>
              </Link>

              <Link
                href="/obras"
                title="Instalado 100% · Observado 75% · En proceso/sitio 40% · Pendiente 0%"
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 p-4 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 text-xs font-medium">
                  <span>Avance ponderado</span>
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
                  {kpis.resumenGlobal.avancePonderadoPct}%
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between">
                  <span>{kpis.resumenGlobal.total} elementos</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-emerald-500 transition-opacity" />
                </p>
              </Link>

              <Link
                href="/seguimiento?estado=observado"
                className="col-span-2 lg:col-span-1 group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600 p-4 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-xs font-medium">
                  <span>Estado de elementos</span>
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                  {kpis.resumenGlobal.instalados}{" "}
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    inst.
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {kpis.resumenGlobal.pendientes} pend. ·{" "}
                  {kpis.resumenGlobal.observados} obs.
                </p>
              </Link>
            </div>

            {/* Paneles ejecutivos: Atención prioritaria + Próximas entregas */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Obras que requieren atención */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        Obras que requieren atención
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Desviación proyectada o elementos observados en frente
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/seguimiento?estado=retrasos"
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                  >
                    Ver incidencias
                  </Link>
                </div>

                {obrasAtencion.length === 0 ? (
                  <div className="p-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-center">
                    <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      Sin obras críticas en este momento
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {obrasAtencion.map(
                      ({ proyecto, resumen, proyeccion, observadosObra }) => (
                        <Link
                          key={proyecto.id}
                          href={`/obras/${proyecto.id}`}
                          className="block p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-sky-400 dark:hover:border-sky-600 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                                {proyecto.codigo}
                              </span>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {proyecto.nombre}
                              </h3>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {proyeccion.estadoCronograma === "retraso" && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 tabular-nums">
                                  +{proyeccion.diasDesviacion}d retraso
                                </span>
                              )}
                              {observadosObra > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 tabular-nums">
                                  {observadosObra} obs/ret
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>
                              Avance ponderado:{" "}
                              <strong className="text-slate-800 dark:text-slate-200">
                                {resumen.avancePonderadoPct}%
                              </strong>{" "}
                              (plan hoy {proyeccion.avancePlanificadoHoyPct}%)
                            </span>
                            <span className="text-sky-600 dark:text-sky-400 font-semibold inline-flex items-center gap-0.5">
                              Abrir
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      )
                    )}
                  </div>
                )}
              </section>

              {/* Próximas fechas de entrega */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
                      <CalendarClock className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        Próximas fechas de entrega
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Entrega contractual vs. fecha proyectada al 100%
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/obras"
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                  >
                    Ver todas
                  </Link>
                </div>

                {proximasEntregas.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    No hay fechas de entrega estimadas configuradas.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {proximasEntregas.map(
                      ({
                        proyecto,
                        resumen,
                        proyeccion,
                        diasHastaEntrega,
                      }) => {
                        const estadoMeta =
                          PROYECTO_ESTADO_META[proyecto.estado] ??
                          PROYECTO_ESTADO_META.en_ejecucion;
                        return (
                          <Link
                            key={proyecto.id}
                            href={`/obras/${proyecto.id}`}
                            className="block p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-sky-400 dark:hover:border-sky-600 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                                    {proyecto.codigo}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${estadoMeta.badgeClass}`}
                                  >
                                    {estadoMeta.label}
                                  </span>
                                </div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                                  {proyecto.nombre}
                                </h3>
                              </div>

                              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                                {resumen.avancePonderadoPct}%
                              </span>
                            </div>

                            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                              <div className="text-slate-600 dark:text-slate-300">
                                <span className="text-slate-400">
                                  Contractual:{" "}
                                </span>
                                <strong className="tabular-nums">
                                  {formatDateShort(
                                    proyecto.fecha_entrega_estimada
                                  )}
                                </strong>
                                {diasHastaEntrega !== null && (
                                  <span className="ml-1 text-slate-400">
                                    ({diasHastaEntrega >= 0
                                      ? `en ${diasHastaEntrega}d`
                                      : `vencida ${Math.abs(diasHastaEntrega)}d`})
                                  </span>
                                )}
                              </div>
                              <div className="text-right">
                                <span className="text-slate-400">Proy.: </span>
                                <strong
                                  className={
                                    proyeccion.estadoCronograma === "retraso"
                                      ? "text-rose-600 dark:text-rose-400"
                                      : "text-emerald-600 dark:text-emerald-400"
                                  }
                                >
                                  {formatDateShort(
                                    proyeccion.fechaProyectadaIso
                                  )}
                                </strong>
                              </div>
                            </div>
                          </Link>
                        );
                      }
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Actividad reciente real desde historial_elementos */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Actividad reciente en obra
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Últimos registros de avance, liberaciones y observaciones
                      (según período seleccionado)
                    </p>
                  </div>
                </div>
                <Link
                  href="/seguimiento"
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Ir a Seguimiento completo
                </Link>
              </div>

              {historialFiltrado.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  No hay movimientos registrados en el período seleccionado.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {historialFiltrado.slice(0, 10).map((h) => {
                    const elem = elementoMap.get(h.elemento_id);
                    const obra = elem
                      ? proyectoMap.get(elem.proyecto_id)
                      : undefined;
                    const nuevoMeta = getEstadoMeta(h.estado_nuevo);
                    const anteriorMeta = h.estado_anterior
                      ? getEstadoMeta(h.estado_anterior)
                      : null;

                    return (
                      <div
                        key={h.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {elem ? (
                              <Link
                                href={`/obras/${elem.proyecto_id}?elemento=${elem.id}`}
                                className="font-bold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                              >
                                {elem.codigo}
                              </Link>
                            ) : (
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                Elemento
                              </span>
                            )}
                            {obra && (
                              <span className="text-slate-500 dark:text-slate-400">
                                · {obra.nombre}
                              </span>
                            )}
                            {anteriorMeta && (
                              <span className="text-[11px] text-slate-400">
                                {anteriorMeta.shortLabel} →
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${nuevoMeta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${nuevoMeta.dotClass}`}
                              />
                              {nuevoMeta.label}
                            </span>
                          </div>
                          {h.comentario && (
                            <p className="text-slate-600 dark:text-slate-300 truncate">
                              {h.comentario}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-slate-400 shrink-0">
                          {h.usuario_email && (
                            <span className="truncate max-w-[160px]">
                              {h.usuario_email}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {new Date(h.created_at).toLocaleDateString("es-PE", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <NuevaObraModal
        isOpen={nuevaObraOpen}
        isDemoMode={isDemoMode}
        clientes={clientesList}
        onClose={() => setNuevaObraOpen(false)}
        onCreated={handleObraCreada}
      />
    </AppShell>
  );
}
