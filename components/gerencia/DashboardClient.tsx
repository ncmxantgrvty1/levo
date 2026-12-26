"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Plus,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CargaResponsable } from "@/components/gerencia/CargaResponsable";
import { EstadoProgressBar } from "@/components/gerencia/EstadoProgressBar";
import { MatrizElevacion } from "@/components/gerencia/MatrizElevacion";
import { NuevaObraModal } from "@/components/gerencia/NuevaObraModal";
import {
  DEMO_UPDATED_EVENT,
  loadDemoState,
} from "@/lib/demo/demo-store";
import type {
  Elemento,
  EstadoElemento,
  PerfilUsuario,
  Proyecto,
} from "@/lib/types/levo";

interface DashboardClientProps {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function DashboardClient({
  proyectos,
  elementos,
  isDemoMode,
  userEmail,
  perfil,
}: DashboardClientProps) {
  const router = useRouter();
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [selectedProyectoId, setSelectedProyectoId] = useState<string>(
    proyectos[0]?.id ?? "todos"
  );
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoElemento | "todos">(
    "todos"
  );
  const [nuevaObraOpen, setNuevaObraOpen] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const syncFromDemo = () => {
      const state = loadDemoState();
      setProyectosList(state.proyectos);
      setElementosList(state.elementos);
      setSelectedProyectoId((prev) => {
        if (prev === "todos") return prev;
        return state.proyectos.some((p) => p.id === prev)
          ? prev
          : state.proyectos[0]?.id ?? "todos";
      });
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  const elementosProyecto = useMemo(() => {
    if (selectedProyectoId === "todos") return elementosList;
    return elementosList.filter((e) => e.proyecto_id === selectedProyectoId);
  }, [elementosList, selectedProyectoId]);

  const elementosFiltrados = useMemo(() => {
    if (estadoFiltro === "todos") return elementosProyecto;
    return elementosProyecto.filter((e) => e.estado === estadoFiltro);
  }, [elementosProyecto, estadoFiltro]);

  const stats = useMemo(() => {
    const total = elementosProyecto.length;
    const instalados = elementosProyecto.filter(
      (e) => e.estado === "instalado"
    ).length;
    const activos = elementosProyecto.filter(
      (e) => e.estado === "en_sitio" || e.estado === "en_proceso"
    ).length;
    const observados = elementosProyecto.filter(
      (e) => e.estado === "observado" || e.dias_retraso > 0
    ).length;
    const pct = total > 0 ? Math.round((instalados / total) * 100) : 0;

    return { total, instalados, activos, observados, pct };
  }, [elementosProyecto]);

  const activeProyecto =
    proyectosList.find((p) => p.id === selectedProyectoId) ?? proyectosList[0];

  function handleObraCreada(nuevaObra: Proyecto) {
    setProyectosList((prev) => [nuevaObra, ...prev]);
    setSelectedProyectoId(nuevaObra.id);
    setNuevaObraOpen(false);
    router.push(`/obras/${nuevaObra.id}`);
    router.refresh();
  }

  return (
    <AppShell
      activeProyectoId={activeProyecto?.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Panel Gerencial de Avance"
      subtitle="Control consolidado de carpintería de vidrio y aluminio en obra"
    >
      <div className="space-y-5">
        {/* Selector de obra y acceso rápido a plano en campo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="proyecto-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Obra activa
              </label>
              <select
                id="proyecto-select"
                value={selectedProyectoId}
                onChange={(e) => {
                  setSelectedProyectoId(e.target.value);
                  setEstadoFiltro("todos");
                }}
                className="w-full sm:w-auto font-bold text-slate-900 text-sm sm:text-base bg-transparent focus:outline-none cursor-pointer"
              >
                {proyectosList.length === 0 ? (
                  <option value="todos">Sin obras registradas</option>
                ) : (
                  proyectosList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} · {p.nombre}
                    </option>
                  ))
                )}
                {proyectosList.length > 1 && (
                  <option value="todos">
                    Todas las obras ({proyectosList.length})
                  </option>
                )}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNuevaObraOpen(true)}
              className="h-10 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              Nueva obra
            </button>
            {activeProyecto && (
              <Link
                href={`/obras/${activeProyecto.id}`}
                className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MapPin className="h-4 w-4 text-sky-400" />
                Abrir plano interactivo
              </Link>
            )}
            <Link
              href="/actividades"
              className="h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Retrasos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Estado vacío para empresa nueva sin obras o panel gerencial */}
        {proyectosList.length === 0 ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-xs">
            <div className="h-14 w-14 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 mx-auto mb-4">
              <Building2 className="h-7 w-7" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {perfil?.empresa?.nombre
                ? `Bienvenido a ${perfil.empresa.nombre}.`
                : "Bienvenido a levo."}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto">
              Aún no tienes obras registradas — crea tu primera obra para
              empezar.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setNuevaObraOpen(true)}
                className="h-11 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <Plus className="h-4 w-4" />
                + Nueva obra
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Tarjetas KPI */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Total vanos</span>
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                  {stats.total}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Ventanas, mamparas, puertas y MC
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-emerald-700 text-xs font-medium">
                  <span>Instalados</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">
                  {stats.instalados}{" "}
                  <span className="text-sm font-semibold text-emerald-500">
                    ({stats.pct}%)
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Sellados y liberados en obra
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-amber-700 text-xs font-medium">
                  <span>En sitio / proceso</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                  {stats.activos}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Frentes activos de montaje
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-rose-700 text-xs font-medium">
                  <span>Observados / retraso</span>
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                </div>
                <p className="text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">
                  {stats.observados}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Requieren atención de supervisión
                </p>
              </div>
            </div>

            {/* Barra apilada multi-estado */}
            <EstadoProgressBar
              elementos={elementosProyecto}
              selectedEstado={estadoFiltro}
              onSelectEstado={setEstadoFiltro}
            />

            {/* Matriz de elevación + Carga por responsable */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <MatrizElevacion elementos={elementosFiltrados} />
              </div>
              <div className="lg:col-span-5">
                <CargaResponsable elementos={elementosProyecto} />
              </div>
            </div>
          </>
        )}
      </div>

      <NuevaObraModal
        isOpen={nuevaObraOpen}
        isDemoMode={isDemoMode}
        onClose={() => setNuevaObraOpen(false)}
        onCreated={handleObraCreada}
      />
    </AppShell>
  );
}
