"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Layers,
  Loader2,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CargaResponsable } from "@/components/gerencia/CargaResponsable";
import {
  DEMO_UPDATED_EVENT,
  createDemoAsignacion,
  createDemoPersonal,
  deleteDemoAsignacion,
  deleteDemoPersonal,
  loadDemoState,
  updateDemoAsignacion,
  updateDemoPersonal,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  AREA_PERSONAL_META,
  VINCULO_PERSONAL_META,
  sortPlanosPorPiso,
  type AreaPersonal,
  type AsignacionPersonal,
  type Elemento,
  type PerfilDisponible,
  type PerfilUsuario,
  type Personal,
  type Plano,
  type Proyecto,
  type VinculoPersonal,
} from "@/lib/types/levo";

interface EquipoClientProps {
  initialPersonal: Personal[];
  initialAsignaciones: AsignacionPersonal[];
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  perfilesDisponibles: PerfilDisponible[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

type EquipoTab = "directorio" | "asignaciones" | "carga";

export function EquipoClient({
  initialPersonal,
  initialAsignaciones,
  proyectos,
  planos,
  elementos,
  perfilesDisponibles,
  isDemoMode,
  userEmail,
  perfil,
}: EquipoClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<EquipoTab>("directorio");
  const [personalList, setPersonalList] = useState<Personal[]>(initialPersonal);
  const [asignacionesList, setAsignacionesList] =
    useState<AsignacionPersonal[]>(initialAsignaciones);
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);

  const [search, setSearch] = useState("");
  const [areaFiltro, setAreaFiltro] = useState<AreaPersonal | "todas">("todas");
  const [vinculoFiltro, setVinculoFiltro] = useState<
    VinculoPersonal | "todos"
  >("todos");
  const [soloActivos, setSoloActivos] = useState(true);

  const [selectedPersonalId, setSelectedPersonalId] = useState<string | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState<Personal | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Personal | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario Personal
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [documento, setDocumento] = useState("");
  const [vinculo, setVinculo] = useState<VinculoPersonal>("interno");
  const [area, setArea] = useState<AreaPersonal>("instalacion");
  const [cuadrilla, setCuadrilla] = useState("");
  const [especialidad, setEspecialidad] = useState("");
  const [telefono, setTelefono] = useState("");
  const [perfilId, setPerfilId] = useState<string>("");
  const [activo, setActivo] = useState(true);

  // Formulario nueva asignación (dentro del drawer de personal)
  const [asigProyectoId, setAsigProyectoId] = useState<string>(
    proyectos[0]?.id ?? ""
  );
  const [asigPlanoId, setAsigPlanoId] = useState<string>("");
  const [asigDepartamento, setAsigDepartamento] = useState("");
  const [asigRolEnObra, setAsigRolEnObra] = useState("supervisor");
  const [asigFechaInicio, setAsigFechaInicio] = useState("");
  const [savingAsig, setSavingAsig] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const sync = () => {
      const state = loadDemoState();
      setPersonalList(state.personal);
      setAsignacionesList(state.asignaciones);
      setProyectosList(state.proyectos);
      setPlanosList(state.planos);
      setElementosList(state.elementos);
    };

    sync();
    window.addEventListener(DEMO_UPDATED_EVENT, sync);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, sync);
  }, [isDemoMode]);

  const proyectoMap = useMemo(
    () => new Map(proyectosList.map((p) => [p.id, p])),
    [proyectosList]
  );
  const planoMap = useMemo(
    () => new Map(planosList.map((pl) => [pl.id, pl])),
    [planosList]
  );
  const perfilMap = useMemo(
    () => new Map(perfilesDisponibles.map((pf) => [pf.id, pf])),
    [perfilesDisponibles]
  );
  const personalMap = useMemo(
    () => new Map(personalList.map((p) => [p.id, p])),
    [personalList]
  );

  const selectedPersonal = useMemo(
    () => personalList.find((p) => p.id === selectedPersonalId) ?? null,
    [personalList, selectedPersonalId]
  );

  const planosParaAsig = useMemo(() => {
    if (!asigProyectoId) return [];
    return sortPlanosPorPiso(
      planosList.filter((pl) => pl.proyecto_id === asigProyectoId)
    );
  }, [planosList, asigProyectoId]);

  const stats = useMemo(() => {
    const activosCount = personalList.filter((p) => p.activo).length;
    const internosCount = personalList.filter(
      (p) => p.vinculo === "interno" && p.activo
    ).length;
    const externosCount = personalList.filter(
      (p) => p.vinculo === "externo" && p.activo
    ).length;
    const asignacionesActivas = asignacionesList.filter((a) => a.activo).length;

    return {
      total: personalList.length,
      activosCount,
      internosCount,
      externosCount,
      asignacionesActivas,
    };
  }, [personalList, asignacionesList]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return personalList.filter((p) => {
      if (soloActivos && !p.activo) return false;
      if (areaFiltro !== "todas" && p.area !== areaFiltro) return false;
      if (vinculoFiltro !== "todos" && p.vinculo !== vinculoFiltro) return false;
      if (q) {
        const hay = `${p.nombre_completo} ${p.cuadrilla ?? ""} ${p.especialidad ?? ""} ${p.documento ?? ""} ${p.telefono ?? ""}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [personalList, soloActivos, areaFiltro, vinculoFiltro, search]);

  function getAsignacionesPersonal(personalId: string): AsignacionPersonal[] {
    return asignacionesList.filter((a) => a.personal_id === personalId);
  }

  function getElementosDePersona(persona: Personal): Elemento[] {
    const nameLower = persona.nombre_completo.toLowerCase();
    const cuadrillaLower = persona.cuadrilla?.toLowerCase() ?? "";
    return elementosList.filter((el) => {
      const resp = el.responsable?.trim().toLowerCase() ?? "";
      if (!resp) return false;
      return (
        resp === nameLower ||
        (cuadrillaLower && resp === cuadrillaLower) ||
        resp.includes(nameLower)
      );
    });
  }

  function openCreateModal() {
    setEditingPersonal(null);
    setNombreCompleto("");
    setDocumento("");
    setVinculo("interno");
    setArea("instalacion");
    setCuadrilla("");
    setEspecialidad("");
    setTelefono("");
    setPerfilId("");
    setActivo(true);
    setErrorMsg(null);
    setModalOpen(true);
  }

  function openEditModal(persona: Personal) {
    setEditingPersonal(persona);
    setNombreCompleto(persona.nombre_completo);
    setDocumento(persona.documento ?? "");
    setVinculo(persona.vinculo);
    setArea(persona.area);
    setCuadrilla(persona.cuadrilla ?? "");
    setEspecialidad(persona.especialidad ?? "");
    setTelefono(persona.telefono ?? "");
    setPerfilId(persona.perfil_id ?? "");
    setActivo(persona.activo);
    setErrorMsg(null);
    setModalOpen(true);
  }

  async function handleSavePersonal(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!nombreCompleto.trim()) {
      setErrorMsg("Ingresa el nombre completo de la persona.");
      return;
    }

    const payload = {
      perfil_id: perfilId || null,
      nombre_completo: nombreCompleto.trim(),
      documento: documento.trim() || null,
      vinculo,
      area,
      cuadrilla: cuadrilla.trim() || null,
      especialidad: especialidad.trim() || null,
      telefono: telefono.trim() || null,
      activo,
    };

    setSaving(true);
    try {
      if (isDemoMode) {
        if (editingPersonal) {
          const updated = updateDemoPersonal(editingPersonal.id, payload);
          if (updated) {
            setPersonalList((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p))
            );
          }
        } else {
          const created = createDemoPersonal(payload);
          setPersonalList((prev) => [created, ...prev]);
          setSelectedPersonalId(created.id);
        }
        setModalOpen(false);
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setErrorMsg("Supabase no está configurado.");
        return;
      }

      if (editingPersonal) {
        const { data, error } = await supabase
          .from("personal")
          .update(payload)
          .eq("id", editingPersonal.id)
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo actualizar el registro.");
          return;
        }
        const updated = data as Personal;
        setPersonalList((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
      } else {
        const { data, error } = await supabase
          .from("personal")
          .insert(payload)
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo registrar al personal.");
          return;
        }
        const created = data as Personal;
        setPersonalList((prev) => [created, ...prev]);
        setSelectedPersonalId(created.id);
      }

      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeletePersonal() {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      if (isDemoMode) {
        deleteDemoPersonal(confirmDelete.id);
      } else {
        const supabase = tryCreateBrowserClient();
        if (!supabase) return;
        const { error } = await supabase
          .from("personal")
          .delete()
          .eq("id", confirmDelete.id);
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      }

      setPersonalList((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      setAsignacionesList((prev) =>
        prev.filter((a) => a.personal_id !== confirmDelete.id)
      );
      if (selectedPersonalId === confirmDelete.id) {
        setSelectedPersonalId(null);
      }
      setConfirmDelete(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAsignacion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPersonal || !asigProyectoId) return;

    const payload = {
      personal_id: selectedPersonal.id,
      proyecto_id: asigProyectoId,
      plano_id: asigPlanoId || null,
      departamento: asigDepartamento.trim() || null,
      rol_en_obra: asigRolEnObra.trim() || "supervisor",
      fecha_inicio: asigFechaInicio || null,
      fecha_fin: null,
      activo: true,
    };

    setSavingAsig(true);
    try {
      if (isDemoMode) {
        const created = createDemoAsignacion(payload);
        setAsignacionesList((prev) => [created, ...prev]);
      } else {
        const supabase = tryCreateBrowserClient();
        if (!supabase) return;
        const { data, error } = await supabase
          .from("asignaciones_personal")
          .insert(payload)
          .select()
          .single();

        if (error || !data) return;
        setAsignacionesList((prev) => [data as AsignacionPersonal, ...prev]);
        router.refresh();
      }

      setAsigPlanoId("");
      setAsigDepartamento("");
      setAsigFechaInicio("");
    } finally {
      setSavingAsig(false);
    }
  }

  async function handleToggleAsignacionActiva(asig: AsignacionPersonal) {
    const nextActivo = !asig.activo;
    if (isDemoMode) {
      const updated = updateDemoAsignacion(asig.id, { activo: nextActivo });
      if (updated) {
        setAsignacionesList((prev) =>
          prev.map((a) => (a.id === asig.id ? updated : a))
        );
      }
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("asignaciones_personal")
      .update({ activo: nextActivo })
      .eq("id", asig.id);
    if (!error) {
      setAsignacionesList((prev) =>
        prev.map((a) => (a.id === asig.id ? { ...a, activo: nextActivo } : a))
      );
      router.refresh();
    }
  }

  async function handleDeleteAsignacion(asigId: string) {
    if (isDemoMode) {
      deleteDemoAsignacion(asigId);
      setAsignacionesList((prev) => prev.filter((a) => a.id !== asigId));
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("asignaciones_personal")
      .delete()
      .eq("id", asigId);
    if (!error) {
      setAsignacionesList((prev) => prev.filter((a) => a.id !== asigId));
      router.refresh();
    }
  }

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Equipo"
      subtitle="Personal interno y externo, cuadrillas, asignaciones por obra/nivel/departamento y carga operativa"
    >
      <div className="space-y-5">
        {/* KPIs de Equipo */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Personal registrado
            </span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.activosCount}{" "}
              <span className="text-xs font-medium text-slate-400">
                / {stats.total}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Activos en nómina / padrón
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
              Personal interno
            </span>
            <p className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
              {stats.internosCount}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Planilla propia
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Externos / Subcontrata
            </span>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {stats.externosCount}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Cuadrillas o servicios externos
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Asignaciones activas
            </span>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.asignacionesActivas}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Participación vigente en obras
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
            {[
              {
                key: "directorio" as const,
                label: "Directorio de Personal",
                icon: Users,
                count: personalList.length,
              },
              {
                key: "asignaciones" as const,
                label: "Asignaciones en Obra",
                icon: Building2,
                count: asignacionesList.length,
              },
              {
                key: "carga" as const,
                label: "Carga por Cuadrilla",
                icon: Briefcase,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-slate-900 dark:bg-sky-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            Registrar persona
          </button>
        </div>

        {/* TAB 1: DIRECTORIO */}
        {activeTab === "directorio" && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar nombre, cuadrilla, DNI..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <select
                  value={areaFiltro}
                  onChange={(e) =>
                    setAreaFiltro(e.target.value as AreaPersonal | "todas")
                  }
                  aria-label="Filtrar por área"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
                >
                  <option value="todas">Todas las áreas</option>
                  {(Object.keys(AREA_PERSONAL_META) as AreaPersonal[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {AREA_PERSONAL_META[k].label}
                      </option>
                    )
                  )}
                </select>

                <select
                  value={vinculoFiltro}
                  onChange={(e) =>
                    setVinculoFiltro(
                      e.target.value as VinculoPersonal | "todos"
                    )
                  }
                  aria-label="Filtrar por vínculo"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
                >
                  <option value="todos">Interno y externo</option>
                  <option value="interno">Solo internos</option>
                  <option value="externo">Solo externos / subcontrata</option>
                </select>

                <label className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>Solo activos</span>
                  <input
                    type="checkbox"
                    checked={soloActivos}
                    onChange={(e) => setSoloActivos(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                </label>
              </div>
            </div>

            {filtrados.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                <Users className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No se encontró personal con los filtros actuales.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filtrados.map((persona) => {
                  const areaMeta = AREA_PERSONAL_META[persona.area];
                  const vinculoMeta = VINCULO_PERSONAL_META[persona.vinculo];
                  const asigs = getAsignacionesPersonal(persona.id).filter(
                    (a) => a.activo
                  );
                  const elemsPersona = getElementosDePersona(persona);
                  const linkedPerfil = persona.perfil_id
                    ? perfilMap.get(persona.perfil_id)
                    : null;

                  return (
                    <div
                      key={persona.id}
                      onClick={() => setSelectedPersonalId(persona.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedPersonalId(persona.id);
                        }
                      }}
                      className={`group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        !persona.activo ? "opacity-65" : ""
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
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
                            </div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate">
                              {persona.nombre_completo}
                            </h3>
                            {persona.cuadrilla && (
                              <p className="text-xs font-medium text-sky-700 dark:text-sky-300 truncate">
                                {persona.cuadrilla}
                              </p>
                            )}
                          </div>

                          {!persona.activo && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 shrink-0">
                              Inactivo
                            </span>
                          )}
                        </div>

                        {persona.especialidad && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {persona.especialidad}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {persona.telefono && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {persona.telefono}
                            </span>
                          )}
                          {linkedPerfil ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <ShieldCheck className="h-3 w-3" />
                              Cuenta LEVO ({linkedPerfil.rol ?? "usuario"})
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              Solo registro laboral
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                          {asigs.length}{" "}
                          {asigs.length === 1 ? "obra asig." : "obras asig."} ·{" "}
                          {elemsPersona.length} elem.
                        </span>
                        <span className="font-semibold text-sky-600 dark:text-sky-400">
                          Gestionar →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ASIGNACIONES EN OBRA */}
        {activeTab === "asignaciones" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Asignaciones por obra, nivel y departamento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Historial completo de participación del personal. Selecciona a
                una persona del directorio para crear nuevas asignaciones.
              </p>
            </div>

            {asignacionesList.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 p-8 text-center">
                Aún no hay asignaciones registradas.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {asignacionesList.map((asig) => {
                  const persona = personalMap.get(asig.personal_id);
                  const obra = proyectoMap.get(asig.proyecto_id);
                  const plano = asig.plano_id
                    ? planoMap.get(asig.plano_id)
                    : null;

                  return (
                    <div
                      key={asig.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              persona && setSelectedPersonalId(persona.id)
                            }
                            className="font-bold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            {persona?.nombre_completo ?? "Personal"}
                          </button>
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold">
                            {asig.rol_en_obra || "supervisor"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              asig.activo
                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {asig.activo ? "Vigente" : "Finalizada"}
                          </span>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300">
                          <strong>{obra?.nombre ?? "Obra"}</strong>
                          {plano ? ` · ${plano.piso}` : " · Toda la obra"}
                          {asig.departamento ? ` · ${asig.departamento}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAsignacionActiva(asig)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          {asig.activo ? "Finalizar" : "Reactivar"}
                        </button>
                        {obra && (
                          <Link
                            href={`/obras/${obra.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold"
                          >
                            Obra
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CARGA POR CUADRILLA (DATOS REALES) */}
        {activeTab === "carga" && (
          <CargaResponsable
            elementos={elementosList}
            personal={personalList}
            asignaciones={asignacionesList}
          />
        )}
      </div>

      {/* Drawer de Persona y sus Asignaciones */}
      {selectedPersonal && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-slate-950/55 backdrop-blur-[1px]"
          onClick={() => setSelectedPersonalId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[500px] max-h-[90vh] md:max-h-full bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-none md:rounded-l-2xl shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      AREA_PERSONAL_META[selectedPersonal.area].badgeClass
                    }`}
                  >
                    {AREA_PERSONAL_META[selectedPersonal.area].label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      VINCULO_PERSONAL_META[selectedPersonal.vinculo].badgeClass
                    }`}
                  >
                    {VINCULO_PERSONAL_META[selectedPersonal.vinculo].label}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 truncate">
                  {selectedPersonal.nombre_completo}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedPersonal.cuadrilla ||
                    selectedPersonal.especialidad ||
                    "Personal operativo"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPersonalId(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Acciones */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedPersonal)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar ficha
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(selectedPersonal)}
                  className="h-10 px-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>

              {/* Ficha laboral vs cuenta LEVO */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">Documento</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {selectedPersonal.documento || "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">Teléfono</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {selectedPersonal.telefono || "—"}
                  </span>
                </div>
                <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">
                    Cuenta de usuario en LEVO
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 mt-0.5">
                    {selectedPersonal.perfil_id &&
                    perfilMap.get(selectedPersonal.perfil_id) ? (
                      <>
                        <BadgeCheck className="h-4 w-4 text-emerald-500" />
                        {perfilMap.get(selectedPersonal.perfil_id)
                          ?.nombre_completo ?? "Usuario vinculado"}{" "}
                        (
                        {perfilMap.get(selectedPersonal.perfil_id)?.rol ??
                          "perfil"}
                        )
                      </>
                    ) : (
                      "Sin cuenta de acceso (solo ficha operativa/laboral)"
                    )}
                  </span>
                </div>
              </div>

              {/* Asignaciones de esta persona */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-sky-500" />
                  Asignaciones en obras (
                  {getAsignacionesPersonal(selectedPersonal.id).length})
                </h3>

                <div className="space-y-2">
                  {getAsignacionesPersonal(selectedPersonal.id).map((asig) => {
                    const obra = proyectoMap.get(asig.proyecto_id);
                    const plano = asig.plano_id
                      ? planoMap.get(asig.plano_id)
                      : null;
                    return (
                      <div
                        key={asig.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {obra?.nombre ?? "Obra"}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                                asig.activo
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              {asig.activo ? "Activa" : "Cerrada"}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">
                            Rol: <strong>{asig.rol_en_obra ?? "supervisor"}</strong>
                            {plano ? ` · ${plano.piso}` : " · Toda la obra"}
                            {asig.departamento ? ` · ${asig.departamento}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleAsignacionActiva(asig)}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                          >
                            {asig.activo ? "Cerrar" : "Activar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAsignacion(asig.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Nueva asignación */}
                {proyectosList.length > 0 && (
                  <form
                    onSubmit={handleAddAsignacion}
                    className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2"
                  >
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Asignar a obra / nivel / departamento
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        required
                        value={asigProyectoId}
                        onChange={(e) => {
                          setAsigProyectoId(e.target.value);
                          setAsigPlanoId("");
                        }}
                        className="col-span-2 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Seleccionar obra...</option>
                        {proyectosList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.codigo} · {p.nombre}
                          </option>
                        ))}
                      </select>

                      <select
                        value={asigPlanoId}
                        onChange={(e) => setAsigPlanoId(e.target.value)}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Toda la obra (todos los niveles)</option>
                        {planosParaAsig.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.piso}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={asigDepartamento}
                        onChange={(e) => setAsigDepartamento(e.target.value)}
                        placeholder="Dpto./zona (opcional)"
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />

                      <input
                        type="text"
                        value={asigRolEnObra}
                        onChange={(e) => setAsigRolEnObra(e.target.value)}
                        placeholder="Rol en obra (ej. supervisor)"
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />

                      <input
                        type="date"
                        value={asigFechaInicio}
                        onChange={(e) => setAsigFechaInicio(e.target.value)}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={savingAsig || !asigProyectoId}
                        className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        {savingAsig && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        Guardar asignación
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Personal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingPersonal
                      ? "Editar ficha de personal"
                      : "Registrar persona en equipo"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Registro operativo independiente de la cuenta de usuario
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
              onSubmit={handleSavePersonal}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreCompleto}
                    onChange={(e) => setNombreCompleto(e.target.value)}
                    placeholder="Luis Mendoza"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Vínculo laboral *
                  </label>
                  <select
                    value={vinculo}
                    onChange={(e) =>
                      setVinculo(e.target.value as VinculoPersonal)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="interno">Interno (planilla propia)</option>
                    <option value="externo">Externo / Subcontrata</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Área *
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value as AreaPersonal)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(AREA_PERSONAL_META) as AreaPersonal[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {AREA_PERSONAL_META[k].label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cuadrilla / Frente
                  </label>
                  <input
                    type="text"
                    value={cuadrilla}
                    onChange={(e) => setCuadrilla(e.target.value)}
                    placeholder="Cuadrilla Alpha (L. Mendoza)"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Especialidad / Cargo
                  </label>
                  <input
                    type="text"
                    value={especialidad}
                    onChange={(e) => setEspecialidad(e.target.value)}
                    placeholder="Instalador muro cortina / DVH"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    DNI / Documento
                  </label>
                  <input
                    type="text"
                    value={documento}
                    onChange={(e) => setDocumento(e.target.value)}
                    placeholder="41239874"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="+51 981 200 111"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Vincular con cuenta de usuario LEVO (opcional)
                  </label>
                  <select
                    value={perfilId}
                    onChange={(e) => setPerfilId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">
                      Sin cuenta de usuario (solo registro operativo)
                    </option>
                    {perfilesDisponibles.map((pf) => (
                      <option key={pf.id} value={pf.id}>
                        {pf.nombre_completo || pf.id} (
                        {pf.rol || "sin rol"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activo}
                      onChange={(e) => setActivo(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Personal activo en operaciones
                  </label>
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
                  {editingPersonal ? "Guardar cambios" : "Registrar persona"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminación */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !saving && setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Eliminar registro de personal
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  ¿Confirmas eliminar a{" "}
                  <strong>{confirmDelete.nombre_completo}</strong> y sus
                  asignaciones en obra?
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDelete(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmDeletePersonal}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
