"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Users } from "lucide-react";
import {
  AREA_PERSONAL_META,
  ESTADO_META,
  ESTADOS_ORDEN,
  VINCULO_PERSONAL_META,
  type AsignacionPersonal,
  type Elemento,
  type EstadoElemento,
  type Personal,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

interface CargaResponsableProps {
  elementos: Elemento[];
  personal?: Personal[];
  asignaciones?: AsignacionPersonal[];
}

interface ResumenResponsable {
  nombre: string;
  total: number;
  conteos: Record<EstadoElemento, number>;
  avancePonderadoPct: number;
  retrasados: number;
  matchedPersonal: Personal | null;
  asignacionesActivasCount: number;
}

export function CargaResponsable({
  elementos,
  personal = [],
  asignaciones = [],
}: CargaResponsableProps) {
  const resumenes = useMemo<ResumenResponsable[]>(() => {
    const map = new Map<string, Elemento[]>();

    for (const el of elementos) {
      const nombre = el.responsable?.trim() || "Sin asignar";
      const list = map.get(nombre);
      if (list) {
        list.push(el);
      } else {
        map.set(nombre, [el]);
      }
    }

    const findMatchingPersonal = (label: string): Personal | null => {
      if (label === "Sin asignar" || personal.length === 0) return null;
      const lower = label.toLowerCase();
      return (
        personal.find(
          (p) =>
            (p.cuadrilla && p.cuadrilla.toLowerCase() === lower) ||
            p.nombre_completo.toLowerCase() === lower ||
            lower.includes(p.nombre_completo.toLowerCase())
        ) ?? null
      );
    };

    return Array.from(map.entries())
      .map(([nombre, items]) => {
        const res = calcularResumenAvance(items);
        const retrasados = items.filter(
          (e) => e.estado === "observado" || e.dias_retraso > 0
        ).length;
        const matchedPersonal = findMatchingPersonal(nombre);
        const asignacionesActivasCount = matchedPersonal
          ? asignaciones.filter(
              (a) => a.personal_id === matchedPersonal.id && a.activo
            ).length
          : 0;

        return {
          nombre,
          total: res.total,
          conteos: {
            pendiente: res.pendientes,
            en_sitio: res.enSitio,
            en_proceso: res.enProceso,
            instalado: res.instalados,
            observado: res.observados,
          },
          avancePonderadoPct: res.avancePonderadoPct,
          retrasados,
          matchedPersonal,
          asignacionesActivasCount,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [elementos, personal, asignaciones]);

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              Carga y avance por responsable / cuadrilla
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribución de elementos asignados y % ponderado por cuadrilla
            </p>
          </div>
        </div>
      </div>

      {resumenes.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
          No hay asignaciones registradas.
        </p>
      ) : (
        <div className="space-y-3.5">
          {resumenes.map((resp) => {
            const areaMeta = resp.matchedPersonal
              ? AREA_PERSONAL_META[resp.matchedPersonal.area]
              : null;
            const vinculoMeta = resp.matchedPersonal
              ? VINCULO_PERSONAL_META[resp.matchedPersonal.vinculo]
              : null;

            return (
              <div
                key={resp.nombre}
                className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {resp.nombre}
                    </span>
                    {resp.matchedPersonal && areaMeta && vinculoMeta && (
                      <>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${areaMeta.badgeClass}`}
                        >
                          {areaMeta.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${vinculoMeta.badgeClass}`}
                        >
                          {vinculoMeta.label}
                        </span>
                        {resp.asignacionesActivasCount > 0 && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            · {resp.asignacionesActivasCount}{" "}
                            {resp.asignacionesActivasCount === 1
                              ? "asignación"
                              : "asignaciones"}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {resp.avancePonderadoPct}% pond. ({resp.conteos.instalado}/
                      {resp.total} inst.)
                    </span>
                    {resp.retrasados > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold">
                        <AlertTriangle className="h-3 w-3" />
                        {resp.retrasados} obs/ret
                      </span>
                    )}
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-200/70 dark:bg-slate-700/70 overflow-hidden flex">
                  {ESTADOS_ORDEN.map((estado) => {
                    const count = resp.conteos[estado];
                    if (count === 0) return null;
                    return (
                      <div
                        key={estado}
                        style={{ width: `${(count / resp.total) * 100}%` }}
                        className={ESTADO_META[estado].barClass}
                        title={`${ESTADO_META[estado].label}: ${count}`}
                      />
                    );
                  })}
                </div>

                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {ESTADOS_ORDEN.map((estado) => {
                    const count = resp.conteos[estado];
                    if (count === 0) return null;
                    return (
                      <span
                        key={estado}
                        className="inline-flex items-center gap-1"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${ESTADO_META[estado].dotClass}`}
                        />
                        {ESTADO_META[estado].shortLabel}:{" "}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {count}
                        </strong>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
