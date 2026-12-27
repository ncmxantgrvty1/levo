"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  ClipboardList,
  Clock,
  History,
  Search,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CargaResponsable } from "@/components/gerencia/CargaResponsable";
import { EstadoProgressBar } from "@/components/gerencia/EstadoProgressBar";
import { IncidenciasManager } from "@/components/gerencia/IncidenciasManager";
import { TablaRetrasos } from "@/components/gerencia/TablaRetrasos";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import {
  getEstadoMeta,
  type AsignacionPersonal,
  type Elemento,
  type EstadoElemento,
  type HistorialElemento,
  type Incidencia,
  type PerfilUsuario,
  type Personal,
  type Plano,
  type Proyecto,
} from "@/lib/types/levo";

interface SeguimientoClientProps {
  initialProyectos: Proyecto[];
  initialPlanos?: Plano[];
  initialElementos: Elemento[];
  initialHistorial?: HistorialElemento[];
  initialPersonal?: Personal[];
  initialAsignaciones?: AsignacionPersonal[];
  initialIncidencias?: Incidencia[];
  initialFilter?: "todos" | "retrasos" | EstadoElemento;
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
  title?: string;
  subtitle?: string;
}

type SeguimientoTab = "elementos" | "incidencias" | "bitacora" | "cuadrillas";

export function SeguimientoClient({
  initialProyectos,
  initialPlanos = [],
  initialElementos,
  initialHistorial = [],
  initialPersonal = [],
  initialAsignaciones = [],
  initialIncidencias = [],
  initialFilter = "todos",
  isDemoMode,
  userEmail,
  perfil,
  title = "Seguimiento Operativo",
  subtitle = "Control centralizado de elementos, retrasos, reposiciones y bitácora de campo",
}: SeguimientoClientProps) {
  const [activeTab, setActiveTab] = useState<SeguimientoTab>("elementos");
  const [proyectos, setProyectos] = useState<Proyecto[]>(initialProyectos);
  const [planos, setPlanos] = useState<Plano[]>(initialPlanos);
  const [elementos, setElementos] = useState<Elemento[]>(initialElementos);
  const [historial, setHistorial] =
    useState<HistorialElemento[]>(initialHistorial);
  const [personalList, setPersonalList] =
    useState<Personal[]>(initialPersonal);
  const [asignacionesList, setAsignacionesList] =
    useState<AsignacionPersonal[]>(initialAsignaciones);
  const [incidencias, setIncidencias] =
    useState<Incidencia[]>(initialIncidencias);
  const [logSearch, setLogSearch] = useState("");

  useEffect(() => {
    if (!isDemoMode) return;

    const syncFromDemo = () => {
      const state = loadDemoState();
      setProyectos(state.proyectos);
      setPlanos(state.planos);
      setElementos(state.elementos);
      setHistorial(state.historial);
      setPersonalList(state.personal);
      setAsignacionesList(state.asignaciones);
      setIncidencias(state.incidencias);
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const proyectoMap = useMemo(
    () => new Map(proyectos.map((p) => [p.id, p])),
    [proyectos]
  );
  const elementoMap = useMemo(
    () => new Map(elementos.map((e) => [e.id, e])),
    [elementos]
  );

  const historialFiltrado = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    const sorted = [...historial].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    if (!q) return sorted;
    return sorted.filter((h) => {
      const el = elementoMap.get(h.elemento_id);
      const obra = el ? proyectoMap.get(el.proyecto_id) : undefined;
      const hay = `${el?.codigo ?? ""} ${obra?.nombre ?? ""} ${h.comentario ?? ""} ${h.motivo_retraso ?? ""} ${h.usuario_email ?? ""}`
        .toLowerCase();
      return hay.includes(q);
    });
  }, [historial, logSearch, elementoMap, proyectoMap]);

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title={title}
      subtitle={subtitle}
    >
      <div className="space-y-4">
        {/* Sub-navegación de Seguimiento */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            {
              key: "elementos" as const,
              label: "Elementos y Retrasos",
              icon: ClipboardList,
              count: elementos.length,
            },
            {
              key: "incidencias" as const,
              label: "Incidencias y Reposiciones",
              icon: AlertTriangle,
              count: incidencias.filter(
                (i) => i.estado === "abierta" || i.estado === "en_gestion"
              ).length,
            },
            {
              key: "bitacora" as const,
              label: "Bitácora de Auditoría",
              icon: History,
              count: historial.length,
            },
            {
              key: "cuadrillas" as const,
              label: "Por Responsable / Cuadrilla",
              icon: Users,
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
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "elementos" && (
          <div className="space-y-4">
            <EstadoProgressBar elementos={elementos} />
            <TablaRetrasos
              elementos={elementos}
              proyectos={proyectos}
              initialFilter={initialFilter}
            />
          </div>
        )}

        {activeTab === "incidencias" && (
          <IncidenciasManager
            incidencias={incidencias}
            proyectos={proyectos}
            planos={planos}
            elementos={elementos}
            personal={personalList}
            isDemoMode={isDemoMode}
            onIncidenciaCreated={(inc) =>
              setIncidencias((prev) => [inc, ...prev])
            }
            onIncidenciaUpdated={(inc) =>
              setIncidencias((prev) =>
                prev.map((item) => (item.id === inc.id ? inc : item))
              )
            }
            onIncidenciaDeleted={(id) =>
              setIncidencias((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}

        {activeTab === "bitacora" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Bitácora global de actualizaciones
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Usuario responsable, fecha/hora, estado anterior → nuevo,
                  observaciones y motivos de retraso
                </p>
              </div>
              <div className="relative sm:w-64">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Buscar elemento, obra, usuario..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {historialFiltrado.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No hay registros de actividad con ese filtro.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {historialFiltrado.slice(0, 120).map((h) => {
                  const el = elementoMap.get(h.elemento_id);
                  const obra = el ? proyectoMap.get(el.proyecto_id) : undefined;
                  const nuevoMeta = getEstadoMeta(h.estado_nuevo);
                  const antMeta = h.estado_anterior
                    ? getEstadoMeta(h.estado_anterior)
                    : null;

                  return (
                    <div
                      key={h.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {el?.codigo ?? "Elemento"}
                          </span>
                          {obra && (
                            <span className="text-slate-500 dark:text-slate-400">
                              · {obra.nombre}
                            </span>
                          )}
                          {antMeta && (
                            <span className="text-slate-400">
                              {antMeta.shortLabel} →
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
                          <p className="text-slate-600 dark:text-slate-300">
                            {h.comentario}
                          </p>
                        )}
                        {h.motivo_retraso && (
                          <p className="text-rose-700 dark:text-rose-400 font-medium">
                            Motivo: {h.motivo_retraso}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right text-[11px] text-slate-400">
                          {h.usuario_email && (
                            <span className="block">{h.usuario_email}</span>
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

                        {el && (
                          <Link
                            href={`/obras/${el.proyecto_id}?elemento=${el.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 transition-colors"
                          >
                            Plano
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "cuadrillas" && (
          <CargaResponsable
            elementos={elementos}
            personal={personalList}
            asignaciones={asignacionesList}
          />
        )}
      </div>
    </AppShell>
  );
}
