"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Users } from "lucide-react";
import {
  ESTADO_META,
  ESTADOS_ORDEN,
  type Elemento,
  type EstadoElemento,
} from "@/lib/types/levo";

interface CargaResponsableProps {
  elementos: Elemento[];
}

interface ResumenResponsable {
  nombre: string;
  total: number;
  conteos: Record<EstadoElemento, number>;
  retrasados: number;
}

export function CargaResponsable({ elementos }: CargaResponsableProps) {
  const resumenes = useMemo<ResumenResponsable[]>(() => {
    const map = new Map<string, ResumenResponsable>();

    for (const el of elementos) {
      const nombre = el.responsable?.trim() || "Sin asignar";
      let item = map.get(nombre);
      if (!item) {
        item = {
          nombre,
          total: 0,
          conteos: {
            pendiente: 0,
            en_sitio: 0,
            en_proceso: 0,
            instalado: 0,
            observado: 0,
          },
          retrasados: 0,
        };
        map.set(nombre, item);
      }
      item.total += 1;
      item.conteos[el.estado] += 1;
      if (el.estado === "observado" || el.dias_retraso > 0) {
        item.retrasados += 1;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [elementos]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Carga por responsable
            </h2>
            <p className="text-xs text-slate-500">
              Distribución de elementos asignados por cuadrilla
            </p>
          </div>
        </div>
      </div>

      {resumenes.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">
          No hay asignaciones registradas.
        </p>
      ) : (
        <div className="space-y-3.5">
          {resumenes.map((resp) => {
            const pctInst =
              resp.total > 0
                ? Math.round((resp.conteos.instalado / resp.total) * 100)
                : 0;

            return (
              <div
                key={resp.nombre}
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-semibold text-slate-800 truncate">
                    {resp.nombre}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {resp.conteos.instalado}/{resp.total} ({pctInst}%)
                    </span>
                    {resp.retrasados > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                        <AlertTriangle className="h-3 w-3" />
                        {resp.retrasados} obs/ret
                      </span>
                    )}
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-200/70 overflow-hidden flex">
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

                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  {ESTADOS_ORDEN.map((estado) => {
                    const count = resp.conteos[estado];
                    if (count === 0) return null;
                    return (
                      <span key={estado} className="inline-flex items-center gap-1">
                        <span
                          className={`h-2 w-2 rounded-full ${ESTADO_META[estado].dotClass}`}
                        />
                        {ESTADO_META[estado].shortLabel}:{" "}
                        <strong className="text-slate-800">{count}</strong>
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
