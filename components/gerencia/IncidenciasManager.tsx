"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import {
  createDemoIncidencia,
  deleteDemoIncidencia,
  updateDemoIncidencia,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  ESTADO_INCIDENCIA_META,
  SEVERIDAD_INCIDENCIA_META,
  TIPO_INCIDENCIA_META,
  sortPlanosPorPiso,
  type Elemento,
  type EstadoIncidencia,
  type Incidencia,
  type Personal,
  type Plano,
  type Proyecto,
  type SeveridadIncidencia,
  type TipoIncidencia,
} from "@/lib/types/levo";

interface IncidenciasManagerProps {
  incidencias: Incidencia[];
  proyectos: Proyecto[];
  planos?: Plano[];
  elementos: Elemento[];
  personal: Personal[];
  fixedProyectoId?: string;
  isDemoMode: boolean;
  onIncidenciaCreated?: (inc: Incidencia) => void;
  onIncidenciaUpdated?: (inc: Incidencia) => void;
  onIncidenciaDeleted?: (id: string) => void;
}

const ESTADOS_INC: EstadoIncidencia[] = [
  "abierta",
  "en_gestion",
  "resuelta",
  "cerrada",
];

export function IncidenciasManager({
  incidencias,
  proyectos,
  planos = [],
  elementos,
  personal,
  fixedProyectoId,
  isDemoMode,
  onIncidenciaCreated,
  onIncidenciaUpdated,
  onIncidenciaDeleted,
}: IncidenciasManagerProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoIncidencia | "todas">(
    "todas"
  );
  const [severidadFiltro, setSeveridadFiltro] = useState<
    SeveridadIncidencia | "todas"
  >("todas");
  const [proyectoFiltro, setProyectoFiltro] = useState<string>(
    fixedProyectoId ?? "todos"
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingInc, setEditingInc] = useState<Incidencia | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Campos formulario
  const [proyectoId, setProyectoId] = useState<string>(
    fixedProyectoId ?? proyectos[0]?.id ?? ""
  );
  const [planoId, setPlanoId] = useState<string>("");
  const [elementoId, setElementoId] = useState<string>("");
  const [tipo, setTipo] = useState<TipoIncidencia>("observacion");
  const [severidad, setSeveridad] = useState<SeveridadIncidencia>("media");
  const [estado, setEstado] = useState<EstadoIncidencia>("abierta");
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [responsableId, setResponsableId] = useState<string>("");
  const [fechaCompromiso, setFechaCompromiso] = useState("");

  const proyectoMap = useMemo(
    () => new Map(proyectos.map((p) => [p.id, p])),
    [proyectos]
  );
  const planoMap = useMemo(
    () => new Map(planos.map((pl) => [pl.id, pl])),
    [planos]
  );
  const elementoMap = useMemo(
    () => new Map(elementos.map((e) => [e.id, e])),
    [elementos]
  );
  const personalMap = useMemo(
    () => new Map(personal.map((p) => [p.id, p])),
    [personal]
  );

  const scopedIncidencias = useMemo(() => {
    if (!fixedProyectoId) return incidencias;
    return incidencias.filter((i) => i.proyecto_id === fixedProyectoId);
  }, [incidencias, fixedProyectoId]);

  const stats = useMemo(() => {
    const abiertas = scopedIncidencias.filter(
      (i) => i.estado === "abierta"
    ).length;
    const enGestion = scopedIncidencias.filter(
      (i) => i.estado === "en_gestion"
    ).length;
    const criticas = scopedIncidencias.filter(
      (i) =>
        (i.severidad === "alta" || i.severidad === "critica") &&
        (i.estado === "abierta" || i.estado === "en_gestion")
    ).length;
    const resueltas = scopedIncidencias.filter(
      (i) => i.estado === "resuelta" || i.estado === "cerrada"
    ).length;
    return { abiertas, enGestion, criticas, resueltas };
  }, [scopedIncidencias]);

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedIncidencias.filter((inc) => {
      if (
        !fixedProyectoId &&
        proyectoFiltro !== "todos" &&
        inc.proyecto_id !== proyectoFiltro
      ) {
        return false;
      }
      if (estadoFiltro !== "todas" && inc.estado !== estadoFiltro) return false;
      if (severidadFiltro !== "todas" && inc.severidad !== severidadFiltro) {
        return false;
      }
      if (q) {
        const el = inc.elemento_id ? elementoMap.get(inc.elemento_id) : null;
        const obra = proyectoMap.get(inc.proyecto_id);
        const resp = inc.responsable_id
          ? personalMap.get(inc.responsable_id)
          : null;
        const hay = `${inc.titulo} ${inc.descripcion ?? ""} ${el?.codigo ?? ""} ${obra?.nombre ?? ""} ${resp?.nombre_completo ?? ""}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    scopedIncidencias,
    fixedProyectoId,
    proyectoFiltro,
    estadoFiltro,
    severidadFiltro,
    search,
    elementoMap,
    proyectoMap,
    personalMap,
  ]);

  const planosForForm = useMemo(() => {
    if (!proyectoId) return [];
    return sortPlanosPorPiso(
      planos.filter((pl) => pl.proyecto_id === proyectoId)
    );
  }, [planos, proyectoId]);

  const elementosForForm = useMemo(() => {
    if (!proyectoId) return [];
    return elementos.filter((el) => {
      if (el.proyecto_id !== proyectoId) return false;
      if (planoId && el.plano_id && el.plano_id !== planoId) return false;
      return true;
    });
  }, [elementos, proyectoId, planoId]);

  function openCreateModal() {
    setEditingInc(null);
    setProyectoId(fixedProyectoId ?? proyectos[0]?.id ?? "");
    setPlanoId("");
    setElementoId("");
    setTipo("observacion");
    setSeveridad("media");
    setEstado("abierta");
    setTitulo("");
    setDescripcion("");
    setResponsableId("");
    setFechaCompromiso("");
    setErrorMsg(null);
    setModalOpen(true);
  }

  function openEditModal(inc: Incidencia) {
    setEditingInc(inc);
    setProyectoId(inc.proyecto_id);
    setPlanoId(inc.plano_id ?? "");
    setElementoId(inc.elemento_id ?? "");
    setTipo(inc.tipo);
    setSeveridad(inc.severidad);
    setEstado(inc.estado);
    setTitulo(inc.titulo);
    setDescripcion(inc.descripcion ?? "");
    setResponsableId(inc.responsable_id ?? "");
    setFechaCompromiso(inc.fecha_compromiso ?? "");
    setErrorMsg(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!proyectoId || !titulo.trim()) {
      setErrorMsg("Selecciona una obra e ingresa un título para la incidencia.");
      return;
    }

    const payload = {
      proyecto_id: proyectoId,
      plano_id: planoId || null,
      elemento_id: elementoId || null,
      tipo,
      severidad,
      estado,
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      responsable_id: responsableId || null,
      fecha_compromiso: fechaCompromiso || null,
    };

    setSaving(true);
    try {
      if (isDemoMode) {
        if (editingInc) {
          const updated = updateDemoIncidencia(editingInc.id, payload);
          if (updated) onIncidenciaUpdated?.(updated);
        } else {
          const created = createDemoIncidencia(payload);
          onIncidenciaCreated?.(created);
        }
        setModalOpen(false);
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setErrorMsg("Supabase no está configurado.");
        return;
      }

      if (editingInc) {
        const { data, error } = await supabase
          .from("incidencias")
          .update(payload)
          .eq("id", editingInc.id)
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo actualizar la incidencia.");
          return;
        }
        onIncidenciaUpdated?.(data as Incidencia);
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { data, error } = await supabase
          .from("incidencias")
          .insert({
            ...payload,
            ...(user ? { created_by: user.id } : {}),
          })
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo registrar la incidencia.");
          return;
        }
        onIncidenciaCreated?.(data as Incidencia);
      }

      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickEstado(inc: Incidencia, nextEstado: EstadoIncidencia) {
    if (inc.estado === nextEstado) return;
    if (isDemoMode) {
      const updated = updateDemoIncidencia(inc.id, { estado: nextEstado });
      if (updated) onIncidenciaUpdated?.(updated);
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("incidencias")
      .update({ estado: nextEstado })
      .eq("id", inc.id)
      .select()
      .single();
    if (!error && data) {
      onIncidenciaUpdated?.(data as Incidencia);
      router.refresh();
    }
  }

  async function handleDelete(incId: string) {
    if (isDemoMode) {
      deleteDemoIncidencia(incId);
      onIncidenciaDeleted?.(incId);
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;
    const { error } = await supabase
      .from("incidencias")
      .delete()
      .eq("id", incId);
    if (!error) {
      onIncidenciaDeleted?.(incId);
      router.refresh();
    }
  }

  return (
    <section className="space-y-4">
      {/* KPIs rápidos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
            Abiertas
          </span>
          <p className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
            {stats.abiertas}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            En gestión
          </span>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
            {stats.enGestion}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Alta / Crítica activas
          </span>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {stats.criticas}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Resueltas / Cerradas
          </span>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
            {stats.resueltas}
          </p>
        </div>
      </div>

      {/* Filtros y botón crear */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench className="h-4 w-4 text-sky-500" />
              Incidencias y Reposiciones
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Vidrios rotos, errores de vano, falta de accesorios y reposiciones
              en curso
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            Nueva incidencia
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título, código, responsable..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          {!fixedProyectoId && (
            <select
              value={proyectoFiltro}
              onChange={(e) => setProyectoFiltro(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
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
            value={estadoFiltro}
            onChange={(e) =>
              setEstadoFiltro(e.target.value as EstadoIncidencia | "todas")
            }
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
          >
            <option value="todas">Todos los estados</option>
            {ESTADOS_INC.map((est) => (
              <option key={est} value={est}>
                {ESTADO_INCIDENCIA_META[est].label}
              </option>
            ))}
          </select>

          <select
            value={severidadFiltro}
            onChange={(e) =>
              setSeveridadFiltro(
                e.target.value as SeveridadIncidencia | "todas"
              )
            }
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
          >
            <option value="todas">Todas las severidades</option>
            {(
              Object.keys(SEVERIDAD_INCIDENCIA_META) as SeveridadIncidencia[]
            ).map((s) => (
              <option key={s} value={s}>
                Severidad: {SEVERIDAD_INCIDENCIA_META[s].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de incidencias */}
      {filtradas.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No hay incidencias registradas con los filtros seleccionados.
        </div>
      ) : (
        <div className="space-y-3">
          {filtradas.map((inc) => {
            const obra = proyectoMap.get(inc.proyecto_id);
            const plano = inc.plano_id ? planoMap.get(inc.plano_id) : null;
            const elem = inc.elemento_id
              ? elementoMap.get(inc.elemento_id)
              : null;
            const resp = inc.responsable_id
              ? personalMap.get(inc.responsable_id)
              : null;
            const sevMeta = SEVERIDAD_INCIDENCIA_META[inc.severidad];
            const estMeta = ESTADO_INCIDENCIA_META[inc.estado];
            const tipoMeta = TIPO_INCIDENCIA_META[inc.tipo];

            return (
              <div
                key={inc.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sevMeta.badgeClass}`}
                      >
                        {sevMeta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${estMeta.badgeClass}`}
                      >
                        {estMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                        {tipoMeta.label}
                      </span>
                      {elem && (
                        <Link
                          href={`/obras/${inc.proyecto_id}?elemento=${elem.id}`}
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[10px] font-bold hover:underline"
                        >
                          {elem.codigo}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {inc.titulo}
                    </h3>

                    {inc.descripcion && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {inc.descripcion}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                      {obra && <span>{obra.nombre}</span>}
                      {plano && <span>· {plano.piso}</span>}
                      {resp && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {resp.nombre_completo}
                        </span>
                      )}
                      {inc.fecha_compromiso && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarClock className="h-3 w-3" />
                          Compromiso: {inc.fecha_compromiso}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(inc)}
                      title="Editar incidencia"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(inc.id)}
                      title="Eliminar incidencia"
                      className="p-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Cambio rápido de estado */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400 mr-1">
                    Cambiar estado:
                  </span>
                  {ESTADOS_INC.map((st) => {
                    const active = inc.estado === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleQuickEstado(inc, st)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? ESTADO_INCIDENCIA_META[st].badgeClass
                            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }`}
                      >
                        {ESTADO_INCIDENCIA_META[st].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Incidencia */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingInc ? "Editar incidencia" : "Registrar incidencia"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Seguimiento de reposiciones, daños y bloqueos en obra
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Obra *
                  </label>
                  <select
                    required
                    disabled={Boolean(fixedProyectoId)}
                    value={proyectoId}
                    onChange={(e) => {
                      setProyectoId(e.target.value);
                      setPlanoId("");
                      setElementoId("");
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-70"
                  >
                    <option value="">Seleccionar obra...</option>
                    {proyectos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.codigo} · {p.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nivel / Plano (opcional)
                  </label>
                  <select
                    value={planoId}
                    onChange={(e) => {
                      setPlanoId(e.target.value);
                      setElementoId("");
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Sin nivel específico</option>
                    {planosForForm.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.piso}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Elemento vinculado (opcional)
                  </label>
                  <select
                    value={elementoId}
                    onChange={(e) => setElementoId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Incidencia general de obra</option>
                    {elementosForForm.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.codigo} ({el.piso} · {el.zona})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo *
                  </label>
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value as TipoIncidencia)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(TIPO_INCIDENCIA_META) as TipoIncidencia[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {TIPO_INCIDENCIA_META[k].label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Severidad *
                  </label>
                  <select
                    value={severidad}
                    onChange={(e) =>
                      setSeveridad(e.target.value as SeveridadIncidencia)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {(
                      Object.keys(
                        SEVERIDAD_INCIDENCIA_META
                      ) as SeveridadIncidencia[]
                    ).map((k) => (
                      <option key={k} value={k}>
                        {SEVERIDAD_INCIDENCIA_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Responsable asignado
                  </label>
                  <select
                    value={responsableId}
                    onChange={(e) => setResponsableId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Por asignar</option>
                    {personal
                      .filter((p) => p.activo)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre_completo}
                          {p.cuadrilla ? ` · ${p.cuadrilla}` : ""}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha compromiso
                  </label>
                  <input
                    type="date"
                    value={fechaCompromiso}
                    onChange={(e) => setFechaCompromiso(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Título de la incidencia *
                  </label>
                  <input
                    type="text"
                    required
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ej. Cristal DVH astillado en esquina inferior"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Descripción y acción requerida
                  </label>
                  <textarea
                    rows={3}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Detalles técnicos, medidas de reposición o coordinación con obra civil..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {editingInc ? "Guardar cambios" : "Registrar incidencia"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
