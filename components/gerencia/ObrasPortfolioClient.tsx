"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Clock,
  FileDown,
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
  type Cliente,
  type Elemento,
  type EstadoProyecto,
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

interface ObrasPortfolioClientProps {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes?: Cliente[];
  initialEstado?: string;
  initialFiltro?: string;
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

type EstadoTab = "todas" | EstadoProyecto;

const TABS: Array<{ value: EstadoTab; label: string }> = [
  { value: "todas", label: "Todas" },
  { value: "planificacion", label: "Por iniciar" },
  { value: "en_ejecucion", label: "En ejecución" },
  { value: "completado", label: "Finalizadas" },
  { value: "pausado", label: "Archivadas" },
];

export function ObrasPortfolioClient({
  proyectos,
  planos,
  elementos,
  historial,
  clientes = [],
  initialEstado,
  initialFiltro,
  isDemoMode,
  userEmail,
  perfil,
}: ObrasPortfolioClientProps) {
  const router = useRouter();
  const [referenceDate] = useState<Date>(() => new Date());
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [historialList, setHistorialList] =
    useState<HistorialElemento[]>(historial);
  const [clientesList, setClientesList] = useState<Cliente[]>(clientes);

  const [activeTab, setActiveTab] = useState<EstadoTab>(() => {
    if (
      initialEstado === "planificacion" ||
      initialEstado === "en_ejecucion" ||
      initialEstado === "completado" ||
      initialEstado === "pausado"
    ) {
      return initialEstado;
    }
    return "todas";
  });
  const [riskFilter, setRiskFilter] = useState<
    "todas" | "retrasadas" | "por_vencer"
  >(() => {
    if (initialFiltro === "retrasadas" || initialFiltro === "por_vencer") {
      return initialFiltro;
    }
    return "todas";
  });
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
      setClientesList(state.clientes);
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const enrichedObras = useMemo(() => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    return proyectosList.map((proyecto) => {
      const elems = elementosList.filter((e) => e.proyecto_id === proyecto.id);
      const elemIds = new Set(elems.map((e) => e.id));
      const histObra = historialList.filter((h) => elemIds.has(h.elemento_id));
      const nivelesCount = planosList.filter(
        (pl) => pl.proyecto_id === proyecto.id
      ).length;
      const resumen = calcularResumenAvance(elems);
      const proyeccion = calcularProyeccionObra(
        proyecto,
        elems,
        histObra,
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

      return {
        proyecto,
        elems,
        nivelesCount,
        resumen,
        proyeccion,
        diasHastaEntrega,
      };
    });
  }, [proyectosList, planosList, elementosList, historialList, referenceDate]);

  const filteredObras = useMemo(() => {
    const q = search.trim().toLowerCase();

    return enrichedObras.filter(({ proyecto, proyeccion, diasHastaEntrega }) => {
      if (activeTab !== "todas" && proyecto.estado !== activeTab) {
        return false;
      }
      if (
        riskFilter === "retrasadas" &&
        proyeccion.estadoCronograma !== "retraso"
      ) {
        return false;
      }
      if (
        riskFilter === "por_vencer" &&
        (proyecto.estado === "completado" ||
          diasHastaEntrega === null ||
          diasHastaEntrega > 35)
      ) {
        return false;
      }
      if (q) {
        const text = `${proyecto.codigo} ${proyecto.nombre} ${proyecto.ubicacion} ${proyecto.cliente}`
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedObras, activeTab, riskFilter, search]);

  function getTabCount(tab: EstadoTab): number {
    if (tab === "todas") return proyectosList.length;
    return proyectosList.filter((p) => p.estado === tab).length;
  }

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
      title="Obras"
      subtitle="Portafolio de proyectos, estados contractuales y acceso a ficha integral"
    >
      <div className="space-y-4">
        {/* Barra superior de búsqueda y acciones */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, obra, cliente..."
                className="w-full h-9 pl-8 pr-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {proyectosList.length > 0 && (
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                title="Exportar PDF"
                aria-label="Exportar PDF"
                className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs transition-colors disabled:opacity-60"
              >
                {exportingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
                ) : (
                  <FileDown className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                )}
                <span className="hidden sm:inline">Exportar PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNuevaObraOpen(true)}
              title="Nueva obra"
              aria-label="Nueva obra"
              className="h-9 px-2.5 sm:px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nueva obra</span>
            </button>
          </div>

          {/* Pestañas por estado de obra + filtros de riesgo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {TABS.map((tab) => {
                const count = getTabCount(tab.value);
                const active = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setActiveTab(tab.value)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() =>
                  setRiskFilter((prev) =>
                    prev === "retrasadas" ? "todas" : "retrasadas"
                  )
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  riskFilter === "retrasadas"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                }`}
              >
                Con retraso proyectado
              </button>
              <button
                type="button"
                onClick={() =>
                  setRiskFilter((prev) =>
                    prev === "por_vencer" ? "todas" : "por_vencer"
                  )
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  riskFilter === "por_vencer"
                    ? "bg-amber-500 text-slate-950 border-amber-500"
                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                }`}
              >
                Entrega ≤ 35d
              </button>
            </div>
          </div>
        </div>

        {/* Listado en tarjetas */}
        {filteredObras.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <Building2 className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No hay obras que coincidan con el filtro seleccionado.
            </p>
            {(activeTab !== "todas" || riskFilter !== "todas" || search) && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("todas");
                  setRiskFilter("todas");
                  setSearch("");
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredObras.map(
              ({ proyecto, elems, nivelesCount, resumen, proyeccion }) => {
                const estadoMeta =
                  PROYECTO_ESTADO_META[proyecto.estado] ??
                  PROYECTO_ESTADO_META.en_ejecucion;
                const planoImagen = planosList.find(
                  (pl) =>
                    pl.proyecto_id === proyecto.id &&
                    Boolean(pl.archivo_url) &&
                    pl.archivo_tipo !== "pdf" &&
                    !pl.archivo_url?.toLowerCase().includes(".pdf")
                );
                const coverSrc =
                  planoImagen?.archivo_url || "/images/obra-fallback.png";

                return (
                  <Link
                    key={proyecto.id}
                    href={`/obras/${proyecto.id}`}
                    className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div className="relative h-28 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden border-b border-slate-100 dark:border-slate-800">
                      <Image
                        src={coverSrc}
                        alt={proyecto.nombre}
                        fill
                        unoptimized
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-950/75 text-white backdrop-blur-xs">
                          {proyecto.codigo}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border backdrop-blur-xs ${estadoMeta.badgeClass}`}
                        >
                          {estadoMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors line-clamp-1">
                          {proyecto.nombre}
                        </h3>

                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{proyecto.ubicacion}</span>
                        </p>

                        {/* Avance ponderado + badge cronograma */}
                        <div
                          className="space-y-1.5 pt-0.5"
                          title="Instalado 100% · Observado 75% · En proceso/sitio 40% · Pendiente 0%"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                              {nivelesCount}{" "}
                              {nivelesCount === 1 ? "nivel" : "niveles"} ·{" "}
                              {resumen.total} elem.
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {proyeccion.estadoCronograma === "retraso" && (
                                <span className="px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-semibold tabular-nums">
                                  +{proyeccion.diasDesviacion}d
                                </span>
                              )}
                              {proyeccion.estadoCronograma === "en_plazo" && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                  En plazo
                                </span>
                              )}
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {resumen.avancePonderadoPct}%
                              </span>
                            </div>
                          </div>

                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex border border-slate-200/70 dark:border-slate-700">
                            {resumen.total > 0 &&
                              ESTADOS_ORDEN.map((estado) => {
                                const count = elems.filter(
                                  (e) => e.estado === estado
                                ).length;
                                if (count === 0) return null;
                                return (
                                  <div
                                    key={estado}
                                    style={{
                                      width: `${(count / resumen.total) * 100}%`,
                                    }}
                                    className={ESTADO_META[estado].barClass}
                                  />
                                );
                              })}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400 truncate inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {proyecto.cliente}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                          Abrir ficha
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              }
            )}
          </div>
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
