"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Layers,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import {
  sortPlanosPorPiso,
  type Elemento,
  type PerfilUsuario,
  type Plano,
  type PlanoVersion,
  type Proyecto,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

interface PlanosHubClientProps {
  proyectos: Proyecto[];
  planos: Plano[];
  planosVersiones?: PlanoVersion[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function PlanosHubClient({
  proyectos,
  planos,
  planosVersiones = [],
  elementos,
  isDemoMode,
  userEmail,
  perfil,
}: PlanosHubClientProps) {
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [versionesList, setVersionesList] =
    useState<PlanoVersion[]>(planosVersiones);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [selectedProyectoId, setSelectedProyectoId] = useState<string>("todos");
  const [search, setSearch] = useState("");
  const [historyPlano, setHistoryPlano] = useState<Plano | null>(null);

  useEffect(() => {
    if (!isDemoMode) return;

    const syncFromDemo = () => {
      const state = loadDemoState();
      setProyectosList(state.proyectos);
      setPlanosList(state.planos);
      setVersionesList(state.planosVersiones);
      setElementosList(state.elementos);
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const proyectoMap = useMemo(
    () => new Map(proyectosList.map((p) => [p.id, p])),
    [proyectosList]
  );

  const groupedByProyecto = useMemo(() => {
    const q = search.trim().toLowerCase();
    const targetProyectos =
      selectedProyectoId === "todos"
        ? proyectosList
        : proyectosList.filter((p) => p.id === selectedProyectoId);

    return targetProyectos
      .map((proyecto) => {
        const planosObra = sortPlanosPorPiso(
          planosList.filter((pl) => pl.proyecto_id === proyecto.id)
        ).filter((pl) => {
          if (!q) return true;
          const text = `${proyecto.codigo} ${proyecto.nombre} ${pl.piso} ${pl.nombre} ${pl.zona}`
            .toLowerCase();
          return text.includes(q);
        });

        return {
          proyecto,
          planosObra,
        };
      })
      .filter((g) => g.planosObra.length > 0 || selectedProyectoId === g.proyecto.id);
  }, [proyectosList, planosList, selectedProyectoId, search]);

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Planos"
      subtitle="Centro visual de planos por obra y nivel · Zoom 25%–200% y marcadores interactivos"
    >
      <div className="space-y-4">
        {/* Filtros de obra y búsqueda */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1">
            <select
              value={selectedProyectoId}
              onChange={(e) => setSelectedProyectoId(e.target.value)}
              aria-label="Filtrar por obra"
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="todos">
                Todas las obras ({proyectosList.length})
              </option>
              {proyectosList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} · {p.nombre}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar piso, plano o zona..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
            {planosList.length}{" "}
            {planosList.length === 1 ? "plano registrado" : "planos registrados"}
          </span>
        </div>

        {proyectosList.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <MapPin className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Aún no hay obras con planos registrados.
            </p>
            <Link
              href="/obras"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              Ir a Obras
            </Link>
          </div>
        ) : groupedByProyecto.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No se encontraron planos con los filtros aplicados.
          </div>
        ) : (
          <div className="space-y-5">
            {groupedByProyecto.map(({ proyecto, planosObra }) => (
              <section
                key={proyecto.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        {proyecto.codigo}
                      </span>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {proyecto.nombre}
                      </h2>
                    </div>
                  </div>

                  <Link
                    href={`/obras/${proyecto.id}?tab=planos`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                  >
                    Abrir obra completa
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {planosObra.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    Esta obra aún no tiene niveles/planos registrados.{" "}
                    <Link
                      href={`/obras/${proyecto.id}?tab=planos`}
                      className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                    >
                      Agregar nivel
                    </Link>
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {planosObra.map((pl) => {
                      const elemsNivel = elementosList.filter((e) =>
                        e.plano_id
                          ? e.plano_id === pl.id
                          : e.proyecto_id === proyecto.id && e.piso === pl.piso
                      );
                      const resumen = calcularResumenAvance(elemsNivel);
                      const isPdf = pl.archivo_tipo === "pdf";
                      const obraNombre = proyectoMap.get(pl.proyecto_id)?.nombre;
                      const versionesPlano = versionesList.filter(
                        (v) => v.plano_id === pl.id
                      );

                      return (
                        <div
                          key={pl.id}
                          className="group rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 bg-slate-50/50 dark:bg-slate-800/40 overflow-hidden flex flex-col justify-between transition-all"
                        >
                          <Link
                            href={`/obras/${proyecto.id}?tab=planos&plano=${pl.id}`}
                            className="block"
                          >
                            <div className="h-32 bg-slate-100 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 relative overflow-hidden flex items-center justify-center">
                              {isPdf ? (
                                <div className="flex flex-col items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                  <FileText className="h-8 w-8 text-sky-500" />
                                  <span className="text-[11px] font-semibold">
                                    Documento PDF
                                  </span>
                                </div>
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={pl.archivo_url}
                                  alt={`${obraNombre ?? ""} - ${pl.piso}`}
                                  className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform"
                                />
                              )}

                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/85 text-white text-[11px] font-bold inline-flex items-center gap-1">
                                <Layers className="h-3 w-3 text-sky-400" />
                                {pl.piso}
                              </span>

                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/95 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-slate-200 dark:border-slate-700 tabular-nums">
                                {resumen.avancePonderadoPct}%
                              </span>

                              <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 text-[10px] font-bold border border-slate-200 dark:border-slate-700 tabular-nums">
                                v{versionesPlano.length + 1}
                              </span>
                            </div>
                          </Link>

                          <div className="p-3 space-y-2">
                            <div>
                              <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {pl.nombre}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                {resumen.total} elementos · {resumen.instalados}{" "}
                                inst. · {resumen.observados} obs.
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setHistoryPlano(pl)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                              >
                                <History className="h-3.5 w-3.5" />
                                Versiones ({versionesPlano.length + 1})
                              </button>

                              <Link
                                href={`/obras/${proyecto.id}?tab=planos&plano=${pl.id}`}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                              >
                                Abrir en visor
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Modal de historial de versiones desde Hub Planos */}
      {historyPlano && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setHistoryPlano(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Historial de versiones · {historyPlano.piso}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {historyPlano.nombre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryPlano(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {(() => {
                const vers = versionesList
                  .filter((v) => v.plano_id === historyPlano.id)
                  .sort((a, b) => b.version - a.version);
                return (
                  <>
                    <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold text-[10px]">
                          v{vers.length + 1} · VIGENTE
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-white mt-1">
                          {historyPlano.nombre}
                        </p>
                      </div>
                      <a
                        href={historyPlano.archivo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1"
                      >
                        Abrir
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    {vers.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                        Sin versiones anteriores archivadas para este plano.
                      </p>
                    ) : (
                      vers.map((v) => (
                        <div
                          key={v.id}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-[10px]">
                                v{v.version}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white truncate">
                                {v.nombre_archivo || "Plano anterior"}
                              </span>
                            </div>
                            {v.motivo_cambio && (
                              <p className="text-slate-600 dark:text-slate-300">
                                {v.motivo_cambio}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {new Date(v.created_at).toLocaleDateString("es-PE", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          </div>
                          <a
                            href={v.archivo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            Abrir
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ))
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
