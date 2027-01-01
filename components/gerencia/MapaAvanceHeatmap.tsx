"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ElementoTipoIcon } from "@/components/ElementoTipoIcon";
import {
  AlertTriangle,
  History,
  Layers,
  MapPin,
  MessageSquarePlus,
  MoreVertical,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import {
  DEPARTAMENTO_SIN_ASIGNAR,
  getEstadoMeta,
  getPisoSortRank,
  getTipoMeta,
  inferTipologiaDepartamento,
  normalizeDepartamento,
  type Elemento,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

type GroupByMode = "tipologia" | "tipo";

interface MapaAvanceHeatmapProps {
  elementos: Elemento[];
  getTipologia?: (elemento: Elemento) => string;
  onEditElemento: (elemento: Elemento) => void;
  onNotaElemento?: (elemento: Elemento) => void;
  onHistorialElemento?: (elemento: Elemento) => void;
  onDeleteElemento: (elemento: Elemento) => void;
  onJumpToPlano: (opts: {
    piso: string;
    departamento?: string | null;
    elemento?: Elemento;
  }) => void;
}

interface CellSelection {
  piso: string;
  groupKey: string;
  groupLabel: string;
}

function getHeatmapCellStyle(pct: number, obsCount: number): string {
  if (obsCount > 0) {
    return "bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-200 hover:bg-rose-100/80 dark:hover:bg-rose-950/60";
  }
  if (pct >= 100) {
    return "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/60";
  }
  if (pct >= 60) {
    return "bg-sky-50/90 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70 text-sky-800 dark:text-sky-200 hover:bg-sky-100/80 dark:hover:bg-sky-950/60";
  }
  if (pct > 0) {
    return "bg-amber-50/85 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-950/55";
  }
  return "bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800";
}

export function MapaAvanceHeatmap({
  elementos,
  getTipologia,
  onEditElemento,
  onNotaElemento,
  onHistorialElemento,
  onDeleteElemento,
  onJumpToPlano,
}: MapaAvanceHeatmapProps) {
  const [groupBy, setGroupBy] = useState<GroupByMode>("tipologia");
  const [soloObservaciones, setSoloObservaciones] = useState(false);
  const [selectedCell, setSelectedCell] = useState<CellSelection | null>(null);
  const [rowMenu, setRowMenu] = useState<{
    elemento: Elemento;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!rowMenu) return;
    const closeMenu = () => setRowMenu(null);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("click", closeMenu);
    return () => {
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("click", closeMenu);
    };
  }, [rowMenu]);

  const totalObservados = useMemo(
    () => elementos.filter((el) => el.estado === "observado").length,
    [elementos]
  );

  const { pisos, columns, grid, levelSummaries } = useMemo(() => {
    const baseElementos = soloObservaciones
      ? elementos.filter((el) => el.estado === "observado")
      : elementos;

    const pisoMap = new Map<string, Elemento[]>();
    const colLabelMap = new Map<string, string>();
    const cellMap = new Map<string, Elemento[]>();

    for (const el of baseElementos) {
      const pisoKey = el.piso?.trim() || "Sin nivel";
      const listByPiso = pisoMap.get(pisoKey);
      if (listByPiso) listByPiso.push(el);
      else pisoMap.set(pisoKey, [el]);

      let colKey: string;
      let colLabel: string;
      if (groupBy === "tipologia") {
        const rawTip = getTipologia
          ? getTipologia(el)
          : inferTipologiaDepartamento(el.departamento);
        colLabel = rawTip.trim() || DEPARTAMENTO_SIN_ASIGNAR;
        colKey = colLabel.toLowerCase();
      } else {
        colKey = (el.tipo?.trim() || "otro").toLowerCase();
        colLabel = getTipoMeta(el.tipo).label;
      }
      colLabelMap.set(colKey, colLabel);

      const cellKey = `${pisoKey}__${colKey}`;
      const listByCell = cellMap.get(cellKey);
      if (listByCell) listByCell.push(el);
      else cellMap.set(cellKey, [el]);
    }

    // Orden arquitectónico vertical: Azotea arriba -> Pisos descendentes -> Sótanos abajo
    const sortedPisos = Array.from(pisoMap.keys()).sort((a, b) => {
      const rankA = getPisoSortRank(a);
      const rankB = getPisoSortRank(b);
      if (rankA !== rankB) return rankB - rankA;
      return b.localeCompare(a, "es", { numeric: true });
    });

    const sortedCols = Array.from(colLabelMap.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => {
        if (groupBy === "tipologia") {
          const sinKey = DEPARTAMENTO_SIN_ASIGNAR.toLowerCase();
          if (a.key === sinKey) return 1;
          if (b.key === sinKey) return -1;
        }
        return a.label.localeCompare(b.label, "es", { numeric: true });
      });

    // Resumen general por nivel (siempre usando todos los elementos del nivel)
    const allByPiso = new Map<string, Elemento[]>();
    for (const el of elementos) {
      const pisoKey = el.piso?.trim() || "Sin nivel";
      const list = allByPiso.get(pisoKey);
      if (list) list.push(el);
      else allByPiso.set(pisoKey, [el]);
    }

    const summaries = new Map<
      string,
      { pct: number; total: number; obsCount: number }
    >();
    for (const piso of sortedPisos) {
      const allInPiso = allByPiso.get(piso) ?? [];
      const resumen = calcularResumenAvance(allInPiso);
      const obsCount = allInPiso.filter(
        (e) => e.estado === "observado"
      ).length;
      summaries.set(piso, {
        pct: resumen.avancePonderadoPct,
        total: allInPiso.length,
        obsCount,
      });
    }

    return {
      pisos: sortedPisos,
      columns: sortedCols,
      grid: cellMap,
      levelSummaries: summaries,
    };
  }, [elementos, groupBy, soloObservaciones, getTipologia]);

  const selectedCellItems = useMemo(() => {
    if (!selectedCell) return [];
    const items =
      grid.get(`${selectedCell.piso}__${selectedCell.groupKey}`) ?? [];
    return [...items].sort((a, b) =>
      a.codigo.localeCompare(b.codigo, "es", { numeric: true })
    );
  }, [grid, selectedCell]);

  const selectedCellResumen = useMemo(
    () => calcularResumenAvance(selectedCellItems),
    [selectedCellItems]
  );

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Encabezado y controles compactos */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
            Mapa de avance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Haz clic en una celda para inspeccionar elementos o ir al plano.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Selector de agrupación */}
          <div
            role="group"
            aria-label="Agrupar mapa de avance"
            className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setGroupBy("tipologia");
                setSelectedCell(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                groupBy === "tipologia"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Por Tipología / Dpto.
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupBy("tipo");
                setSelectedCell(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                groupBy === "tipo"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Por Tipo de elemento
            </button>
          </div>

          {/* Toggle rápido Solo con observaciones */}
          <button
            type="button"
            aria-pressed={soloObservaciones}
            onClick={() => {
              setSoloObservaciones((prev) => !prev);
              setSelectedCell(null);
            }}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border text-xs font-semibold transition-colors ${
              soloObservaciones
                ? "bg-rose-600 border-rose-600 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <AlertTriangle
              className={`h-3.5 w-3.5 ${
                soloObservaciones
                  ? "text-white"
                  : totalObservados > 0
                  ? "text-rose-500"
                  : "text-slate-400"
              }`}
            />
            <span>Solo con observaciones</span>
            {totalObservados > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                  soloObservaciones
                    ? "bg-white/20 text-white"
                    : "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300"
                }`}
              >
                {totalObservados}
              </span>
            )}
          </button>
        </div>
      </div>

      {pisos.length === 0 || columns.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {soloObservaciones
              ? "No hay elementos con observaciones en esta obra."
              : "No hay elementos suficientes para construir el mapa de avance."}
          </p>
          {soloObservaciones && (
            <button
              type="button"
              onClick={() => setSoloObservaciones(false)}
              className="inline-flex items-center px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Mostrar todos los elementos
            </button>
          )}
        </div>
      ) : (
        /* Misma matriz compacta (Heatmap) en escritorio y smartphone (< md) con columna NIVEL fija */
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-700 min-w-[128px] sm:min-w-[140px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">
                  Nivel
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    title={col.label}
                    className="text-center text-[11px] font-semibold text-slate-600 dark:text-slate-300 px-2.5 py-2 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 min-w-[84px] sm:min-w-[96px] max-w-[150px] truncate"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pisos.map((piso) => {
                const lvl = levelSummaries.get(piso) ?? {
                  pct: 0,
                  total: 0,
                  obsCount: 0,
                };
                return (
                  <tr key={piso}>
                    <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-800 whitespace-nowrap shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {piso}
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {lvl.pct}%
                        </span>
                      </div>
                    </td>

                    {columns.map((col) => {
                      const cellItems = grid.get(`${piso}__${col.key}`) ?? [];
                      if (cellItems.length === 0) {
                        return (
                          <td
                            key={col.key}
                            className="rounded-lg border border-dashed border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 px-2 py-2 text-center text-[11px] text-slate-400 dark:text-slate-600"
                          >
                            —
                          </td>
                        );
                      }

                      const resumenCell = calcularResumenAvance(cellItems);
                      const obsCount = cellItems.filter(
                        (e) => e.estado === "observado"
                      ).length;
                      const isSelected =
                        selectedCell?.piso === piso &&
                        selectedCell?.groupKey === col.key;

                      return (
                        <td key={col.key} className="p-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                piso,
                                groupKey: col.key,
                                groupLabel: col.label,
                              })
                            }
                            title={`${piso} · ${col.label}: ${resumenCell.avancePonderadoPct}% (${cellItems.length} elem.${obsCount > 0 ? `, ${obsCount} obs.` : ""})`}
                            className={`w-full h-full min-h-[40px] sm:min-h-[42px] px-2 py-1.5 rounded-lg border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${getHeatmapCellStyle(
                              resumenCell.avancePonderadoPct,
                              obsCount
                            )} ${
                              isSelected
                                ? "ring-2 ring-sky-500 dark:ring-sky-400"
                                : ""
                            }`}
                          >
                            <span className="font-bold tabular-nums text-xs">
                              {resumenCell.avancePonderadoPct}%
                            </span>
                            {obsCount > 0 && (
                              <span
                                className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums leading-none"
                                title={`${obsCount} observado(s)`}
                              >
                                {obsCount}
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tabla de detalle al hacer clic en una celda (ubicada debajo de la matriz) */}
      {selectedCell && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 text-xs text-sky-600 dark:text-sky-400 font-semibold">
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{selectedCell.piso}</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-slate-900 dark:text-white font-bold truncate">
                  {selectedCell.groupLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedCellItems.length}{" "}
                {selectedCellItems.length === 1 ? "elemento" : "elementos"} ·{" "}
                {selectedCellResumen.avancePonderadoPct}% avance ponderado
              </p>
            </div>

            <button
              type="button"
              aria-label="Cerrar detalle"
              onClick={() => setSelectedCell(null)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedCellItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              No hay elementos en este cruce.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-3 whitespace-nowrap">Código</th>
                    <th className="py-2 px-3 whitespace-nowrap">Tipo</th>
                    <th className="py-2 px-3 whitespace-nowrap">Estado</th>
                    <th className="py-2 px-3 whitespace-nowrap">Medidas</th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Especificaciones
                    </th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Responsable
                    </th>
                    <th className="py-2 px-3 whitespace-nowrap text-right">
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedCellItems.map((el) => {
                    const meta = getEstadoMeta(el.estado);
                    const tipoMeta = getTipoMeta(el.tipo);
                    return (
                      <tr
                        key={el.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white">
                          {el.codigo}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1.5">
                            <ElementoTipoIcon
                              tipo={el.tipo}
                              className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                            />
                            <span>{tipoMeta.label}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {el.dimensiones || "—"}
                        </td>
                        <td className="py-2.5 px-3 max-w-[220px] text-[11px] text-slate-600 dark:text-slate-300">
                          <p className="line-clamp-2">
                            {el.especificacion?.trim() || "—"}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                          {el.responsable?.trim() || "—"}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            aria-label={`Acciones de ${el.codigo}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect =
                                e.currentTarget.getBoundingClientRect();
                              const spaceBelow =
                                window.innerHeight - rect.bottom;
                              const openUp = spaceBelow < 195;
                              setRowMenu((prev) =>
                                prev?.elemento.id === el.id
                                  ? null
                                  : {
                                      elemento: el,
                                      top: openUp
                                        ? rect.top - 4
                                        : rect.bottom + 4,
                                      left: Math.max(
                                        8,
                                        Math.min(
                                          rect.right - 160,
                                          window.innerWidth - 168
                                        )
                                      ),
                                      openUp,
                                    }
                              );
                            }}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {rowMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: rowMenu.top,
              left: rowMenu.left,
              transform: rowMenu.openUp ? "translateY(-100%)" : undefined,
            }}
            className="z-[60] w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 text-left"
          >
            <button
              type="button"
              onClick={() => {
                const target = rowMenu.elemento;
                setRowMenu(null);
                onEditElemento(target);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>
            {onNotaElemento && (
              <button
                type="button"
                onClick={() => {
                  const target = rowMenu.elemento;
                  setRowMenu(null);
                  onNotaElemento(target);
                }}
                className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Nueva nota
              </button>
            )}
            {onHistorialElemento && (
              <button
                type="button"
                onClick={() => {
                  const target = rowMenu.elemento;
                  setRowMenu(null);
                  onHistorialElemento(target);
                }}
                className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <History className="h-3.5 w-3.5" />
                Ver historial
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const target = rowMenu.elemento;
                setRowMenu(null);
                onJumpToPlano({
                  piso: target.piso,
                  departamento: normalizeDepartamento(target.departamento),
                  elemento: target,
                });
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 flex items-center gap-2"
            >
              <MapPin className="h-3.5 w-3.5" />
              Ir al plano
            </button>
            <button
              type="button"
              onClick={() => {
                const target = rowMenu.elemento;
                setRowMenu(null);
                onDeleteElemento(target);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>,
          document.body
        )}
    </section>
  );
}
