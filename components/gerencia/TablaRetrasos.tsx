"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Filter,
  Search,
  X,
} from "lucide-react";
import {
  ESTADO_META,
  ESTADOS_ORDEN,
  TIPO_META,
  type Elemento,
  type EstadoElemento,
  type Proyecto,
} from "@/lib/types/levo";

interface TablaRetrasosProps {
  elementos: Elemento[];
  proyectos?: Proyecto[];
  initialFilter?: "todos" | "retrasos" | EstadoElemento;
}

export function TablaRetrasos({
  elementos,
  proyectos = [],
  initialFilter = "todos",
}: TablaRetrasosProps) {
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<
    "todos" | "retrasos" | EstadoElemento
  >(initialFilter);
  const [pisoFilter, setPisoFilter] = useState<string>("todos");
  const [responsableFilter, setResponsableFilter] = useState<string>("todos");
  const [proyectoFilter, setProyectoFilter] = useState<string>("todos");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const proyectoMap = useMemo(() => {
    return new Map(proyectos.map((p) => [p.id, p]));
  }, [proyectos]);

  const pisos = useMemo(
    () =>
      Array.from(new Set(elementos.map((e) => e.piso))).sort((a, b) =>
        a.localeCompare(b, "es", { numeric: true })
      ),
    [elementos]
  );

  const responsables = useMemo(
    () =>
      Array.from(
        new Set(elementos.map((e) => e.responsable?.trim() || "Sin asignar"))
      ).sort((a, b) => a.localeCompare(b, "es")),
    [elementos]
  );

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();

    return elementos
      .filter((el) => {
        if (estadoFilter === "retrasos") {
          if (el.estado !== "observado" && el.dias_retraso <= 0 && !el.motivo_retraso) {
            return false;
          }
        } else if (estadoFilter !== "todos" && el.estado !== estadoFilter) {
          return false;
        }

        if (pisoFilter !== "todos" && el.piso !== pisoFilter) return false;

        const respName = el.responsable?.trim() || "Sin asignar";
        if (responsableFilter !== "todos" && respName !== responsableFilter) {
          return false;
        }

        if (proyectoFilter !== "todos" && el.proyecto_id !== proyectoFilter) {
          return false;
        }

        if (q) {
          const hay = [
            el.codigo,
            el.piso,
            el.zona,
            el.dimensiones,
            el.especificacion ?? "",
            el.motivo_retraso ?? "",
            el.responsable ?? "",
            el.observaciones ?? "",
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Priorizar observados y mayor retraso arriba
        if (b.dias_retraso !== a.dias_retraso) return b.dias_retraso - a.dias_retraso;
        if (a.estado === "observado" && b.estado !== "observado") return -1;
        if (b.estado === "observado" && a.estado !== "observado") return 1;
        return a.codigo.localeCompare(b.codigo, "es", { numeric: true });
      });
  }, [
    elementos,
    search,
    estadoFilter,
    pisoFilter,
    responsableFilter,
    proyectoFilter,
  ]);

  const totalRetrasos = useMemo(
    () =>
      elementos.filter(
        (e) => e.estado === "observado" || e.dias_retraso > 0 || Boolean(e.motivo_retraso)
      ).length,
    [elementos]
  );

  const hasActiveFilters =
    search !== "" ||
    estadoFilter !== "todos" ||
    pisoFilter !== "todos" ||
    responsableFilter !== "todos" ||
    proyectoFilter !== "todos";

  function clearFilters() {
    setSearch("");
    setEstadoFilter("todos");
    setPisoFilter("todos");
    setResponsableFilter("todos");
    setProyectoFilter("todos");
  }

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Controles de filtrado */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              Actividades, entregas y retrasos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mostrando {filtrados.length} de {elementos.length} elementos
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Chips rápidos */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setEstadoFilter("todos")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
              estadoFilter === "todos"
                ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100"
                : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            Todos ({elementos.length})
          </button>

          <button
            type="button"
            onClick={() => setEstadoFilter("retrasos")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
              estadoFilter === "retrasos"
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Solo retrasos / obs. ({totalRetrasos})
          </button>

          {ESTADOS_ORDEN.map((estado) => {
            const count = elementos.filter((e) => e.estado === estado).length;
            const meta = ESTADO_META[estado];
            const active = estadoFilter === estado;
            return (
              <button
                key={estado}
                type="button"
                onClick={() => setEstadoFilter(estado)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                  active
                    ? `${meta.badgeClass} ring-2 ${meta.ringClass}`
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                {meta.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Búsqueda y filtros secundarios (colapsables en móvil) */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 sm:hidden">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, motivo, zona..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowMobileFilters((prev) => !prev)}
              className={`h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                showMobileFilters ||
                pisoFilter !== "todos" ||
                responsableFilter !== "todos" ||
                proyectoFilter !== "todos"
                  ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Filtros
            </button>
          </div>

          <div
            className={`${
              showMobileFilters ? "grid" : "hidden"
            } sm:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5`}
          >
            <div className="relative hidden sm:block">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, motivo, zona..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
              />
            </div>

          {proyectos.length > 1 && (
            <select
              value={proyectoFilter}
              onChange={(e) => setProyectoFilter(e.target.value)}
              aria-label="Filtrar por obra"
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
            >
              <option value="todos">Todas las obras</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          )}

          <select
            value={pisoFilter}
            onChange={(e) => setPisoFilter(e.target.value)}
            aria-label="Filtrar por piso"
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
          >
            <option value="todos">Todos los pisos</option>
            {pisos.map((piso) => (
              <option key={piso} value={piso}>
                {piso}
              </option>
            ))}
          </select>

          <select
            value={responsableFilter}
            onChange={(e) => setResponsableFilter(e.target.value)}
            aria-label="Filtrar por responsable"
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
          >
            <option value="todos">Todos los responsables</option>
            {responsables.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        </div>
      </div>

      {/* Tabla real en escritorio y smartphone con scroll horizontal y 1ra columna fija */}
      <div className="p-4 pt-3 sm:p-5 sm:pt-3">
        <div className="w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 py-2.5 px-3 border-r border-slate-200 dark:border-slate-700">
                  Elemento
                </th>
                <th className="py-2.5 px-3">Ubicación</th>
                <th className="py-2.5 px-3">Estado</th>
                <th className="py-2.5 px-3">Responsable</th>
                <th className="py-2.5 px-3">Retraso / Motivo</th>
                <th className="py-2.5 px-3">Prog.</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {filtrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No se encontraron elementos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtrados.map((el) => {
                  const meta = ESTADO_META[el.estado];
                  const tipo = TIPO_META[el.tipo];
                  const obra = proyectoMap.get(el.proyecto_id);
                  return (
                    <tr
                      key={el.id}
                      className="group bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {el.codigo}{" "}
                          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            ({tipo.label})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {el.dimensiones}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {el.piso}
                          {el.departamento ? ` · ${el.departamento}` : ""} ·{" "}
                          {el.zona}
                        </div>
                        {obra && (
                          <div className="text-[11px] text-slate-400 dark:text-slate-500">
                            {obra.nombre}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                          />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 text-xs whitespace-nowrap">
                        {el.responsable || "Sin asignar"}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        {el.dias_retraso > 0 || el.motivo_retraso ? (
                          <div className="text-xs">
                            {el.dias_retraso > 0 && (
                              <span className="inline-block font-semibold text-rose-700 dark:text-rose-400 mr-1.5 whitespace-nowrap">
                                +{el.dias_retraso}d
                              </span>
                            )}
                            <span className="text-slate-700 dark:text-slate-300">
                              {el.motivo_retraso || "Retraso reportado"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                            En plazo
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {el.fecha_programada ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <Link
                          href={`/obras/${el.proyecto_id}?elemento=${el.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 transition-colors"
                        >
                          Ir al plano
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
