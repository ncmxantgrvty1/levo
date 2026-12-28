"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  TrendingUp,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { THEME_STORAGE_KEY } from "@/components/layout/ThemeToggle";
import type { Elemento, HistorialElemento, Proyecto } from "@/lib/types/levo";
import { calcularProyeccionObra } from "@/lib/utils/avance";

interface AvanceProyeccionChartProps {
  proyecto: Proyecto;
  elementos: Elemento[];
  historial: HistorialElemento[];
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) callback();
  };
  window.addEventListener("levo-theme-change", callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("levo-theme-change", callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getIsDarkSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function subscribeNoop(): () => void {
  return () => {};
}

function formatDateLong(iso?: string | null): string {
  if (!iso) return "Por definir";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function AvanceProyeccionChart({
  proyecto,
  elementos,
  historial,
}: AvanceProyeccionChartProps) {
  const [collapsed, setCollapsed] = useState(false);

  const isDark = useSyncExternalStore(
    subscribeTheme,
    getIsDarkSnapshot,
    () => false
  );

  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const proyeccion = useMemo(
    () => calcularProyeccionObra(proyecto, elementos, historial),
    [proyecto, elementos, historial]
  );

  const todayPointLabel = useMemo(() => {
    return (
      proyeccion.serie.find((p) => p.fechaIso === proyeccion.fechaCorteIso)
        ?.label ?? null
    );
  }, [proyeccion]);

  const entregaPointLabel = useMemo(() => {
    return (
      proyeccion.serie.find((p) => p.fechaIso === proyeccion.fechaEntregaIso)
        ?.label ?? null
    );
  }, [proyeccion]);

  const gridStroke = isDark ? "#1e293b" : "#e2e8f0";
  const axisTickColor = isDark ? "#94a3b8" : "#64748b";
  const plannedColor = isDark ? "#64748b" : "#94a3b8";
  const realColor = isDark ? "#38bdf8" : "#0284c7";
  const projColor =
    proyeccion.estadoCronograma === "retraso"
      ? isDark
        ? "#fb7185"
        : "#e11d48"
      : isDark
      ? "#34d399"
      : "#059669";

  const statusBadge = useMemo(() => {
    if (proyeccion.estadoCronograma === "completada") {
      if (proyeccion.diasDesviacion > 0) {
        return {
          text: `Completada (+${proyeccion.diasDesviacion}d sobre fecha)`,
          classes:
            "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800",
          icon: CheckCircle2,
        };
      }
      return {
        text: "Obra completada (100%)",
        classes:
          "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
        icon: CheckCircle2,
      };
    }

    if (proyeccion.estadoCronograma === "retraso") {
      return {
        text: `+${proyeccion.diasDesviacion} ${
          proyeccion.diasDesviacion === 1 ? "día" : "días"
        } de retraso proyectado`,
        classes:
          "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
        icon: AlertTriangle,
      };
    }

    if (proyeccion.estadoCronograma === "en_plazo") {
      const holgura = Math.abs(proyeccion.diasDesviacion);
      return {
        text:
          holgura > 0
            ? `En plazo (${holgura} ${holgura === 1 ? "día" : "días"} de holgura)`
            : "En plazo contractual",
        classes:
          "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
        icon: CheckCircle2,
      };
    }

    return {
      text: "Sin avance registrado aún",
      classes:
        "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
      icon: CalendarClock,
    };
  }, [proyeccion]);

  const StatusIcon = statusBadge.icon;
  const velocidadSemanal = Number((proyeccion.velocidadDiariaPct * 7).toFixed(1));

  return (
    <section className="h-full flex flex-col justify-between bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Avance Real vs. Planificado y Proyección de Término
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inicio: {formatDateLong(proyeccion.fechaInicioIso)} · Entrega
              contractual: {formatDateLong(proyeccion.fechaEntregaIso)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge.classes}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            {statusBadge.text}
          </span>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
          >
            {collapsed ? (
              <>
                Mostrar curva
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Ocultar
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPIs de cronograma y ritmo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Avance real vs. plan hoy
          </span>
          <span className="mt-0.5 block text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
            {proyeccion.avanceActualPct}%{" "}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / {proyeccion.avancePlanificadoHoyPct}% plan
            </span>
          </span>
        </div>

        <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Ritmo promedio actual
          </span>
          <span className="mt-0.5 block text-sm sm:text-base font-bold text-sky-600 dark:text-sky-400 tabular-nums">
            {proyeccion.velocidadDiariaPct}%/día{" "}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              ({velocidadSemanal}%/sem)
            </span>
          </span>
        </div>

        <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Entrega contractual
          </span>
          <span className="mt-0.5 block text-sm font-bold text-slate-900 dark:text-white">
            {formatDateLong(proyeccion.fechaEntregaIso)}
          </span>
        </div>

        <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Término proyectado (100%)
          </span>
          <span
            className={`mt-0.5 block text-sm font-bold ${
              proyeccion.estadoCronograma === "retraso"
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {formatDateLong(proyeccion.fechaProyectadaIso)}
          </span>
        </div>
      </div>

      {!collapsed && (
        <div className="w-full h-64 sm:h-72 pt-1">
          {proyeccion.serie.length === 0 ? (
            <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Registra elementos en la obra para visualizar la curva de avance.
            </div>
          ) : !mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 dark:bg-slate-800/40 animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={proyeccion.serie}
                margin={{ top: 6, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                  minTickGap={18}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                  width={42}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#0f172a" : "#ffffff",
                    borderColor: isDark ? "#334155" : "#cbd5e1",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: isDark ? "#f1f5f9" : "#0f172a",
                    boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15)",
                  }}
                  labelStyle={{
                    fontWeight: 700,
                    marginBottom: "4px",
                    color: isDark ? "#f8fafc" : "#0f172a",
                  }}
                  labelFormatter={(_, payload) => {
                    const item = payload?.[0]?.payload as
                      | { fechaIso?: string }
                      | undefined;
                    return item?.fechaIso
                      ? `Fecha: ${formatDateLong(item.fechaIso)}`
                      : "";
                  }}
                  formatter={(value, name) => [
                    typeof value === "number" ? `${value}%` : "—",
                    String(name),
                  ]}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="plainline"
                  wrapperStyle={{
                    fontSize: "11px",
                    paddingBottom: "8px",
                    color: isDark ? "#cbd5e1" : "#334155",
                  }}
                />

                {todayPointLabel && (
                  <ReferenceLine
                    x={todayPointLabel}
                    stroke={isDark ? "#38bdf8" : "#0284c7"}
                    strokeDasharray="3 3"
                    strokeOpacity={0.7}
                    label={{
                      value: "Hoy",
                      position: "top",
                      fill: isDark ? "#7dd3fc" : "#0369a1",
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                )}

                {entregaPointLabel && (
                  <ReferenceLine
                    x={entregaPointLabel}
                    stroke={isDark ? "#94a3b8" : "#475569"}
                    strokeDasharray="4 4"
                    strokeOpacity={0.65}
                    label={{
                      value: "Entrega",
                      position: "insideBottomRight",
                      fill: isDark ? "#cbd5e1" : "#334155",
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="planificado"
                  name="Planificado"
                  stroke={plannedColor}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="real"
                  name="Avance real"
                  stroke={realColor}
                  strokeWidth={3}
                  dot={{ r: 3, strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="proyeccion"
                  name="Proyección al 100%"
                  stroke={projColor}
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </section>
  );
}
