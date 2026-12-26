"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ESTADO_META,
  getEstadoMeta,
  type Elemento,
  type EstadoElemento,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

interface MatrizElevacionProps {
  elementos: Elemento[];
  onSelectElemento?: (elemento: Elemento) => void;
}

function getDominantEstado(items: Elemento[]): EstadoElemento {
  if (items.some((i) => i.estado === "observado")) return "observado";
  if (items.every((i) => i.estado === "instalado")) return "instalado";
  if (items.some((i) => i.estado === "en_proceso")) return "en_proceso";
  if (items.some((i) => i.estado === "en_sitio")) return "en_sitio";
  return "pendiente";
}

export function MatrizElevacion({
  elementos,
  onSelectElemento,
}: MatrizElevacionProps) {
  const { pisos, zonas, grid } = useMemo(() => {
    const pisoSet = Array.from(new Set(elementos.map((e) => e.piso))).sort(
      (a, b) => b.localeCompare(a, "es", { numeric: true })
    );
    const zonaSet = Array.from(new Set(elementos.map((e) => e.zona))).sort(
      (a, b) => a.localeCompare(b, "es")
    );

    const map = new Map<string, Elemento[]>();
    for (const el of elementos) {
      const key = `${el.piso}__${el.zona}`;
      const existing = map.get(key);
      if (existing) {
        existing.push(el);
      } else {
        map.set(key, [el]);
      }
    }

    return { pisos: pisoSet, zonas: zonaSet, grid: map };
  }, [elementos]);

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
            Matriz de elevación por piso y zona
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Vista vertical de fachadas y frentes. Toca un código para revisar o
            ir al plano.
          </p>
        </div>
      </div>

      {pisos.length === 0 || zonas.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No hay elementos suficientes para construir la matriz.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full border-separate border-spacing-1.5 min-w-[540px]">
            <thead>
              <tr>
                <th className="text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-2 py-1.5 w-24">
                  Nivel
                </th>
                {zonas.map((zona) => (
                  <th
                    key={zona}
                    className="text-center text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider px-2 py-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700"
                  >
                    {zona}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pisos.map((piso) => (
                <tr key={piso}>
                  <td className="text-xs font-bold text-slate-700 dark:text-slate-200 px-2 py-2 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700 whitespace-nowrap">
                    {piso}
                  </td>
                  {zonas.map((zona) => {
                    const cellItems = grid.get(`${piso}__${zona}`) ?? [];
                    if (cellItems.length === 0) {
                      return (
                        <td
                          key={zona}
                          className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 p-2 text-center text-[11px] text-slate-400 dark:text-slate-500"
                        >
                          —
                        </td>
                      );
                    }

                    const dominant = getDominantEstado(cellItems);
                    const dominantMeta = ESTADO_META[dominant];
                    const resumenCell = calcularResumenAvance(cellItems);

                    return (
                      <td
                        key={zona}
                        className={`rounded-xl border p-2 align-top ${dominantMeta.cellClass}`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5 tabular-nums">
                          <span>
                            {resumenCell.avancePonderadoPct}% ({resumenCell.instalados}/
                            {cellItems.length})
                          </span>
                          <span className="opacity-80">
                            {dominantMeta.shortLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {cellItems.map((el) => {
                            const meta = getEstadoMeta(el.estado);
                            if (onSelectElemento) {
                              return (
                                <button
                                  key={el.id}
                                  type="button"
                                  onClick={() => onSelectElemento(el)}
                                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold border shadow-2xs transition-transform active:scale-95 ${meta.badgeClass}`}
                                  title={`${el.codigo} · ${meta.label}`}
                                >
                                  {el.codigo}
                                </button>
                              );
                            }

                            return (
                              <Link
                                key={el.id}
                                href={`/obras/${el.proyecto_id}?elemento=${el.id}`}
                                className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold border shadow-2xs hover:opacity-85 ${meta.badgeClass}`}
                                title={`${el.codigo} · ${meta.label}`}
                              >
                                {el.codigo}
                              </Link>
                            );
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
