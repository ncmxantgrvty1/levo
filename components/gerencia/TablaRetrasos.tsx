"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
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
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Controles de filtrado */}
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-500" />
              Actividades, entregas y retrasos
            </h2>
            <p className="text-xs text-slate-500">
              Mostrando {filtrados.length} de {elementos.length} elementos
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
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
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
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
                : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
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
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                {meta.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Búsqueda y selects */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, motivo, zona..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
            />
          </div>

          {proyectos.length > 1 && (
            <select
              value={proyectoFilter}
              onChange={(e) => setProyectoFilter(e.target.value)}
              aria-label="Filtrar por obra"
              className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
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
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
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
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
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

      {/* Vista móvil/tablet en tarjetas */}
      <div className="md:hidden divide-y divide-slate-100">
        {filtrados.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No se encontraron elementos con los filtros seleccionados.
          </div>
        ) : (
          filtrados.map((el) => {
            const meta = ESTADO_META[el.estado];
            const tipo = TIPO_META[el.tipo];
            const obra = proyectoMap.get(el.proyecto_id);
            return (
              <div key={el.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        {el.codigo}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                        {tipo.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {el.piso} · {el.zona} · {el.dimensiones}
                    </p>
                    {obra && (
                      <p className="text-[11px] text-slate-400">{obra.nombre}</p>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}
                  </span>
                </div>

                {(el.motivo_retraso || el.dias_retraso > 0) && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    <Clock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <div>
                      <span className="font-semibold">
                        {el.dias_retraso > 0 ? `${el.dias_retraso} días de retraso` : "Observación"}
                      </span>
                      {el.motivo_retraso && (
                        <p className="text-rose-700">{el.motivo_retraso}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-slate-600 truncate">
                    {el.responsable || "Sin responsable"}
                  </span>
                  <Link
                    href={`/obras/${el.proyecto_id}?elemento=${el.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700"
                  >
                    Ver en plano
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <th className="py-3 px-4">Elemento</th>
              <th className="py-3 px-4">Ubicación</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4">Responsable</th>
              <th className="py-3 px-4">Retraso / Motivo</th>
              <th className="py-3 px-4">Prog.</th>
              <th className="py-3 px-4 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtrados.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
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
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {el.codigo}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({tipo.label})
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{el.dimensiones}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">
                        {el.piso} · {el.zona}
                      </div>
                      {obra && (
                        <div className="text-xs text-slate-400">{obra.nombre}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                        />
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 text-xs">
                      {el.responsable || "Sin asignar"}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {el.dias_retraso > 0 || el.motivo_retraso ? (
                        <div className="text-xs">
                          {el.dias_retraso > 0 && (
                            <span className="inline-block font-semibold text-rose-700 mr-1.5">
                              +{el.dias_retraso}d
                            </span>
                          )}
                          <span className="text-slate-700">
                            {el.motivo_retraso || "Retraso reportado"}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">En plazo</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {el.fecha_programada ?? "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/obras/${el.proyecto_id}?elemento=${el.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors"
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
    </section>
  );
}
