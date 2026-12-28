"use client";

import React from "react";
import {
  ESTADO_META,
  ESTADOS_ORDEN,
  type Elemento,
  type EstadoElemento,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

interface EstadoProgressBarProps {
  elementos: Elemento[];
  selectedEstado?: EstadoElemento | "todos";
  onSelectEstado?: (estado: EstadoElemento | "todos") => void;
  title?: string;
  layout?: "horizontal" | "vertical";
  headerDetails?: React.ReactNode;
}

export function EstadoProgressBar({
  elementos,
  selectedEstado = "todos",
  onSelectEstado,
  title = "Avance físico ponderado por estado",
  layout = "horizontal",
  headerDetails,
}: EstadoProgressBarProps) {
  const resumen = calcularResumenAvance(elementos);
  const total = resumen.total;

  const conteos: Record<EstadoElemento, number> = {
    pendiente: resumen.pendientes,
    en_sitio: resumen.enSitio,
    en_proceso: resumen.enProceso,
    instalado: resumen.instalados,
    observado: resumen.observados,
  };

  return (
    <section
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs ${
        layout === "vertical" ? "h-full flex flex-col justify-between" : ""
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {total}{" "}
              {total === 1 ? "elemento registrado" : "elementos registrados"}
              {layout === "horizontal" &&
                ` · ${resumen.instalados} instalados · ${resumen.enProcesoTotal} en proceso · ${resumen.observados} observados`}
            </p>
          </div>

          <div
            title="Instalado 100% · Observado 75% · En proceso / en sitio 40% · Pendiente 0%"
            className="flex items-baseline gap-1.5"
          >
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {resumen.avancePonderadoPct}%
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              ponderado
            </span>
          </div>
        </div>

        {/* Barra apilada multi-estado */}
        <div
          className="h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex border border-slate-200/80 dark:border-slate-700"
          role="img"
          aria-label={`Avance ponderado: ${resumen.avancePonderadoPct}% de ${total} elementos`}
        >
          {total === 0 ? (
            <div className="h-full w-full bg-slate-100 dark:bg-slate-800" />
          ) : (
            ESTADOS_ORDEN.map((estado) => {
              const count = conteos[estado];
              if (count === 0) return null;
              const widthPct = (count / total) * 100;
              const meta = ESTADO_META[estado];
              const isDimmed =
                selectedEstado !== "todos" && selectedEstado !== estado;

              return (
                <button
                  key={estado}
                  type="button"
                  onClick={() =>
                    onSelectEstado?.(selectedEstado === estado ? "todos" : estado)
                  }
                  style={{ width: `${widthPct}%` }}
                  title={`${meta.label}: ${count} (${Math.round(widthPct)}%)`}
                  className={`${meta.barClass} h-full transition-opacity ${
                    onSelectEstado
                      ? "cursor-pointer hover:opacity-90"
                      : "cursor-default"
                  } ${isDimmed ? "opacity-30" : "opacity-100"}`}
                />
              );
            })
          )}
        </div>

        {headerDetails && <div className="mt-4">{headerDetails}</div>}
      </div>

      {/* Leyenda táctil interactiva */}
      <div
        className={
          layout === "vertical"
            ? "mt-4 flex flex-col gap-2"
            : "mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2"
        }
      >
        {ESTADOS_ORDEN.map((estado) => {
          const count = conteos[estado];
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const meta = ESTADO_META[estado];
          const isSelected = selectedEstado === estado;

          return (
            <button
              key={estado}
              type="button"
              onClick={() =>
                onSelectEstado?.(isSelected ? "todos" : estado)
              }
              disabled={!onSelectEstado}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all ${
                isSelected
                  ? `${meta.badgeClass} ring-2 ${meta.ringClass}`
                  : "bg-slate-50/70 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800"
              } ${onSelectEstado ? "cursor-pointer" : "cursor-default"}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass}`}
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                  {meta.label}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {count}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-1 tabular-nums">
                  ({pct}%)
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
