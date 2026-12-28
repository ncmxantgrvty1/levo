"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  Layers,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CargaResponsable } from "@/components/gerencia/CargaResponsable";
import { EstadoProgressBar } from "@/components/gerencia/EstadoProgressBar";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import {
  DEPARTAMENTO_SIN_ASIGNAR,
  PROYECTO_ESTADO_META,
  normalizeDepartamento,
  sortPlanosPorPiso,
  type AsignacionPersonal,
  type Elemento,
  type HistorialElemento,
  type Incidencia,
  type PerfilUsuario,
  type Personal,
  type Plano,
  type Proyecto,
} from "@/lib/types/levo";
import {
  calcularProyeccionObra,
  calcularResumenAvance,
} from "@/lib/utils/avance";
import {
  exportElementosCsv,
  exportIncidenciasCsv,
  exportProductividadCsv,
  exportRetrasosCsv,
} from "@/lib/utils/csv-export";
import { exportReporteGerencialPdf } from "@/lib/utils/pdf-report";

interface ReportesClientProps {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  incidencias: Incidencia[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

type ReporteTab = "obras" | "niveles_deptos" | "productividad";

export function ReportesClient({
  proyectos,
  planos,
  elementos,
  historial,
  personal,
  asignaciones,
  incidencias,
  isDemoMode,
  userEmail,
  perfil,
}: ReportesClientProps) {
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [historialList, setHistorialList] =
    useState<HistorialElemento[]>(historial);
  const [personalList, setPersonalList] = useState<Personal[]>(personal);
  const [asignacionesList, setAsignacionesList] =
    useState<AsignacionPersonal[]>(asignaciones);
  const [incidenciasList, setIncidenciasList] =
    useState<Incidencia[]>(incidencias);

  const [selectedProyectoId, setSelectedProyectoId] = useState<string>("todos");
  const [activeTab, setActiveTab] = useState<ReporteTab>("obras");
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const sync = () => {
      const state = loadDemoState();
      setProyectosList(state.proyectos);
      setPlanosList(state.planos);
      setElementosList(state.elementos);
      setHistorialList(state.historial);
      setPersonalList(state.personal);
      setAsignacionesList(state.asignaciones);
      setIncidenciasList(state.incidencias);
    };

    sync();
    window.addEventListener(DEMO_UPDATED_EVENT, sync);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, sync);
  }, [isDemoMode]);

  const proyectosFiltrados = useMemo(
    () =>
      selectedProyectoId === "todos"
        ? proyectosList
        : proyectosList.filter((p) => p.id === selectedProyectoId),
    [proyectosList, selectedProyectoId]
  );

  const planosFiltrados = useMemo(
    () =>
      selectedProyectoId === "todos"
        ? planosList
        : planosList.filter((pl) => pl.proyecto_id === selectedProyectoId),
    [planosList, selectedProyectoId]
  );

  const elementosFiltrados = useMemo(
    () =>
      selectedProyectoId === "todos"
        ? elementosList
        : elementosList.filter((el) => el.proyecto_id === selectedProyectoId),
    [elementosList, selectedProyectoId]
  );

  const incidenciasFiltradas = useMemo(
    () =>
      selectedProyectoId === "todos"
        ? incidenciasList
        : incidenciasList.filter((i) => i.proyecto_id === selectedProyectoId),
    [incidenciasList, selectedProyectoId]
  );

  const resumenGlobal = useMemo(
    () => calcularResumenAvance(elementosFiltrados),
    [elementosFiltrados]
  );

  const cumplimientoPorObra = useMemo(() => {
    return proyectosFiltrados.map((obra) => {
      const els = elementosList.filter((e) => e.proyecto_id === obra.id);
      const hist = historialList.filter((h) =>
        els.some((e) => e.id === h.elemento_id)
      );
      const resumen = calcularResumenAvance(els);
      const proyeccion = calcularProyeccionObra(obra, els, hist);
      const incidenciasAbiertas = incidenciasList.filter(
        (i) =>
          i.proyecto_id === obra.id &&
          (i.estado === "abierta" || i.estado === "en_gestion")
      ).length;

      return {
        obra,
        resumen,
        proyeccion,
        incidenciasAbiertas,
      };
    });
  }, [proyectosFiltrados, elementosList, historialList, incidenciasList]);

  const obrasEnPlazoCount = useMemo(
    () =>
      cumplimientoPorObra.filter(
        (o) =>
          o.proyeccion.estadoCronograma === "en_plazo" ||
          o.proyeccion.estadoCronograma === "completada"
      ).length,
    [cumplimientoPorObra]
  );

  const obrasConRetrasoCount = useMemo(
    () =>
      cumplimientoPorObra.filter(
        (o) => o.proyeccion.estadoCronograma === "retraso"
      ).length,
    [cumplimientoPorObra]
  );

  const avancePorNivel = useMemo(() => {
    const planoMap = new Map(planosFiltrados.map((p) => [p.id, p]));
    const proyectoMap = new Map(proyectosList.map((p) => [p.id, p]));
    const groups = new Map<
      string,
      {
        key: string;
        obraNombre: string;
        piso: string;
        elementos: Elemento[];
      }
    >();

    const sortedPlanos = sortPlanosPorPiso(planosFiltrados);
    for (const pl of sortedPlanos) {
      const obra = proyectoMap.get(pl.proyecto_id);
      const key = `${pl.proyecto_id}::${pl.piso}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          obraNombre: obra?.nombre ?? "Obra",
          piso: pl.piso,
          elementos: [],
        });
      }
    }

    for (const el of elementosFiltrados) {
      const pl = el.plano_id ? planoMap.get(el.plano_id) : undefined;
      const piso = pl?.piso ?? el.piso ?? "Sin nivel";
      const obra = proyectoMap.get(el.proyecto_id);
      const key = `${el.proyecto_id}::${piso}`;
      const existing = groups.get(key);
      if (existing) {
        existing.elementos.push(el);
      } else {
        groups.set(key, {
          key,
          obraNombre: obra?.nombre ?? "Obra",
          piso,
          elementos: [el],
        });
      }
    }

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        resumen: calcularResumenAvance(g.elementos),
      }))
      .filter((g) => g.resumen.total > 0);
  }, [planosFiltrados, elementosFiltrados, proyectosList]);

  const avancePorDepartamento = useMemo(() => {
    const groups = new Map<string, Elemento[]>();
    for (const el of elementosFiltrados) {
      const dept =
        normalizeDepartamento(el.departamento) ?? DEPARTAMENTO_SIN_ASIGNAR;
      const list = groups.get(dept);
      if (list) list.push(el);
      else groups.set(dept, [el]);
    }

    return Array.from(groups.entries())
      .map(([departamento, items]) => ({
        departamento,
        resumen: calcularResumenAvance(items),
      }))
      .sort((a, b) => b.resumen.total - a.resumen.total);
  }, [elementosFiltrados]);

  function handleExportPdf() {
    setExportingPdf(true);
    try {
      exportReporteGerencialPdf({
        empresaNombre: perfil?.empresa?.nombre ?? null,
        isDemoMode,
        proyectos: proyectosFiltrados,
        planos: planosFiltrados,
        elementos: elementosFiltrados,
        historial: historialList,
      });
    } finally {
      setExportingPdf(false);
    }
  }

  const incidenciasAbiertas = incidenciasFiltradas.filter(
    (i) => i.estado === "abierta" || i.estado === "en_gestion"
  ).length;

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Reportes Avanzados"
      subtitle="Centro de inteligencia gerencial, cumplimiento de fechas y exportación CSV / PDF"
    >
      <div className="space-y-4">
        {/* Barra superior de filtro y exportación */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Alcance:
            </label>
            <select
              value={selectedProyectoId}
              onChange={(e) => setSelectedProyectoId(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="todos">
                Todas las obras ({proyectosList.length})
              </option>
              {proyectosList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportElementosCsv({
                  proyectos: proyectosFiltrados,
                  planos: planosFiltrados,
                  elementos: elementosFiltrados,
                })
              }
              disabled={elementosFiltrados.length === 0}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              CSV Elementos
            </button>

            <button
              type="button"
              onClick={() =>
                exportRetrasosCsv({
                  proyectos: proyectosFiltrados,
                  planos: planosFiltrados,
                  elementos: elementosFiltrados,
                })
              }
              disabled={elementosFiltrados.length === 0}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              CSV Retrasos
            </button>

            <button
              type="button"
              onClick={() =>
                exportIncidenciasCsv({
                  proyectos: proyectosFiltrados,
                  planos: planosFiltrados,
                  elementos: elementosFiltrados,
                  personal: personalList,
                  incidencias: incidenciasFiltradas,
                })
              }
              disabled={incidenciasFiltradas.length === 0}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              CSV Incidencias
            </button>

            <button
              type="button"
              onClick={() =>
                exportProductividadCsv({
                  elementos: elementosFiltrados,
                  personal: personalList,
                  asignaciones: asignacionesList,
                })
              }
              disabled={elementosFiltrados.length === 0}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              CSV Productividad
            </button>

            <button
              type="button"
              disabled={exportingPdf || proyectosFiltrados.length === 0}
              onClick={handleExportPdf}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              PDF Gerencial
            </button>
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Avance Ponderado</span>
              <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {resumenGlobal.avancePonderadoPct}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {resumenGlobal.instalados} de {resumenGlobal.total} instalados
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Cumplimiento de Fechas</span>
              <CalendarCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {obrasEnPlazoCount}/{cumplimientoPorObra.length}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {obrasConRetrasoCount > 0
                ? `${obrasConRetrasoCount} obra(s) con desviación`
                : "Todas las obras en plazo"}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Observados / Retrasos</span>
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {
                elementosFiltrados.filter(
                  (e) => e.estado === "observado" || (e.dias_retraso ?? 0) > 0
                ).length
              }
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Elementos que requieren atención
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Incidencias Activas</span>
              <CheckCircle2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {incidenciasAbiertas}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              De {incidenciasFiltradas.length} registradas
            </p>
          </div>
        </div>

        <EstadoProgressBar elementos={elementosFiltrados} />

        {/* Tabs analíticos */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            {
              key: "obras" as const,
              label: "Avance por Obra y Cumplimiento",
              icon: Building2,
            },
            {
              key: "niveles_deptos" as const,
              label: "Por Nivel y Departamento",
              icon: Layers,
            },
            {
              key: "productividad" as const,
              label: "Productividad por Cuadrilla",
              icon: BarChart3,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-slate-900 dark:bg-sky-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === "obras" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
            <div className="mb-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Cumplimiento de fechas y avance ponderado por obra
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparativa entre avance real ponderado, curva planificada a la
                fecha y días de desviación proyectada
              </p>
            </div>

            {cumplimientoPorObra.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No hay obras para mostrar.
              </p>
            ) : (
              <div className="w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full min-w-[720px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 py-2.5 px-3 font-semibold border-r border-slate-200 dark:border-slate-700">
                        Obra
                      </th>
                      <th className="py-2.5 px-3 font-semibold">Estado</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Real
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Planificado
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        Desviación
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        Entrega / Proyección
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Incidencias
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold">
                        Detalle
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cumplimientoPorObra.map(
                      ({ obra, resumen, proyeccion, incidenciasAbiertas }) => {
                        const estadoMeta = PROYECTO_ESTADO_META[obra.estado];
                        const desv = proyeccion.diasDesviacion;
                        const desvBadge =
                          proyeccion.estadoCronograma === "completada"
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                            : desv > 0
                              ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                              : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";

                        return (
                          <tr
                            key={obra.id}
                            className="group bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {obra.nombre}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {resumen.instalados}/{resumen.total} elementos
                              </p>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${estadoMeta.badgeClass}`}
                              >
                                {estadoMeta.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                              {proyeccion.avanceActualPct}%
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                              {proyeccion.avancePlanificadoHoyPct}%
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums ${desvBadge}`}
                              >
                                {proyeccion.estadoCronograma === "completada"
                                  ? "Completada"
                                  : desv > 0
                                    ? `+${desv} días`
                                    : desv < 0
                                      ? `${desv} días`
                                      : "En plazo"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                              <span>{proyeccion.fechaEntregaIso}</span>
                              {proyeccion.fechaProyectadaIso && (
                                <span className="block text-[11px] text-slate-400">
                                  Est.: {proyeccion.fechaProyectadaIso}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  incidenciasAbiertas > 0
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {incidenciasAbiertas}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <Link
                                href={`/obras/${obra.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800"
                              >
                                Ver
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === "niveles_deptos" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Avance por Nivel */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Avance ponderado por Nivel / Piso
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Desglose de ejecución por piso en las obras seleccionadas
                </p>
              </div>
              {avancePorNivel.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Sin elementos por nivel.
                </p>
              ) : (
                <div className="space-y-3">
                  {avancePorNivel.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {selectedProyectoId === "todos"
                            ? `${item.obraNombre} · ${item.piso}`
                            : item.piso}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                          {item.resumen.instalados}/{item.resumen.total} ·{" "}
                          <strong className="text-slate-900 dark:text-white">
                            {item.resumen.avancePonderadoPct}%
                          </strong>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-600 dark:bg-sky-500 transition-all"
                          style={{
                            width: `${item.resumen.avancePonderadoPct}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Avance por Departamento */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Avance ponderado por Departamento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Agrupación por unidad o frente de trabajo
                </p>
              </div>
              {avancePorDepartamento.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Sin elementos por departamento.
                </p>
              ) : (
                <div className="space-y-3">
                  {avancePorDepartamento.map((item) => (
                    <div key={item.departamento} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.departamento}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                          {item.resumen.instalados}/{item.resumen.total} ·{" "}
                          <strong className="text-slate-900 dark:text-white">
                            {item.resumen.avancePonderadoPct}%
                          </strong>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                          style={{
                            width: `${item.resumen.avancePonderadoPct}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "productividad" && (
          <CargaResponsable
            elementos={elementosFiltrados}
            personal={personalList}
            asignaciones={asignacionesList}
          />
        )}
      </div>
    </AppShell>
  );
}
