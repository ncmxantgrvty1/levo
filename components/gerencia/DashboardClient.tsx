"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileDown,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { NuevaObraModal } from "@/components/gerencia/NuevaObraModal";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import {
  ESTADO_META,
  ESTADOS_ORDEN,
  PROYECTO_ESTADO_META,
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
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function DashboardClient({
  proyectos,
  planos = [],
  elementos,
  historial = [],
  isDemoMode,
  userEmail,
  perfil,
}: DashboardClientProps) {
  const router = useRouter();
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [historialList, setHistorialList] =
    useState<HistorialElemento[]>(historial);
  const [search, setSearch] = useState("");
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
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const globalStats = useMemo(() => {
    const resumen = calcularResumenAvance(elementosList);
    const conRetrasoElem = elementosList.filter(
      (e) => e.estado === "observado" || e.dias_retraso > 0
    ).length;

    return {
      totalObras: proyectosList.length,
      totalElementos: resumen.total,
      instalados: resumen.instalados,
      enProcesoTotal: resumen.enProcesoTotal,
      observados: resumen.observados,
      pendientes: resumen.pendientes,
      conRetrasoElem,
      avancePct: resumen.avancePonderadoPct,
    };
  }, [proyectosList, elementosList]);

  const proyectosFiltrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return proyectosList;
    return proyectosList.filter((p) =>
      `${p.codigo} ${p.nombre} ${p.ubicacion} ${p.cliente}`
        .toLowerCase()
        .includes(q)
    );
  }, [proyectosList, search]);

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
      activeProyectoId={proyectosList[0]?.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Galería de Obras"
      subtitle="Selecciona una obra para gestionar sus niveles, departamentos y planos interactivos"
    >
      <div className="space-y-5">
        {/* Barra superior de acciones */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {perfil?.empresa?.nombre ?? "Portafolio de obras"}
              </p>
              <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {proyectosList.length}{" "}
                {proyectosList.length === 1
                  ? "obra registrada"
                  : "obras registradas"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {proyectosList.length > 0 && (
              <div className="relative flex-1 sm:w-56">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar obra o código..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            )}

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
              href="/actividades"
              className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Retrasos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Estado vacío para empresa nueva sin obras o galería de tarjetas */}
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
              empezar.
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
            {/* Resumen consolidado */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Obras activas</span>
                  <Building2 className="h-4 w-4 text-slate-400" />
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                  {globalStats.totalObras}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Proyectos en seguimiento
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Total elementos</span>
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                  {globalStats.totalElementos}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Ventanas, mamparas, puertas, MC y barandas
                </p>
              </div>

              <div
                title="Avance ponderado: Instalado 100% · Observado 75% · En proceso/sitio 40% · Pendiente 0%"
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 text-xs font-medium">
                  <span>Avance ponderado</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
                  {globalStats.avancePct}%{" "}
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ({globalStats.instalados}/{globalStats.totalElementos} inst.)
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {globalStats.instalados} inst. · {globalStats.enProcesoTotal}{" "}
                  proc. · {globalStats.observados} obs. · {globalStats.pendientes}{" "}
                  pend.
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 text-xs font-medium">
                  <span>Observados / retraso</span>
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                </div>
                <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1.5 tabular-nums">
                  {globalStats.conRetrasoElem}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Requieren atención en obra
                </p>
              </div>
            </div>

            {/* Galería responsiva de tarjetas de obra */}
            {proyectosFiltrados.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No se encontraron obras que coincidan con &ldquo;{search}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {proyectosFiltrados.map((proyecto) => {
                  const elems = elementosList.filter(
                    (e) => e.proyecto_id === proyecto.id
                  );
                  const elemIds = new Set(elems.map((e) => e.id));
                  const histObra = historialList.filter((h) =>
                    elemIds.has(h.elemento_id)
                  );
                  const resumen = calcularResumenAvance(elems);
                  const proyeccion = calcularProyeccionObra(
                    proyecto,
                    elems,
                    histObra
                  );
                  const total = resumen.total;
                  const instalados = resumen.instalados;
                  const enProceso = resumen.enProcesoTotal;
                  const pendientes = resumen.pendientes;
                  const observados = resumen.observados;
                  const avancePct = resumen.avancePonderadoPct;

                  const estadoMeta =
                    PROYECTO_ESTADO_META[proyecto.estado] ??
                    PROYECTO_ESTADO_META.en_ejecucion;

                  return (
                    <Link
                      key={proyecto.id}
                      href={`/obras/${proyecto.id}`}
                      className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {proyecto.codigo}
                            </span>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                              {proyecto.nombre}
                            </h3>
                          </div>

                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${estadoMeta.badgeClass}`}
                          >
                            {estadoMeta.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400" />
                          <span className="line-clamp-2">
                            {proyecto.ubicacion}
                          </span>
                        </p>

                        {/* Progreso multi-estado ponderado */}
                        <div
                          className="space-y-1.5 pt-1"
                          title={`Avance ponderado: ${avancePct}% · ${instalados} instalados · ${enProceso} en proceso · ${observados} observados · ${pendientes} pendientes`}
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-medium text-slate-600 dark:text-slate-300">
                              {total}{" "}
                              {total === 1 ? "elemento" : "elementos"}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {proyeccion.estadoCronograma === "retraso" && (
                                <span className="px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-semibold tabular-nums">
                                  +{proyeccion.diasDesviacion}d retraso
                                </span>
                              )}
                              {proyeccion.estadoCronograma === "en_plazo" && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                  En plazo
                                </span>
                              )}
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {avancePct}% ponderado
                              </span>
                            </div>
                          </div>

                          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex border border-slate-200/70 dark:border-slate-700">
                            {total > 0 &&
                              ESTADOS_ORDEN.map((estado) => {
                                const count = elems.filter(
                                  (e) => e.estado === estado
                                ).length;
                                if (count === 0) return null;
                                return (
                                  <div
                                    key={estado}
                                    style={{
                                      width: `${(count / total) * 100}%`,
                                    }}
                                    className={ESTADO_META[estado].barClass}
                                  />
                                );
                              })}
                          </div>

                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {instalados} instalados · {enProceso} en proceso ·{" "}
                            {observados} observados · {pendientes} pendientes
                          </p>
                        </div>

                        {/* Resumen por estado */}
                        <div className="grid grid-cols-4 gap-1.5 pt-1 text-center">
                          <div className="px-1.5 py-1.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900">
                            <span className="block text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {instalados}
                            </span>
                            <span className="block text-[10px] text-emerald-700/80 dark:text-emerald-300/80 truncate">
                              Inst.
                            </span>
                          </div>

                          <div className="px-1.5 py-1.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900">
                            <span className="block text-xs font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                              {enProceso}
                            </span>
                            <span className="block text-[10px] text-amber-800/80 dark:text-amber-300/80 truncate">
                              Proceso
                            </span>
                          </div>

                          <div className="px-1.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                              {pendientes}
                            </span>
                            <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              Pend.
                            </span>
                          </div>

                          <div className="px-1.5 py-1.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900">
                            <span className="block text-xs font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                              {observados}
                            </span>
                            <span className="block text-[10px] text-rose-700/80 dark:text-rose-300/80 truncate">
                              Obs.
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400 truncate inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {proyecto.cliente}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                          Abrir obra
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <NuevaObraModal
        isOpen={nuevaObraOpen}
        isDemoMode={isDemoMode}
        onClose={() => setNuevaObraOpen(false)}
        onCreated={handleObraCreada}
      />
    </AppShell>
  );
}
