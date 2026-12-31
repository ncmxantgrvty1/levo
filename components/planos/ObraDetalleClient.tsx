"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  Building,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Columns2,
  DoorOpen,
  FileText,
  Grid2x2,
  History,
  ImageUp,
  Layers,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageSquarePlus,
  MoreVertical,
  Move,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { AvanceProyeccionChart } from "@/components/gerencia/AvanceProyeccionChart";
import { CargaResponsable } from "@/components/gerencia/CargaResponsable";
import { IncidenciasManager } from "@/components/gerencia/IncidenciasManager";
import { MapaAvanceHeatmap } from "@/components/gerencia/MapaAvanceHeatmap";
import { TablaRetrasos } from "@/components/gerencia/TablaRetrasos";
import {
  ElementoDrawer,
  type ElementoActionMode,
} from "@/components/planos/ElementoDrawer";
import { GeminiPlanoImporter } from "@/components/planos/GeminiPlanoImporter";
import { NuevoNivelModal } from "@/components/planos/NuevoNivelModal";
import { PlanoViewer } from "@/components/planos/PlanoViewer";
import {
  DEMO_UPDATED_EVENT,
  addDemoDepartamentoToNivel,
  applyDemoFechaEntregaToElementos,
  createElemento as createDemoElemento,
  createPlano as createDemoPlano,
  deleteDemoDepartamento,
  deleteDemoPlano,
  deleteElemento as deleteDemoElemento,
  fileToDemoUrl,
  getDemoObraDetail,
  loadDemoState,
  renameDemoDepartamento,
  setDemoDepartamentoTipologia,
  setDemoFechaEntregaDefault,
  updateDemoPlano,
  updateElementoEstado as updateDemoElementoEstado,
  updateElementoUbicacion as updateDemoElementoUbicacion,
  updatePlanoArchivo as updateDemoPlanoArchivo,
  updateDemoProyecto,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { archivePreviousPlanoVersion } from "@/lib/supabase/plano-versiones";
import {
  readImageDimensions,
  uploadPlanoArchivo,
} from "@/lib/supabase/storage";
import {
  AREA_PERSONAL_META,
  DEPARTAMENTO_SIN_ASIGNAR,
  ESTADO_META,
  PROYECTO_ESTADO_META,
  TIPOLOGIAS_SUGERIDAS,
  getEstadoMeta,
  getTipoMeta,
  inferTipologiaDepartamento,
  normalizeDepartamento,
  normalizeTipoElemento,
  sortPlanosPorPiso,
  type AsignacionPersonal,
  type Cliente,
  type Elemento,
  type EstadoElemento,
  type EstadoProyecto,
  type GeminiElementoSugerido,
  type HistorialElemento,
  type Incidencia,
  type PerfilUsuario,
  type Personal,
  type Plano,
  type PlanoVersion,
  type Proyecto,
  type TipoElemento,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

type ObraTab = "resumen" | "planos" | "elementos" | "seguimiento" | "historial";

interface ObraDetalleClientProps {
  requestedProyectoId?: string;
  proyecto: Proyecto;
  planos: Plano[];
  initialPlanosVersiones?: PlanoVersion[];
  initialElementos: Elemento[];
  initialHistorial: HistorialElemento[];
  initialIncidencias?: Incidencia[];
  clientes?: Cliente[];
  personal?: Personal[];
  asignaciones?: AsignacionPersonal[];
  initialSelectedElementoId?: string | null;
  initialTab?: string | null;
  initialPlanoId?: string | null;
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

const DEPARTAMENTOS_SUGERIDOS = [
  "Áreas Comunes",
  "Fachada",
  "Hall",
  "Terraza",
];

function resolveInitialTab(
  initialTab?: string | null,
  initialSelectedElementoId?: string | null,
  initialPlanoId?: string | null
): ObraTab {
  if (initialSelectedElementoId || initialPlanoId) {
    return "planos";
  }
  if (
    initialTab === "resumen" ||
    initialTab === "planos" ||
    initialTab === "elementos" ||
    initialTab === "seguimiento" ||
    initialTab === "historial"
  ) {
    return initialTab;
  }
  return "resumen";
}

function HorizontalScrollStrip({
  children,
  className = "",
  ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel: string;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollButtons();
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollButtons);
      observer.observe(el);
    }
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [updateScrollButtons, children]);

  function scrollByAmount(dir: -1 | 1) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: "smooth" });
  }

  return (
    <div className="relative flex items-center gap-1.5 min-w-0">
      {canScrollLeft && (
        <button
          type="button"
          aria-label={`Desplazar ${ariaLabel} a la izquierda`}
          onClick={() => scrollByAmount(-1)}
          className="hidden md:inline-flex items-center justify-center h-7 w-7 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs shrink-0 transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      )}
      <div
        ref={scrollRef}
        className={`flex flex-nowrap overflow-x-auto no-scrollbar pb-1 min-w-0 flex-1 ${className}`}
      >
        {children}
      </div>
      {canScrollRight && (
        <button
          type="button"
          aria-label={`Desplazar ${ariaLabel} a la derecha`}
          onClick={() => scrollByAmount(1)}
          className="hidden md:inline-flex items-center justify-center h-7 w-7 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs shrink-0 transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function ObraDetalleClient({
  requestedProyectoId,
  proyecto,
  planos,
  initialPlanosVersiones = [],
  initialElementos,
  initialHistorial,
  initialIncidencias = [],
  clientes = [],
  personal = [],
  asignaciones = [],
  initialSelectedElementoId = null,
  initialTab = null,
  initialPlanoId = null,
  isDemoMode,
  userEmail,
  perfil,
}: ObraDetalleClientProps) {
  const router = useRouter();
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const viewerSectionRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<ObraTab>(() =>
    resolveInitialTab(initialTab, initialSelectedElementoId, initialPlanoId)
  );
  const [proyectoActivo, setProyectoActivo] = useState<Proyecto>(proyecto);
  const [planosVersiones, setPlanosVersiones] = useState<PlanoVersion[]>(
    initialPlanosVersiones
  );
  const [incidenciasObra, setIncidenciasObra] =
    useState<Incidencia[]>(initialIncidencias);
  const [pendingReplaceFile, setPendingReplaceFile] = useState<File | null>(
    null
  );
  const [replaceMotivoCambio, setReplaceMotivoCambio] = useState("");
  const [clientesCatalog, setClientesCatalog] = useState<Cliente[]>(clientes);
  const [personalCatalog, setPersonalCatalog] = useState<Personal[]>(personal);
  const [asignacionesObra, setAsignacionesObra] =
    useState<AsignacionPersonal[]>(asignaciones);
  const [editObraOpen, setEditObraOpen] = useState(false);
  const [savingObraEdit, setSavingObraEdit] = useState(false);
  const [editObraForm, setEditObraForm] = useState({
    nombre: proyecto.nombre,
    ubicacion: proyecto.ubicacion,
    clienteId: proyecto.cliente_id ?? "",
    clienteNombre: proyecto.cliente,
    fechaInicio: proyecto.fecha_inicio ?? "",
    fechaEntrega: proyecto.fecha_entrega_estimada ?? "",
    estado: proyecto.estado as EstadoProyecto,
  });
  const [planosList, setPlanosList] = useState<Plano[]>(() =>
    sortPlanosPorPiso(planos)
  );
  const [elementos, setElementos] = useState<Elemento[]>(initialElementos);
  const [historial, setHistorial] =
    useState<HistorialElemento[]>(initialHistorial);
  const [activePlanoId, setActivePlanoId] = useState<string>(() => {
    if (initialPlanoId && planos.some((pl) => pl.id === initialPlanoId)) {
      return initialPlanoId;
    }
    if (initialSelectedElementoId) {
      const target = initialElementos.find(
        (e) => e.id === initialSelectedElementoId
      );
      if (target?.plano_id) {
        return target.plano_id;
      }
    }
    const sorted = sortPlanosPorPiso(planos);
    return sorted[0]?.id ?? "";
  });
  const [historialSearch, setHistorialSearch] = useState("");
  const [selectedElementoId, setSelectedElementoId] = useState<string | null>(
    initialSelectedElementoId
  );
  const [relocatingElementoId, setRelocatingElementoId] = useState<
    string | null
  >(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<Elemento | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [departamentoFiltro, setDepartamentoFiltro] = useState<string>(() => {
    if (initialSelectedElementoId) {
      const target = initialElementos.find(
        (e) => e.id === initialSelectedElementoId
      );
      if (target) return normalizeDepartamento(target.departamento);
    }
    return "todos";
  });
  const [customDepartamentos, setCustomDepartamentos] = useState<string[]>([]);
  const [estadoFiltro, setEstadoFiltro] = useState<"todos" | EstadoElemento>(
    "todos"
  );
  const [nuevoDeptoModalOpen, setNuevoDeptoModalOpen] = useState(false);
  const [nuevoDeptoInput, setNuevoDeptoInput] = useState("");
  const [nuevoDeptoTipologia, setNuevoDeptoTipologia] = useState("");
  const [nuevoDeptoFechaEntrega, setNuevoDeptoFechaEntrega] = useState("");
  const [nuevoDeptoAplicarATodos, setNuevoDeptoAplicarATodos] = useState(false);
  const [nuevoDeptoFile, setNuevoDeptoFile] = useState<File | null>(null);
  const [nuevoDeptoPreviewUrl, setNuevoDeptoPreviewUrl] = useState<
    string | null
  >(null);
  const [nuevoDeptoUrlInput, setNuevoDeptoUrlInput] = useState("");
  const [creatingDepto, setCreatingDepto] = useState(false);
  const [nuevoDeptoError, setNuevoDeptoError] = useState<string | null>(null);
  const nuevoDeptoFileRef = useRef<HTMLInputElement | null>(null);
  const [editingPlano, setEditingPlano] = useState<Plano | null>(null);
  const [editPlanoPiso, setEditPlanoPiso] = useState("");
  const [editPlanoNombre, setEditPlanoNombre] = useState("");
  const [savingPlanoEdit, setSavingPlanoEdit] = useState(false);
  const [deletingPlano, setDeletingPlano] = useState<Plano | null>(null);
  const [deletingPlanoLoading, setDeletingPlanoLoading] = useState(false);
  const [editingDep, setEditingDep] = useState<string | null>(null);
  const [editDepNombre, setEditDepNombre] = useState("");
  const [editDepTipologia, setEditDepTipologia] = useState("");
  const [savingDepEdit, setSavingDepEdit] = useState(false);
  const [tipologiasMap, setTipologiasMap] = useState<Record<string, string>>(
    () => {
      if (!isDemoMode || typeof window === "undefined") return {};
      const state = loadDemoState();
      const prefix = `${proyecto.id}::`;
      const result: Record<string, string> = {};
      for (const [key, val] of Object.entries(
        state.tipologiasDepartamento ?? {}
      )) {
        if (key.startsWith(prefix) && val.trim()) {
          result[key.slice(prefix.length)] = val.trim();
        }
      }
      return result;
    }
  );
  const [deletingDep, setDeletingDep] = useState<string | null>(null);
  const [deleteDepWithElements, setDeleteDepWithElements] = useState(false);
  const [deletingDepLoading, setDeletingDepLoading] = useState(false);

  const [placementMode, setPlacementMode] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{
    posX: number;
    posY: number;
  } | null>(null);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [nuevoNivelOpen, setNuevoNivelOpen] = useState(false);
  const [mobileViewerOpen, setMobileViewerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<ElementoActionMode>("edit");
  const [quickPopoverOpen, setQuickPopoverOpen] = useState(false);
  const [elementoMenu, setElementoMenu] = useState<{
    elemento: Elemento;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const [expandedMobileLevelId, setExpandedMobileLevelId] = useState<
    string | null
  >(() => planos[0]?.id ?? null);
  const [openDepMenuKey, setOpenDepMenuKey] = useState<string | null>(null);
  const [realtimeActive, setRealtimeActive] = useState(false);
  const [replacingFile, setReplacingFile] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Estado formulario rápido de nuevo marcador
  const [newCodigo, setNewCodigo] = useState("");
  const [newTipo, setNewTipo] = useState<TipoElemento>("ventana");
  const [newDepartamento, setNewDepartamento] = useState("");
  const [newZona, setNewZona] = useState("Norte");
  const [newDimensiones, setNewDimensiones] = useState("2400 x 1500 mm");
  const [newEspecificacion, setNewEspecificacion] = useState("");
  const [newResponsable, setNewResponsable] = useState("Cuadrilla Alpha");
  const [creatingElemento, setCreatingElemento] = useState(false);

  const planosOrdenados = useMemo(() => {
    const sorted = sortPlanosPorPiso(planosList);
    const byPiso = new Map<string, Plano>();
    for (const pl of sorted) {
      const key = pl.piso.trim().toLowerCase();
      const existing = byPiso.get(key);
      if (!existing) {
        byPiso.set(key, pl);
      } else {
        const isExistingGeneral =
          !existing.zona?.trim() ||
          existing.zona.trim().toLowerCase() === "general";
        const isCurrentGeneral =
          !pl.zona?.trim() || pl.zona.trim().toLowerCase() === "general";
        if (!isExistingGeneral && isCurrentGeneral) {
          byPiso.set(key, pl);
        }
      }
    }
    return Array.from(byPiso.values());
  }, [planosList]);

  const activePlano = useMemo(
    () =>
      planosOrdenados.find((p) => p.id === activePlanoId) ??
      planosOrdenados[0] ??
      null,
    [planosOrdenados, activePlanoId]
  );

  // Sincronización con el sandbox local en modo demo
  useEffect(() => {
    if (!isDemoMode) return;
    const targetId = requestedProyectoId ?? proyecto.id;

    const syncFromDemo = () => {
      const demoData = getDemoObraDetail(targetId);
      const demoState = loadDemoState();
      if (demoData.proyecto) {
        setProyectoActivo(demoData.proyecto);
      }
      setPlanosList(demoData.planos);
      const planoIds = new Set(demoData.planos.map((pl) => pl.id));
      setPlanosVersiones(
        demoState.planosVersiones.filter((pv) => planoIds.has(pv.plano_id))
      );
      setElementos(demoData.elementos);
      setHistorial(demoData.historial);
      setClientesCatalog(demoState.clientes);
      setPersonalCatalog(demoState.personal);
      const targetProjId = demoData.proyecto?.id ?? targetId;
      setAsignacionesObra(
        demoState.asignaciones.filter((a) => a.proyecto_id === targetProjId)
      );
      setIncidenciasObra(
        demoState.incidencias.filter((inc) => inc.proyecto_id === targetProjId)
      );
      setActivePlanoId((prev) => {
        if (demoData.planos.some((pl) => pl.id === prev)) return prev;
        return demoData.planos[0]?.id ?? "";
      });
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode, requestedProyectoId, proyecto.id]);

  // Suscripción Realtime a cambios de elementos en Supabase
  useEffect(() => {
    if (isDemoMode) return;
    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`elementos-obra-${proyectoActivo.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "elementos",
          filter: `proyecto_id=eq.${proyectoActivo.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const nuevo = payload.new as Elemento;
            setElementos((prev) =>
              prev.some((e) => e.id === nuevo.id) ? prev : [...prev, nuevo]
            );
          } else if (payload.eventType === "UPDATE") {
            const actualizado = payload.new as Elemento;
            setElementos((prev) =>
              prev.map((e) => (e.id === actualizado.id ? actualizado : e))
            );
          } else if (payload.eventType === "DELETE") {
            const eliminado = payload.old as { id: string };
            setElementos((prev) => prev.filter((e) => e.id !== eliminado.id));
          }
        }
      )
      .subscribe((status) => {
        setRealtimeActive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDemoMode, proyectoActivo.id]);

  // Elementos pertenecientes al nivel activo (no oculta niveles con 0 elementos)
  const elementosDelNivel = useMemo(() => {
    if (!activePlano) return elementos;
    const pisoNorm = activePlano.piso.trim().toLowerCase();
    const levelPlanoIds = new Set(
      planosList
        .filter((pl) => pl.piso.trim().toLowerCase() === pisoNorm)
        .map((pl) => pl.id)
    );
    return elementos.filter((el) => {
      if (el.plano_id && levelPlanoIds.has(el.plano_id)) return true;
      return el.piso.trim().toLowerCase() === pisoNorm;
    });
  }, [elementos, activePlano, planosList]);

  // Lista única de departamentos en el nivel activo + departamentos creados por el usuario
  const departamentosDelNivel = useMemo(() => {
    const set = new Set<string>();
    for (const el of elementosDelNivel) {
      set.add(normalizeDepartamento(el.departamento));
    }
    if (isDemoMode && activePlano && typeof window !== "undefined") {
      const state = loadDemoState();
      const key = `${proyectoActivo.id}::${activePlano.piso.trim().toLowerCase()}`;
      for (const dep of state.departamentosPorNivel?.[key] ?? []) {
        if (dep.trim()) set.add(dep.trim());
      }
    }
    for (const dep of customDepartamentos) {
      if (dep.trim()) set.add(dep.trim());
    }
    return Array.from(set).sort((a, b) => {
      if (a === DEPARTAMENTO_SIN_ASIGNAR) return 1;
      if (b === DEPARTAMENTO_SIN_ASIGNAR) return -1;
      return a.localeCompare(b, "es", { numeric: true });
    });
  }, [elementosDelNivel, customDepartamentos, isDemoMode, activePlano, proyectoActivo.id]);

  const departamentosSugeridosParaInput = useMemo(() => {
    const set = new Set<string>([
      ...departamentosDelNivel.filter((d) => d !== DEPARTAMENTO_SIN_ASIGNAR),
      ...DEPARTAMENTOS_SUGERIDOS,
    ]);
    return Array.from(set);
  }, [departamentosDelNivel]);

  const activeDepartamento = useMemo(() => {
    if (departamentosDelNivel.length === 0) return "";
    if (
      departamentoFiltro !== "todos" &&
      departamentosDelNivel.includes(departamentoFiltro)
    ) {
      return departamentoFiltro;
    }
    return departamentosDelNivel[0];
  }, [departamentosDelNivel, departamentoFiltro]);

  const elementosDelDepartamento = useMemo(() => {
    if (!activeDepartamento) return elementosDelNivel;
    return elementosDelNivel.filter(
      (el) => normalizeDepartamento(el.departamento) === activeDepartamento
    );
  }, [elementosDelNivel, activeDepartamento]);

  const elementosFiltradosDepartamento = useMemo(() => {
    const norm = String(estadoFiltro || "todos")
      .trim()
      .toLowerCase();
    if (norm === "todos") return elementosDelDepartamento;
    return elementosDelDepartamento.filter(
      (el) => String(el.estado ?? "").trim().toLowerCase() === norm
    );
  }, [elementosDelDepartamento, estadoFiltro]);

  function resolvePlanoForDepartamento(
    levelPlano: Plano | null,
    dep: string
  ): Plano | null {
    if (!levelPlano) return null;
    const depNorm = dep.trim().toLowerCase();
    if (depNorm && depNorm !== DEPARTAMENTO_SIN_ASIGNAR.toLowerCase()) {
      const specific = planosList.find(
        (pl) =>
          pl.piso === levelPlano.piso &&
          (pl.zona?.trim().toLowerCase() === depNorm ||
            pl.nombre?.trim().toLowerCase().includes(depNorm))
      );
      if (specific) return specific;
    }
    return levelPlano;
  }

  const activeDepartamentoPlano = useMemo(
    () => resolvePlanoForDepartamento(activePlano, activeDepartamento),
    [activePlano, activeDepartamento, planosList]
  );

  const selectedElemento = useMemo(
    () => elementos.find((e) => e.id === selectedElementoId) ?? null,
    [elementos, selectedElementoId]
  );

  const relocatingElemento = useMemo(
    () => elementos.find((e) => e.id === relocatingElementoId) ?? null,
    [elementos, relocatingElementoId]
  );

  function getLevelResumen(plano: Plano) {
    const items = elementos.filter((el) =>
      el.plano_id ? el.plano_id === plano.id : el.piso === plano.piso
    );
    return calcularResumenAvance(items);
  }

  function getTipologiaForDepartamento(dep: string): string {
    const clean = dep.trim();
    const norm = clean.toLowerCase();
    if (tipologiasMap[norm]) return tipologiasMap[norm];
    return inferTipologiaDepartamento(clean);
  }

  function resetNuevoDeptoModal() {
    if (nuevoDeptoPreviewUrl && nuevoDeptoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(nuevoDeptoPreviewUrl);
    }
    setNuevoDeptoInput("");
    setNuevoDeptoTipologia("");
    setNuevoDeptoFechaEntrega("");
    setNuevoDeptoAplicarATodos(false);
    setNuevoDeptoFile(null);
    setNuevoDeptoPreviewUrl(null);
    setNuevoDeptoUrlInput("");
    setNuevoDeptoError(null);
    setNuevoDeptoModalOpen(false);
  }

  function handleSelectNuevoDeptoFile(file: File | null) {
    if (nuevoDeptoPreviewUrl && nuevoDeptoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(nuevoDeptoPreviewUrl);
    }
    setNuevoDeptoError(null);
    if (!file) {
      setNuevoDeptoFile(null);
      setNuevoDeptoPreviewUrl(null);
      return;
    }
    setNuevoDeptoFile(file);
    setNuevoDeptoUrlInput("");
    if (file.type.startsWith("image/")) {
      setNuevoDeptoPreviewUrl(URL.createObjectURL(file));
    } else {
      setNuevoDeptoPreviewUrl(null);
    }
  }

  async function handleCrearDepartamento(e: React.FormEvent) {
    e.preventDefault();
    const depClean = nuevoDeptoInput.trim();
    if (!depClean) return;

    const urlClean = nuevoDeptoUrlInput.trim();
    setNuevoDeptoError(null);

    if (nuevoDeptoFile || urlClean) {
      setCreatingDepto(true);
      try {
        const targetPiso = activePlano?.piso ?? "Piso 01";
        const planoNombre = `Plano ${depClean}`;
        const planoId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `plano-dep-${Date.now()}`;

        if (isDemoMode) {
          let archivoUrl = urlClean;
          let archivoTipo: "imagen" | "pdf" = urlClean
            .toLowerCase()
            .includes(".pdf")
            ? "pdf"
            : "imagen";
          let anchoPx: number | null = null;
          let altoPx: number | null = null;

          if (nuevoDeptoFile) {
            const [converted, dims] = await Promise.all([
              fileToDemoUrl(nuevoDeptoFile),
              readImageDimensions(nuevoDeptoFile),
            ]);
            archivoUrl = converted.archivoUrl;
            archivoTipo = converted.archivoTipo;
            anchoPx = dims.width;
            altoPx = dims.height;
          }

          const localPlano = createDemoPlano({
            id: planoId,
            proyecto_id: proyectoActivo.id,
            nombre: planoNombre,
            piso: targetPiso,
            zona: depClean,
            archivo_url: archivoUrl,
            archivo_tipo: archivoTipo,
            ancho_px: anchoPx,
            alto_px: altoPx,
          });
          setPlanosList((prev) => [...prev, localPlano]);
        } else {
          const supabase = tryCreateBrowserClient();
          if (!supabase) {
            setNuevoDeptoError(
              "No se pudo conectar con Supabase para subir el plano."
            );
            return;
          }

          let archivoUrl = urlClean;
          let archivoTipo: "imagen" | "pdf" = urlClean
            .toLowerCase()
            .includes(".pdf")
            ? "pdf"
            : "imagen";
          let anchoPx: number | null = null;
          let altoPx: number | null = null;

          if (nuevoDeptoFile) {
            const uploaded = await uploadPlanoArchivo(supabase, {
              proyectoId: proyectoActivo.id,
              planoId,
              file: nuevoDeptoFile,
            });
            archivoUrl = uploaded.publicUrl;
            archivoTipo = uploaded.archivoTipo;
            anchoPx = uploaded.anchoPx;
            altoPx = uploaded.altoPx;
          }

          const { data: insertedPlano, error: insertError } = await supabase
            .from("planos")
            .insert({
              id: planoId,
              proyecto_id: proyectoActivo.id,
              nombre: planoNombre,
              piso: targetPiso,
              zona: depClean,
              archivo_url: archivoUrl,
              archivo_tipo: archivoTipo,
              ancho_px: anchoPx,
              alto_px: altoPx,
            })
            .select()
            .single();

          if (insertError || !insertedPlano) {
            setNuevoDeptoError(
              insertError?.message ||
                "No se pudo guardar el plano del departamento."
            );
            return;
          }

          setPlanosList((prev) => [...prev, insertedPlano as Plano]);
        }
      } catch (err) {
        setNuevoDeptoError(
          err instanceof Error
            ? err.message
            : "Error inesperado al subir el plano del departamento."
        );
        return;
      } finally {
        setCreatingDepto(false);
      }
    }

    const targetPiso = activePlano?.piso ?? "Piso 01";
    const nextTipologia =
      nuevoDeptoTipologia.trim() || inferTipologiaDepartamento(depClean);
    setTipologiasMap((prev) => ({
      ...prev,
      [depClean.toLowerCase()]: nextTipologia,
    }));
    if (isDemoMode) {
      addDemoDepartamentoToNivel(proyectoActivo.id, targetPiso, depClean);
      setDemoDepartamentoTipologia(proyectoActivo.id, depClean, nextTipologia);
    }
    if (nuevoDeptoFechaEntrega.trim()) {
      const fechaClean = nuevoDeptoFechaEntrega.trim();
      if (isDemoMode) {
        setDemoFechaEntregaDefault(
          `${proyectoActivo.id}::${targetPiso.trim().toLowerCase()}::${depClean.toLowerCase()}`,
          fechaClean
        );
      }
      if (nuevoDeptoAplicarATodos) {
        if (isDemoMode) {
          applyDemoFechaEntregaToElementos(proyectoActivo.id, fechaClean, {
            piso: targetPiso,
            departamento: depClean,
          });
        } else {
          const supabase = tryCreateBrowserClient();
          if (supabase) {
            await supabase
              .from("elementos")
              .update({ fecha_programada: fechaClean })
              .eq("proyecto_id", proyectoActivo.id)
              .eq("piso", targetPiso)
              .eq("departamento", depClean);
          }
        }
        const nowIso = new Date().toISOString();
        setElementos((prev) =>
          prev.map((el) =>
            el.piso.trim().toLowerCase() === targetPiso.trim().toLowerCase() &&
            normalizeDepartamento(el.departamento).toLowerCase() ===
              depClean.toLowerCase()
              ? { ...el, fecha_programada: fechaClean, updated_at: nowIso }
              : el
          )
        );
      }
    }
    setCustomDepartamentos((prev) =>
      prev.includes(depClean) ? prev : [...prev, depClean]
    );
    setDepartamentoFiltro(depClean);
    setNewDepartamento(depClean);
    resetNuevoDeptoModal();
  }

  function openEditPlanoModal(pl: Plano) {
    setEditingPlano(pl);
    setEditPlanoPiso(pl.piso);
    setEditPlanoNombre(pl.nombre);
  }

  async function handleSaveEditPlano(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlano) return;
    const nextPiso = editPlanoPiso.trim();
    const nextNombre = editPlanoNombre.trim() || `Planta ${nextPiso}`;
    if (!nextPiso) return;

    const targetId = editingPlano.id;
    const oldPiso = editingPlano.piso;

    if (isDemoMode) {
      const updated = updateDemoPlano(targetId, {
        piso: nextPiso,
        nombre: nextNombre,
      });
      if (updated) {
        setPlanosList((prev) =>
          sortPlanosPorPiso(prev.map((p) => (p.id === targetId ? updated : p)))
        );
        if (nextPiso !== oldPiso) {
          setElementos((prev) =>
            prev.map((el) =>
              el.plano_id === targetId ? { ...el, piso: nextPiso } : el
            )
          );
        }
      }
      setEditingPlano(null);
      setStatusBanner({
        type: "success",
        text: `Nivel "${nextPiso}" actualizado (Modo Demo).`,
      });
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    setSavingPlanoEdit(true);
    try {
      const { data, error } = await supabase
        .from("planos")
        .update({ piso: nextPiso, nombre: nextNombre })
        .eq("id", targetId)
        .select()
        .single();

      if (error || !data) {
        setStatusBanner({
          type: "error",
          text: error?.message || "No se pudo actualizar el nivel.",
        });
        return;
      }

      if (nextPiso !== oldPiso) {
        await supabase
          .from("elementos")
          .update({ piso: nextPiso })
          .eq("plano_id", targetId);
        setElementos((prev) =>
          prev.map((el) =>
            el.plano_id === targetId ? { ...el, piso: nextPiso } : el
          )
        );
      }

      const saved = data as Plano;
      setPlanosList((prev) =>
        sortPlanosPorPiso(prev.map((p) => (p.id === targetId ? saved : p)))
      );
      setEditingPlano(null);
      setStatusBanner({
        type: "success",
        text: `Nivel "${nextPiso}" actualizado.`,
      });
      router.refresh();
    } finally {
      setSavingPlanoEdit(false);
    }
  }

  async function handleConfirmDeletePlano() {
    if (!deletingPlano) return;
    const target = deletingPlano;

    setDeletingPlanoLoading(true);
    setStatusBanner(null);

    try {
      if (isDemoMode) {
        deleteDemoPlano(target.id);
      } else {
        const supabase = tryCreateBrowserClient();
        if (supabase) {
          const elIds = elementos
            .filter((el) => el.plano_id === target.id)
            .map((el) => el.id);

          if (elIds.length > 0) {
            await supabase
              .from("historial_elementos")
              .delete()
              .in("elemento_id", elIds);
            const { error: elErr } = await supabase
              .from("elementos")
              .delete()
              .eq("plano_id", target.id);
            if (elErr) {
              setStatusBanner({
                type: "error",
                text: `Error al eliminar elementos del nivel: ${elErr.message}`,
              });
              return;
            }
          }

          await supabase
            .from("planos_versiones")
            .delete()
            .eq("plano_id", target.id);

          const { error: plErr } = await supabase
            .from("planos")
            .delete()
            .eq("id", target.id);
          if (plErr) {
            setStatusBanner({
              type: "error",
              text: `No se pudo eliminar el nivel: ${plErr.message}`,
            });
            return;
          }
        }
      }

      const remaining = planosList.filter((p) => p.id !== target.id);
      const removedElIds = new Set(
        elementos.filter((e) => e.plano_id === target.id).map((e) => e.id)
      );
      setPlanosList(remaining);
      setPlanosVersiones((prev) =>
        prev.filter((v) => v.plano_id !== target.id)
      );
      setElementos((prev) => prev.filter((e) => e.plano_id !== target.id));
      setHistorial((prev) =>
        prev.filter((h) => !removedElIds.has(h.elemento_id))
      );
      if (activePlanoId === target.id) {
        setActivePlanoId(sortPlanosPorPiso(remaining)[0]?.id ?? "");
        setDepartamentoFiltro("todos");
      }
      if (selectedElementoId && removedElIds.has(selectedElementoId)) {
        setSelectedElementoId(null);
      }
      setDeletingPlano(null);
      setStatusBanner({
        type: "success",
        text: `Nivel "${target.piso}" eliminado correctamente.`,
      });
      if (!isDemoMode) router.refresh();
    } finally {
      setDeletingPlanoLoading(false);
    }
  }

  function openEditDepModal(dep: string) {
    setEditingDep(dep);
    setEditDepNombre(dep === DEPARTAMENTO_SIN_ASIGNAR ? "" : dep);
    setEditDepTipologia(getTipologiaForDepartamento(dep));
  }

  async function handleSaveEditDep(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDep || !activePlano) return;
    const nextDep = editDepNombre.trim();
    if (!nextDep) return;

    const oldDep = editingDep;

    if (isDemoMode) {
      renameDemoDepartamento(activePlano.id, oldDep, nextDep);
    } else {
      const supabase = tryCreateBrowserClient();
      if (!supabase) return;

      setSavingDepEdit(true);
      try {
        const query = supabase
          .from("elementos")
          .update({ departamento: nextDep })
          .eq("plano_id", activePlano.id);

        const { error } =
          oldDep === DEPARTAMENTO_SIN_ASIGNAR
            ? await query.is("departamento", null)
            : await query.eq("departamento", oldDep);

        if (error) {
          setStatusBanner({
            type: "error",
            text: `No se pudo renombrar el departamento: ${error.message}`,
          });
          return;
        }
      } finally {
        setSavingDepEdit(false);
      }
    }

    setElementos((prev) =>
      prev.map((el) => {
        if (el.plano_id !== activePlano.id) return el;
        if (normalizeDepartamento(el.departamento) === oldDep) {
          return { ...el, departamento: nextDep };
        }
        return el;
      })
    );
    setCustomDepartamentos((prev) => {
      const filtered = prev.filter((d) => d !== oldDep && d !== nextDep);
      return [...filtered, nextDep];
    });
    const nextTipologia =
      editDepTipologia.trim() || inferTipologiaDepartamento(nextDep);
    setTipologiasMap((prev) => {
      const next = { ...prev };
      if (oldDep.toLowerCase() !== nextDep.toLowerCase()) {
        delete next[oldDep.toLowerCase()];
      }
      next[nextDep.toLowerCase()] = nextTipologia;
      return next;
    });
    if (isDemoMode) {
      setDemoDepartamentoTipologia(proyectoActivo.id, nextDep, nextTipologia);
    }
    if (activeDepartamento === oldDep) {
      setDepartamentoFiltro(nextDep);
    }
    setEditingDep(null);
    setStatusBanner({
      type: "success",
      text: `Departamento actualizado a "${nextDep}".`,
    });
    if (!isDemoMode) router.refresh();
  }

  async function handleConfirmDeleteDep() {
    if (!deletingDep || !activePlano) return;
    const targetDep = deletingDep;

    setDeletingDepLoading(true);
    setStatusBanner(null);

    try {
      const matchingIds = elementosDelNivel
        .filter((el) => normalizeDepartamento(el.departamento) === targetDep)
        .map((el) => el.id);

      if (isDemoMode) {
        deleteDemoDepartamento(activePlano.id, targetDep, deleteDepWithElements);
      } else {
        const supabase = tryCreateBrowserClient();
        if (supabase && matchingIds.length > 0) {
          if (deleteDepWithElements) {
            await supabase
              .from("historial_elementos")
              .delete()
              .in("elemento_id", matchingIds);
            const { error } = await supabase
              .from("elementos")
              .delete()
              .in("id", matchingIds);
            if (error) {
              setStatusBanner({
                type: "error",
                text: `Error al eliminar elementos: ${error.message}`,
              });
              return;
            }
          } else {
            const { error } = await supabase
              .from("elementos")
              .update({ departamento: null })
              .in("id", matchingIds);
            if (error) {
              setStatusBanner({
                type: "error",
                text: `Error al desvincular elementos: ${error.message}`,
              });
              return;
            }
          }
        }
      }

      const idSet = new Set(matchingIds);
      if (deleteDepWithElements) {
        setElementos((prev) => prev.filter((el) => !idSet.has(el.id)));
        setHistorial((prev) => prev.filter((h) => !idSet.has(h.elemento_id)));
        if (selectedElementoId && idSet.has(selectedElementoId)) {
          setSelectedElementoId(null);
        }
      } else {
        setElementos((prev) =>
          prev.map((el) =>
            idSet.has(el.id) ? { ...el, departamento: null } : el
          )
        );
      }

      setCustomDepartamentos((prev) => prev.filter((d) => d !== targetDep));
      setDepartamentoFiltro("todos");
      setDeletingDep(null);
      setDeleteDepWithElements(false);
      setStatusBanner({
        type: "success",
        text: deleteDepWithElements
          ? `Departamento "${targetDep}" y sus elementos eliminados.`
          : `Departamento "${targetDep}" eliminado; sus elementos quedaron sin asignar.`,
      });
      if (!isDemoMode) router.refresh();
    } finally {
      setDeletingDepLoading(false);
    }
  }

  async function handleUpdateElemento(
    elementoId: string,
    patch: Partial<Elemento>,
    registro?: {
      comentario?: string;
      motivo_retraso?: string | null;
      evidencia_url?: string | null;
    }
  ) {
    const current = elementos.find((e) => e.id === elementoId);
    if (!current) return;

    if (isDemoMode) {
      const result = updateDemoElementoEstado(elementoId, patch, registro);
      if (result) {
        setElementos((prev) =>
          prev.map((el) => (el.id === elementoId ? result.elemento : el))
        );
        setHistorial((prev) =>
          prev.some((h) => h.id === result.historial.id)
            ? prev
            : [result.historial, ...prev]
        );
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: Elemento = {
      ...current,
      ...patch,
      updated_at: nowIso,
    };

    setElementos((prev) =>
      prev.map((el) => (el.id === elementoId ? updated : el))
    );

    const newHist: HistorialElemento = {
      id: `hist-${crypto.randomUUID()}`,
      elemento_id: elementoId,
      estado_anterior: current.estado,
      estado_nuevo: updated.estado,
      comentario: registro?.comentario ?? null,
      motivo_retraso: registro?.motivo_retraso ?? null,
      evidencia_url: registro?.evidencia_url ?? null,
      usuario_email: userEmail ?? "supervisor@levo.pe",
      created_at: nowIso,
    };
    setHistorial((prev) =>
      prev.some((h) => h.id === newHist.id) ? prev : [newHist, ...prev]
    );

    const supabase = tryCreateBrowserClient();
    if (supabase) {
      const { error: updateErr } = await supabase
        .from("elementos")
        .update(patch)
        .eq("id", elementoId);

      if (updateErr) {
        setStatusBanner({
          type: "error",
          text: `Error al actualizar ${current.codigo}: ${updateErr.message}`,
        });
        setElementos((prev) =>
          prev.map((el) => (el.id === elementoId ? current : el))
        );
        return;
      }

      await supabase.from("historial_elementos").insert({
        elemento_id: elementoId,
        estado_anterior: current.estado,
        estado_nuevo: updated.estado,
        comentario: newHist.comentario,
        motivo_retraso: newHist.motivo_retraso,
        evidencia_url: newHist.evidencia_url,
        usuario_email: userEmail,
      });
    }
  }

  function handlePlaceAt(posX: number, posY: number) {
    setPendingCoords({ posX, posY });
    setPlacementMode(false);
    setNewCodigo(`V-${elementos.length + 101}`);
    setNewDepartamento(
      activeDepartamento && activeDepartamento !== DEPARTAMENTO_SIN_ASIGNAR
        ? activeDepartamento
        : ""
    );
    setNewEspecificacion("");
  }

  async function handleCreateElemento(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingCoords || !newCodigo.trim()) return;

    const nowIso = new Date().toISOString();
    const codigoClean = newCodigo.trim().toUpperCase();
    const departamentoClean = newDepartamento.trim() || null;
    const tempId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `el-${Date.now()}`;

    const pisoClean = activePlano?.piso ?? "Piso 01";
    const defaultFechaProgramada = (() => {
      if (!isDemoMode || typeof window === "undefined") {
        return proyectoActivo.fecha_entrega_estimada ?? null;
      }
      const state = loadDemoState();
      const defaults = state.fechasEntregaDefaults ?? {};
      if (departamentoClean) {
        const depKey = `${proyectoActivo.id}::${pisoClean.trim().toLowerCase()}::${departamentoClean.toLowerCase()}`;
        if (defaults[depKey]) return defaults[depKey];
      }
      const nivelKey = `${proyectoActivo.id}::${pisoClean.trim().toLowerCase()}`;
      if (defaults[nivelKey]) return defaults[nivelKey];
      return defaults[proyectoActivo.id] ?? null;
    })();

    const nuevoElemento: Elemento = {
      id: tempId,
      proyecto_id: proyectoActivo.id,
      plano_id: activePlano?.id ?? null,
      codigo: codigoClean,
      tipo: newTipo,
      piso: pisoClean,
      zona: newZona.trim() || "General",
      departamento: departamentoClean,
      dimensiones: newDimensiones.trim() || "Por definir",
      especificacion: newEspecificacion.trim() || null,
      estado: "pendiente",
      pos_x: pendingCoords.posX,
      pos_y: pendingCoords.posY,
      responsable: newResponsable.trim() || null,
      fecha_programada: defaultFechaProgramada,
      fecha_instalacion: null,
      motivo_retraso: null,
      dias_retraso: 0,
      evidencia_url: null,
      observaciones: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (isDemoMode) {
      const { elemento: created, historial: createdHist } = createDemoElemento(
        {
          id: tempId,
          proyecto_id: proyectoActivo.id,
          plano_id: activePlano?.id ?? null,
          codigo: codigoClean,
          tipo: newTipo,
          piso: pisoClean,
          zona: newZona.trim() || "General",
          departamento: departamentoClean,
          dimensiones: newDimensiones.trim() || "Por definir",
          especificacion: newEspecificacion.trim() || null,
          pos_x: pendingCoords.posX,
          pos_y: pendingCoords.posY,
          responsable: newResponsable.trim() || null,
          fecha_programada: defaultFechaProgramada,
        },
        "Elemento creado y ubicado en plano (Modo Demo)"
      );
      setElementos((prev) => [...prev, created]);
      setHistorial((prev) => [createdHist, ...prev]);
      setPendingCoords(null);
      setSelectedElementoId(created.id);
      setStatusBanner({
        type: "success",
        text: `Elemento ${created.codigo} guardado en este navegador.`,
      });
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    setCreatingElemento(true);
    try {
      const { data, error: insertError } = await supabase
        .from("elementos")
        .insert({
          id: tempId,
          proyecto_id: nuevoElemento.proyecto_id,
          plano_id: nuevoElemento.plano_id,
          codigo: nuevoElemento.codigo,
          tipo: nuevoElemento.tipo,
          piso: nuevoElemento.piso,
          zona: nuevoElemento.zona,
          departamento: nuevoElemento.departamento,
          dimensiones: nuevoElemento.dimensiones,
          especificacion: nuevoElemento.especificacion,
          estado: nuevoElemento.estado,
          pos_x: nuevoElemento.pos_x,
          pos_y: nuevoElemento.pos_y,
          responsable: nuevoElemento.responsable,
          fecha_programada: nuevoElemento.fecha_programada,
        })
        .select()
        .single();

      if (insertError || !data) {
        setStatusBanner({
          type: "error",
          text:
            insertError?.message ||
            "No se pudo guardar el elemento en Supabase.",
        });
        return;
      }

      const saved = data as Elemento;
      setElementos((prev) =>
        prev.some((el) => el.id === saved.id) ? prev : [...prev, saved]
      );

      const { data: histRow } = await supabase
        .from("historial_elementos")
        .insert({
          elemento_id: saved.id,
          estado_anterior: null,
          estado_nuevo: saved.estado,
          comentario: "Elemento creado y ubicado en plano",
          usuario_email: userEmail,
        })
        .select()
        .single();

      if (histRow) {
        setHistorial((prev) => [histRow as HistorialElemento, ...prev]);
      }

      setPendingCoords(null);
      setSelectedElementoId(saved.id);
      setStatusBanner({
        type: "success",
        text: `Elemento ${saved.codigo} guardado en ${saved.piso}.`,
      });
      router.refresh();
    } finally {
      setCreatingElemento(false);
    }
  }

  async function handleImportFromGemini(
    sugeridos: GeminiElementoSugerido[],
    overridePlanoId?: string
  ) {
    const targetPlanoId = overridePlanoId ?? activePlano?.id ?? null;
    const targetPlano =
      planosList.find((p) => p.id === targetPlanoId) ?? activePlano;
    const nowIso = new Date().toISOString();

    const nuevos: Elemento[] = sugeridos.map((s, idx) => {
      const dimText =
        s.dimensiones?.trim() ||
        (s.ancho_mm && s.alto_mm
          ? `${s.ancho_mm} x ${s.alto_mm} mm`
          : "Por definir");
      return {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `gem-${Date.now()}-${idx}`,
        proyecto_id: proyectoActivo.id,
        plano_id: targetPlanoId,
        codigo: s.codigo.trim().toUpperCase(),
        tipo: normalizeTipoElemento(s.tipo),
        piso: s.piso?.trim() || targetPlano?.piso || "Piso 01",
        zona: s.zona?.trim() || "General",
        departamento: s.departamento?.trim() || null,
        dimensiones: dimText,
        especificacion: s.especificacion ?? s.descripcion ?? null,
        estado: "pendiente",
        pos_x: Math.min(88, 15 + ((idx * 17) % 72)),
        pos_y: Math.min(85, 20 + Math.floor(idx / 4) * 20),
        responsable: "Por asignar",
        fecha_programada: null,
        fecha_instalacion: null,
        motivo_retraso: null,
        dias_retraso: 0,
        evidencia_url: null,
        observaciones: "Importado desde cuadro de vanos",
        created_at: nowIso,
        updated_at: nowIso,
      };
    });

    if (isDemoMode) {
      const createdElementos: Elemento[] = [];
      const createdHist: HistorialElemento[] = [];
      for (const item of nuevos) {
        const res = createDemoElemento(
          {
            id: item.id,
            proyecto_id: item.proyecto_id,
            plano_id: item.plano_id,
            codigo: item.codigo,
            tipo: item.tipo,
            piso: item.piso,
            zona: item.zona,
            departamento: item.departamento,
            dimensiones: item.dimensiones,
            especificacion: item.especificacion,
            estado: item.estado,
            pos_x: item.pos_x,
            pos_y: item.pos_y,
            responsable: item.responsable,
            observaciones: item.observaciones,
          },
          "Elemento guardado desde cuadro de vanos (Modo Demo)"
        );
        createdElementos.push(res.elemento);
        createdHist.push(res.historial);
      }
      setElementos((prev) => [...prev, ...createdElementos]);
      setHistorial((prev) => [...createdHist, ...prev]);
      setStatusBanner({
        type: "success",
        text: `${createdElementos.length} elementos guardados localmente en este navegador.`,
      });
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const { data, error: insertError } = await supabase
      .from("elementos")
      .insert(
        nuevos.map((n) => ({
          id: n.id,
          proyecto_id: n.proyecto_id,
          plano_id: n.plano_id,
          codigo: n.codigo,
          tipo: n.tipo,
          piso: n.piso,
          zona: n.zona,
          departamento: n.departamento,
          dimensiones: n.dimensiones,
          especificacion: n.especificacion,
          estado: n.estado,
          pos_x: n.pos_x,
          pos_y: n.pos_y,
          responsable: n.responsable,
          observaciones: n.observaciones,
        }))
      )
      .select();

    if (insertError || !data) {
      throw new Error(
        insertError?.message ||
          "No se pudieron guardar los elementos en Supabase."
      );
    }

    const inserted = data as Elemento[];
    setElementos((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      return [...prev, ...inserted.filter((item) => !existingIds.has(item.id))];
    });

    const { data: histRows } = await supabase
      .from("historial_elementos")
      .insert(
        inserted.map((item) => ({
          elemento_id: item.id,
          estado_anterior: null,
          estado_nuevo: item.estado,
          comentario: "Elemento guardado desde cuadro de vanos",
          usuario_email: userEmail,
        }))
      )
      .select();

    if (histRows) {
      setHistorial((prev) => [...(histRows as HistorialElemento[]), ...prev]);
    }

    setStatusBanner({
      type: "success",
      text: `${inserted.length} elementos guardados en Supabase.`,
    });
    router.refresh();
  }

  function handlePlanoUpdated(planoActualizado: Plano) {
    setPlanosList((prev) => {
      const exists = prev.some((p) => p.id === planoActualizado.id);
      const next = exists
        ? prev.map((p) =>
            p.id === planoActualizado.id ? planoActualizado : p
          )
        : [...prev, planoActualizado];
      return sortPlanosPorPiso(next);
    });
    setActivePlanoId(planoActualizado.id);
    setStatusBanner({
      type: "success",
      text: `Plano de ${planoActualizado.piso} actualizado sin modificar los marcadores existentes.`,
    });
    router.refresh();
  }

  async function handleNivelCreated(
    nuevoPlano: Plano,
    options?: { fechaEntrega: string | null; aplicarATodos: boolean }
  ) {
    setPlanosList((prev) => {
      const next = prev.some((p) => p.id === nuevoPlano.id)
        ? prev.map((p) => (p.id === nuevoPlano.id ? nuevoPlano : p))
        : [...prev, nuevoPlano];
      return sortPlanosPorPiso(next);
    });
    if (options?.fechaEntrega) {
      const fechaClean = options.fechaEntrega.trim();
      if (isDemoMode) {
        setDemoFechaEntregaDefault(
          `${proyectoActivo.id}::${nuevoPlano.piso.trim().toLowerCase()}`,
          fechaClean
        );
      }
      if (options.aplicarATodos) {
        if (isDemoMode) {
          applyDemoFechaEntregaToElementos(proyectoActivo.id, fechaClean, {
            piso: nuevoPlano.piso,
          });
        } else {
          const supabase = tryCreateBrowserClient();
          if (supabase) {
            await supabase
              .from("elementos")
              .update({ fecha_programada: fechaClean })
              .eq("proyecto_id", proyectoActivo.id)
              .eq("piso", nuevoPlano.piso);
          }
        }
        const nowIso = new Date().toISOString();
        setElementos((prev) =>
          prev.map((el) =>
            el.piso.trim().toLowerCase() ===
            nuevoPlano.piso.trim().toLowerCase()
              ? { ...el, fecha_programada: fechaClean, updated_at: nowIso }
              : el
          )
        );
      }
    }
    setActivePlanoId(nuevoPlano.id);
    setDepartamentoFiltro("todos");
    setSelectedElementoId(null);
    setRelocatingElementoId(null);
    setStatusBanner({
      type: "success",
      text: `Nivel "${nuevoPlano.piso}" creado y seleccionado.`,
    });
    router.refresh();
  }

  /** Selecciona el archivo y abre diálogo para registrar motivo de versión opcional. */
  function handleQuickReplacePlanoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activePlano) return;
    setPendingReplaceFile(file);
    setReplaceMotivoCambio("");
  }

  /** Archiva la URL anterior en planos_versiones y aplica el nuevo archivo sin tocar elementos. */
  async function handleConfirmReplacePlanoFile(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingReplaceFile || !activePlano) return;

    const file = pendingReplaceFile;
    const motivo = replaceMotivoCambio.trim() || null;

    setReplacingFile(true);
    setStatusBanner(null);

    try {
      if (isDemoMode) {
        const [{ archivoUrl, archivoTipo }, dims] = await Promise.all([
          fileToDemoUrl(file),
          readImageDimensions(file),
        ]);
        const updatedResult = updateDemoPlanoArchivo(activePlano.id, {
          archivo_url: archivoUrl,
          archivo_tipo: archivoTipo,
          ancho_px: dims.width,
          alto_px: dims.height,
          nombre_archivo: activePlano.nombre,
          motivo_cambio: motivo,
        });
        if (updatedResult?.nuevaVersion) {
          setPlanosVersiones((prev) => [updatedResult.nuevaVersion!, ...prev]);
        }
        handlePlanoUpdated(
          updatedResult?.plano ?? {
            ...activePlano,
            archivo_url: archivoUrl,
            archivo_tipo: archivoTipo,
            ancho_px: dims.width,
            alto_px: dims.height,
            updated_at: new Date().toISOString(),
          }
        );
        setPendingReplaceFile(null);
        setReplaceMotivoCambio("");
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) return;

      const [archivedVersion, uploaded] = await Promise.all([
        archivePreviousPlanoVersion(supabase, {
          plano: activePlano,
          nombreArchivo: activePlano.nombre,
          motivoCambio: motivo,
        }),
        uploadPlanoArchivo(supabase, {
          proyectoId: proyectoActivo.id,
          planoId: activePlano.id,
          file,
        }),
      ]);

      if (archivedVersion) {
        setPlanosVersiones((prev) => [archivedVersion, ...prev]);
      }

      const updatePayload: {
        archivo_url: string;
        archivo_tipo: "imagen" | "pdf";
        ancho_px?: number | null;
        alto_px?: number | null;
      } = {
        archivo_url: uploaded.publicUrl,
        archivo_tipo: uploaded.archivoTipo,
      };
      if (uploaded.anchoPx !== null && uploaded.altoPx !== null) {
        updatePayload.ancho_px = uploaded.anchoPx;
        updatePayload.alto_px = uploaded.altoPx;
      }

      const { data: updatedPlano, error: updateErr } = await supabase
        .from("planos")
        .update(updatePayload)
        .eq("id", activePlano.id)
        .select()
        .single();

      if (updateErr || !updatedPlano) {
        setStatusBanner({
          type: "error",
          text:
            updateErr?.message ||
            "No se pudo actualizar el archivo del plano en Supabase.",
        });
        return;
      }

      setPendingReplaceFile(null);
      setReplaceMotivoCambio("");
      handlePlanoUpdated(updatedPlano as Plano);
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Error al reemplazar el archivo del plano.",
      });
    } finally {
      setReplacingFile(false);
    }
  }

  function handleStartRelocate(el: Elemento) {
    setActiveTab("planos");
    if (el.plano_id && el.plano_id !== activePlano?.id) {
      setActivePlanoId(el.plano_id);
    }
    setDepartamentoFiltro(normalizeDepartamento(el.departamento));
    setPlacementMode(false);
    setSelectedElementoId(null);
    setRelocatingElementoId(el.id);
    setStatusBanner(null);
    setTimeout(() => {
      viewerSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  }

  async function handleRelocateElemento(
    elementoId: string,
    posX: number,
    posY: number
  ) {
    const current = elementos.find((e) => e.id === elementoId);
    if (!current) return;

    const prevX = current.pos_x;
    const prevY = current.pos_y;
    const nowIso = new Date().toISOString();

    setRelocatingElementoId(null);
    setElementos((prev) =>
      prev.map((el) =>
        el.id === elementoId
          ? { ...el, pos_x: posX, pos_y: posY, updated_at: nowIso }
          : el
      )
    );

    if (isDemoMode) {
      updateDemoElementoUbicacion(elementoId, posX, posY);
      setStatusBanner({
        type: "success",
        text: `Ubicación de ${current.codigo} actualizada a X: ${posX}%, Y: ${posY}%.`,
      });
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const { error: updateErr } = await supabase
      .from("elementos")
      .update({ pos_x: posX, pos_y: posY })
      .eq("id", elementoId);

    if (updateErr) {
      setElementos((prev) =>
        prev.map((el) =>
          el.id === elementoId ? { ...el, pos_x: prevX, pos_y: prevY } : el
        )
      );
      setStatusBanner({
        type: "error",
        text: `No se pudo guardar la nueva ubicación de ${current.codigo}: ${updateErr.message}`,
      });
      return;
    }

    setStatusBanner({
      type: "success",
      text: `Ubicación de ${current.codigo} guardada (X: ${posX}%, Y: ${posY}%).`,
    });
    router.refresh();
  }

  async function handleConfirmDeleteElemento() {
    if (!confirmDeleteTarget) return;
    const target = confirmDeleteTarget;

    setDeleting(true);
    setStatusBanner(null);

    try {
      if (isDemoMode) {
        deleteDemoElemento(target.id);
      } else {
        const supabase = tryCreateBrowserClient();
        if (supabase) {
          // Limpiar dependencias en historial_elementos de forma explícita
          const { error: histDelErr } = await supabase
            .from("historial_elementos")
            .delete()
            .eq("elemento_id", target.id);

          if (histDelErr) {
            setStatusBanner({
              type: "error",
              text: `Error al limpiar historial de ${target.codigo}: ${histDelErr.message}`,
            });
            return;
          }

          const { error: elDelErr } = await supabase
            .from("elementos")
            .delete()
            .eq("id", target.id);

          if (elDelErr) {
            setStatusBanner({
              type: "error",
              text: `No se pudo eliminar ${target.codigo}: ${elDelErr.message}`,
            });
            return;
          }
        }
      }

      setElementos((prev) => prev.filter((e) => e.id !== target.id));
      setHistorial((prev) => prev.filter((h) => h.elemento_id !== target.id));
      if (selectedElementoId === target.id) setSelectedElementoId(null);
      if (relocatingElementoId === target.id) setRelocatingElementoId(null);
      setConfirmDeleteTarget(null);

      setStatusBanner({
        type: "success",
        text: `Elemento ${target.codigo} eliminado correctamente.`,
      });
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const elementoMap = useMemo(
    () => new Map(elementos.map((e) => [e.id, e])),
    [elementos]
  );

  const responsablesUnicos = useMemo(
    () =>
      Array.from(
        new Set(
          elementos
            .map((e) => e.responsable?.trim())
            .filter((v): v is string => Boolean(v))
        )
      ),
    [elementos]
  );

  const retrasosObraCount = useMemo(
    () =>
      elementos.filter(
        (e) =>
          e.estado === "observado" ||
          e.dias_retraso > 0 ||
          Boolean(e.motivo_retraso)
      ).length,
    [elementos]
  );

  const historialFiltrado = useMemo(() => {
    const q = historialSearch.trim().toLowerCase();
    const sorted = [...historial].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    if (!q) return sorted;
    return sorted.filter((h) => {
      const el = elementoMap.get(h.elemento_id);
      const text = `${el?.codigo ?? ""} ${el?.piso ?? ""} ${el?.departamento ?? ""} ${h.comentario ?? ""} ${h.motivo_retraso ?? ""} ${h.usuario_email ?? ""}`
        .toLowerCase();
      return text.includes(q);
    });
  }, [historial, historialSearch, elementoMap]);

  const clienteVinculado = useMemo(() => {
    if (proyectoActivo.cliente_id) {
      return (
        clientesCatalog.find((c) => c.id === proyectoActivo.cliente_id) ?? null
      );
    }
    const clean = proyectoActivo.cliente.trim().toLowerCase();
    return (
      clientesCatalog.find(
        (c) => c.razon_social.trim().toLowerCase() === clean
      ) ?? null
    );
  }, [clientesCatalog, proyectoActivo.cliente_id, proyectoActivo.cliente]);

  function openEditObraModal() {
    setEditObraForm({
      nombre: proyectoActivo.nombre,
      ubicacion: proyectoActivo.ubicacion,
      clienteId: proyectoActivo.cliente_id ?? clienteVinculado?.id ?? "",
      clienteNombre: proyectoActivo.cliente,
      fechaInicio: proyectoActivo.fecha_inicio ?? "",
      fechaEntrega: proyectoActivo.fecha_entrega_estimada ?? "",
      estado: proyectoActivo.estado,
    });
    setEditObraOpen(true);
  }

  async function handleSaveObraEdit(e: React.FormEvent) {
    e.preventDefault();
    const cleanNombre = editObraForm.nombre.trim();
    const cleanUbicacion = editObraForm.ubicacion.trim();
    if (!cleanNombre || !cleanUbicacion) return;

    const foundCliente =
      clientesCatalog.find((c) => c.id === editObraForm.clienteId) ?? null;
    const nextClienteId = foundCliente ? foundCliente.id : null;
    const nextClienteNombre = foundCliente
      ? foundCliente.razon_social
      : editObraForm.clienteNombre.trim() || proyectoActivo.cliente;

    const patch = {
      nombre: cleanNombre,
      ubicacion: cleanUbicacion,
      cliente_id: nextClienteId,
      cliente: nextClienteNombre,
      fecha_inicio: editObraForm.fechaInicio || null,
      fecha_entrega_estimada: editObraForm.fechaEntrega || null,
      estado: editObraForm.estado,
    };

    if (isDemoMode) {
      const updated = updateDemoProyecto(proyectoActivo.id, patch);
      if (updated) {
        setProyectoActivo(updated);
      }
      setEditObraOpen(false);
      setStatusBanner({
        type: "success",
        text: "Datos de la obra actualizados (Modo Demo).",
      });
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    setSavingObraEdit(true);
    try {
      const { data, error } = await supabase
        .from("proyectos")
        .update(patch)
        .eq("id", proyectoActivo.id)
        .select()
        .single();

      if (error || !data) {
        setStatusBanner({
          type: "error",
          text:
            error?.message || "No se pudo actualizar la información de la obra.",
        });
        return;
      }

      setProyectoActivo(data as Proyecto);
      setEditObraOpen(false);
      setStatusBanner({
        type: "success",
        text: "Información de la obra actualizada.",
      });
      router.refresh();
    } finally {
      setSavingObraEdit(false);
    }
  }

  const activeDepartamentoPlanoVersiones = useMemo(() => {
    const target = activeDepartamentoPlano ?? activePlano;
    if (!target) return [];
    return planosVersiones.filter((v) => v.plano_id === target.id);
  }, [planosVersiones, activeDepartamentoPlano, activePlano]);

  const incidenciasAbiertasObraCount = useMemo(
    () =>
      incidenciasObra.filter(
        (i) => i.estado === "abierta" || i.estado === "en_gestion"
      ).length,
    [incidenciasObra]
  );

  const proyectoEstadoMeta =
    PROYECTO_ESTADO_META[proyectoActivo.estado] ??
    PROYECTO_ESTADO_META.en_ejecucion;

  const resumenObra = useMemo(
    () => calcularResumenAvance(elementos),
    [elementos]
  );

  useEffect(() => {
    if (!elementoMenu) return;
    const closeMenu = () => setElementoMenu(null);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("click", closeMenu);
    return () => {
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("click", closeMenu);
    };
  }, [elementoMenu]);

  return (
    <AppShell
      activeProyectoId={proyectoActivo.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      topContent={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/obras"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Obras
          </Link>
          {realtimeActive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <Wifi className="h-3 w-3" />
              Realtime
            </span>
          )}
          {replacingFile && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
              <Loader2 className="h-3 w-3 animate-spin" />
              Actualizando plano...
            </span>
          )}
        </div>
      }
      title={proyectoActivo.nombre}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{proyectoActivo.ubicacion}</span>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${proyectoEstadoMeta.badgeClass}`}
          >
            {proyectoEstadoMeta.label}
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {resumenObra.avancePonderadoPct}% avance
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span className="font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {elementos.length}{" "}
            {elementos.length === 1
              ? "elemento registrado"
              : "elementos registrados"}
          </span>
        </span>
      }
      headerAction={
        <button
          type="button"
          onClick={openEditObraModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
        >
          <Pencil className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          Editar
        </button>
      }
    >
      <div className="space-y-4">

        {/* Barra de pestañas con subrayado limpio */}
        <nav
          aria-label="Secciones de la obra"
          className="border-b border-slate-200 dark:border-slate-800 flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar"
        >
          {[
            {
              key: "resumen" as const,
              label: "Resumen",
              icon: Building2,
            },
            {
              key: "planos" as const,
              label: "Planos",
              icon: MapPin,
              count: planosOrdenados.length,
            },
            {
              key: "elementos" as const,
              label: "Elementos",
              icon: LayoutGrid,
              count: elementos.length,
            },
            {
              key: "seguimiento" as const,
              label: "Seguimiento",
              icon: ClipboardList,
              count: retrasosObraCount + incidenciasAbiertasObraCount,
              alert: retrasosObraCount + incidenciasAbiertasObraCount > 0,
            },
            {
              key: "historial" as const,
              label: "Historial",
              icon: History,
              count: historial.length,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 pb-2.5 pt-1 text-xs sm:text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? "border-slate-900 dark:border-sky-400 text-slate-900 dark:text-white font-semibold"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-slate-900/10 dark:bg-sky-500/20 text-slate-900 dark:text-sky-300"
                        : tab.alert
                        ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Banner de feedback */}
        {statusBanner && (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
              statusBanner.type === "error"
                ? "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                : "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {statusBanner.type === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              {statusBanner.text}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: RESUMEN */}
        {activeTab === "resumen" && (
          <div className="space-y-4">
            {/* Fila 1: Detalles a la izquierda (4 cols) y Curva de avance a la derecha (8 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-4 min-w-0">
                <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs h-full flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white mb-3">
                      Detalles
                    </h2>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">
                          Cliente
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white text-right truncate">
                          {proyectoActivo.cliente}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">
                          RUC
                        </span>
                        {clienteVinculado ? (
                          <Link
                            href="/clientes"
                            className="font-semibold text-sky-600 dark:text-sky-400 hover:underline tabular-nums text-right"
                          >
                            {clienteVinculado.numero_documento}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-700 dark:text-slate-300 text-right">
                            —
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">
                          Fecha inicio
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums text-right">
                          {proyectoActivo.fecha_inicio ?? "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">
                          Fecha entrega
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums text-right">
                          {proyectoActivo.fecha_entrega_estimada ?? "Por definir"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">
                          Estructura
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums text-right">
                          {planosOrdenados.length} niveles ·{" "}
                          {responsablesUnicos.length} cuadrillas
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desglose de estados apilado */}
                  <div className="border-t border-slate-200/80 dark:border-slate-800 pt-3.5 space-y-2.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      Total {resumenObra.total} elementos
                    </p>
                    {(
                      [
                        {
                          key: "instalado",
                          count: resumenObra.instalados,
                        },
                        {
                          key: "en_proceso",
                          count: resumenObra.enProceso,
                        },
                        {
                          key: "en_sitio",
                          count: resumenObra.enSitio,
                        },
                        {
                          key: "observado",
                          count: resumenObra.observados,
                        },
                        {
                          key: "pendiente",
                          count: resumenObra.pendientes,
                        },
                      ] as const
                    ).map(({ key, count }) => {
                      const meta = ESTADO_META[key];
                      const pct =
                        resumenObra.total > 0
                          ? Math.round((count / resumenObra.total) * 100)
                          : 0;
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>
                            <span className="tabular-nums text-slate-600 dark:text-slate-400 font-medium">
                              <strong className="font-semibold text-slate-900 dark:text-white">
                                {count}
                              </strong>{" "}
                              ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${meta.barClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
              <div className="lg:col-span-8 min-w-0">
                <AvanceProyeccionChart
                  proyecto={proyectoActivo}
                  elementos={elementos}
                  historial={historial}
                />
              </div>
            </div>

            {/* Fila 2: Carga por responsable (8 cols) y Equipo asignado (4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 min-w-0">
                <CargaResponsable
                  elementos={elementos}
                  personal={personalCatalog}
                  asignaciones={asignacionesObra}
                />
              </div>

              <section className="lg:col-span-4 min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Equipo asignado a esta obra
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Personal técnico vinculado
                    </p>
                  </div>
                  <Link
                    href="/equipo"
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                  >
                    Equipo →
                  </Link>
                </div>

                {asignacionesObra.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    Sin asignaciones formales registradas todavía en esta obra.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {asignacionesObra.map((asig) => {
                      const persona = personalCatalog.find(
                        (p) => p.id === asig.personal_id
                      );
                      const planoAsig = asig.plano_id
                        ? planosList.find((pl) => pl.id === asig.plano_id)
                        : null;
                      if (!persona) return null;
                      const areaMeta = AREA_PERSONAL_META[persona.area];
                      return (
                        <div
                          key={asig.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {persona.nombre_completo}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${areaMeta.badgeClass}`}
                            >
                              {asig.rol_en_obra || areaMeta.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {persona.cuadrilla ||
                              persona.especialidad ||
                              areaMeta.label}
                          </p>
                          {(planoAsig || asig.departamento) && (
                            <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300 truncate">
                              {[planoAsig?.piso, asig.departamento]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: PLANOS Y UBICACIONES */}
        {activeTab === "planos" && (
          <div className="space-y-4">
            {/* Input oculto para reemplazar rápidamente el archivo de plano activo */}
            <input
              ref={replaceFileInputRef}
              type="file"
              accept=".pdf,image/*"
              onChange={handleQuickReplacePlanoFile}
              className="hidden"
            />

            {/* SMARTPHONE (< md): Niveles en acordeón estricto + Departamentos en 1 fila deslizable */}
            <div className="md:hidden space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Niveles y Departamentos
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setNuevoNivelOpen(true)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    Nivel
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeminiOpen(true)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    IA
                  </button>
                </div>
              </div>

              {planosOrdenados.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Sin niveles registrados aún. Crea uno con &ldquo;+ Nivel&rdquo;.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {planosOrdenados.map((pl) => {
                    const isExpanded = expandedMobileLevelId === pl.id;
                    const lvlResumen = getLevelResumen(pl);
                    const lvlElementos = elementos.filter(
                      (el) =>
                        el.plano_id === pl.id ||
                        el.piso.trim().toLowerCase() ===
                          pl.piso.trim().toLowerCase()
                    );
                    const lvlDepSet = new Set<string>();
                    for (const el of lvlElementos) {
                      lvlDepSet.add(normalizeDepartamento(el.departamento));
                    }
                    if (activePlano?.id === pl.id) {
                      for (const dep of customDepartamentos) {
                        if (dep.trim()) lvlDepSet.add(dep.trim());
                      }
                    }
                    const lvlDepartamentos = Array.from(lvlDepSet).sort(
                      (a, b) => {
                        if (a === DEPARTAMENTO_SIN_ASIGNAR) return 1;
                        if (b === DEPARTAMENTO_SIN_ASIGNAR) return -1;
                        return a.localeCompare(b, "es", { numeric: true });
                      }
                    );

                    return (
                      <div
                        key={pl.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                      >
                        <div
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50/80 dark:bg-slate-900 ${
                            isExpanded
                              ? "border-b border-slate-100 dark:border-slate-800"
                              : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenDepMenuKey(null);
                              setExpandedMobileLevelId((prev) =>
                                prev === pl.id ? null : pl.id
                              );
                            }}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                            )}
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {pl.piso}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                              {lvlResumen.avancePonderadoPct}%
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title={`Agregar departamento en ${pl.piso}`}
                              onClick={() => {
                                setActivePlanoId(pl.id);
                                setNuevoDeptoModalOpen(true);
                              }}
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-dashed border-sky-400 dark:border-sky-600 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
                            >
                              <Plus className="h-3 w-3" />
                              Depto
                            </button>
                            <button
                              type="button"
                              aria-label={`Editar ${pl.piso}`}
                              onClick={() => openEditPlanoModal(pl)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${pl.piso}`}
                              onClick={() => setDeletingPlano(pl)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="p-2.5">
                            {lvlDepartamentos.length === 0 ? (
                              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                                Sin departamentos en este nivel.
                              </p>
                            ) : (
                              <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2.5 pb-1">
                                {lvlDepartamentos.map((dep) => {
                                  const depElementos = lvlElementos.filter(
                                    (el) =>
                                      normalizeDepartamento(el.departamento) ===
                                      dep
                                  );
                                  const depResumen =
                                    calcularResumenAvance(depElementos);
                                  const depObservados = depElementos.filter(
                                    (el) => el.estado === "observado"
                                  ).length;
                                  const depPlano = resolvePlanoForDepartamento(
                                    pl,
                                    dep
                                  );
                                  const depHasImage =
                                    Boolean(depPlano?.archivo_url) &&
                                    depPlano?.archivo_tipo !== "pdf" &&
                                    !depPlano?.archivo_url
                                      ?.toLowerCase()
                                      .includes(".pdf");
                                  const menuKey = `${pl.id}::${dep}`;
                                  const menuOpen = openDepMenuKey === menuKey;

                                  return (
                                    <div
                                      key={dep}
                                      role="button"
                                      tabIndex={0}
                                      onClick={() => {
                                        setOpenDepMenuKey(null);
                                        setActivePlanoId(pl.id);
                                        setDepartamentoFiltro(dep);
                                        setSelectedElementoId(null);
                                        setQuickPopoverOpen(false);
                                        setDrawerOpen(false);
                                        setRelocatingElementoId(null);
                                        setPlacementMode(false);
                                        setMobileViewerOpen(true);
                                      }}
                                      onKeyDown={(e) => {
                                        if (
                                          e.key === "Enter" ||
                                          e.key === " "
                                        ) {
                                          e.preventDefault();
                                          setOpenDepMenuKey(null);
                                          setActivePlanoId(pl.id);
                                          setDepartamentoFiltro(dep);
                                          setSelectedElementoId(null);
                                          setQuickPopoverOpen(false);
                                          setDrawerOpen(false);
                                          setRelocatingElementoId(null);
                                          setPlacementMode(false);
                                          setMobileViewerOpen(true);
                                        }
                                      }}
                                      className="relative w-[155px] shrink-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 text-left active:scale-[0.98] transition-transform cursor-pointer"
                                    >
                                      <div className="aspect-[4/3] w-full rounded-t-xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center relative border-b border-slate-200/70 dark:border-slate-800">
                                        {depHasImage && depPlano?.archivo_url ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={depPlano.archivo_url}
                                            alt={`Plano ${dep}`}
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <MapPin className="h-6 w-6 text-slate-400 dark:text-slate-500" />
                                        )}
                                      </div>

                                      <button
                                        type="button"
                                        aria-label={`Opciones de ${dep}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenDepMenuKey((prev) =>
                                            prev === menuKey ? null : menuKey
                                          );
                                        }}
                                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-2xs z-10"
                                      >
                                        <MoreVertical className="h-3.5 w-3.5" />
                                      </button>

                                      {menuOpen && (
                                        <div
                                          onClick={(e) => e.stopPropagation()}
                                          className="absolute top-8 right-1.5 z-20 w-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1"
                                        >
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenDepMenuKey(null);
                                              setActivePlanoId(pl.id);
                                              openEditDepModal(dep);
                                            }}
                                            className="w-full px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                                          >
                                            <Pencil className="h-3 w-3" />
                                            Editar
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenDepMenuKey(null);
                                              setActivePlanoId(pl.id);
                                              setDeleteDepWithElements(false);
                                              setDeletingDep(dep);
                                            }}
                                            className="w-full px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-1.5"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                            Eliminar
                                          </button>
                                        </div>
                                      )}

                                      <div className="p-2 flex flex-col gap-1.5 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                            {dep}
                                          </span>
                                          <span className="text-[11px] font-bold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                                            {depResumen.avancePonderadoPct}%
                                          </span>
                                        </div>

                                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                          <div
                                            className="h-full rounded-full bg-sky-600 dark:bg-sky-500 transition-all"
                                            style={{
                                              width: `${depResumen.avancePonderadoPct}%`,
                                            }}
                                          />
                                        </div>

                                        <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-auto pt-0.5">
                                          <span>
                                            {depElementos.length}{" "}
                                            {depElementos.length === 1
                                              ? "elem."
                                              : "elems."}
                                          </span>
                                          {depObservados > 0 && (
                                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                                              {depObservados} obs.
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ESCRITORIO (md+): Vista dividida intacta */}
            <div className="hidden md:block min-w-0 space-y-4">
              {/* Niveles: encabezado con + Nuevo nivel a la derecha y cinta deslizable */}
              <div className="space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Niveles
                </span>
                <button
                  type="button"
                  onClick={() => setNuevoNivelOpen(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Nuevo nivel
                </button>
              </div>

              <HorizontalScrollStrip ariaLabel="niveles" className="gap-2">
                {planosOrdenados.length === 0 ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400 px-2 py-1">
                    Sin niveles registrados aún
                  </span>
                ) : (
                  planosOrdenados.map((pl) => {
                    const isSelected = activePlano?.id === pl.id;
                    const lvlResumen = getLevelResumen(pl);
                    return (
                      <div
                        key={pl.id}
                        className={`group inline-flex items-center gap-1 rounded-xl border transition-colors shrink-0 ${
                          isSelected
                            ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <button
                          type="button"
                          title={`${pl.piso}: ${lvlResumen.avancePonderadoPct}% ponderado`}
                          onClick={() => {
                            setActivePlanoId(pl.id);
                            setDepartamentoFiltro("todos");
                            setRelocatingElementoId(null);
                            setPlacementMode(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                        >
                          <span>{pl.piso}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {lvlResumen.avancePonderadoPct}%
                          </span>
                        </button>

                        <div className="inline-flex items-center pr-1.5 gap-0.5">
                          <button
                            type="button"
                            title={`Editar ${pl.piso}`}
                            aria-label={`Editar ${pl.piso}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditPlanoModal(pl);
                            }}
                            className={`p-1 rounded-lg transition-opacity opacity-70 group-hover:opacity-100 focus:opacity-100 ${
                              isSelected
                                ? "hover:bg-white/15 text-white/90"
                                : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            }`}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title={`Eliminar ${pl.piso}`}
                            aria-label={`Eliminar ${pl.piso}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingPlano(pl);
                            }}
                            className={`p-1 rounded-lg transition-opacity opacity-70 group-hover:opacity-100 focus:opacity-100 ${
                              isSelected
                                ? "hover:bg-white/15 text-white/90"
                                : "hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            }`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </HorizontalScrollStrip>
            </div>

            {/* Departamentos: encabezado con + Departamento y Cuadro de vanos / Gemini a la derecha */}
            <div className="space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Departamentos
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setNuevoDeptoModalOpen(true)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 sm:px-3 rounded-xl border border-dashed border-sky-400 dark:border-sky-600 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Departamento
                  </button>

                  <button
                    type="button"
                    onClick={() => setGeminiOpen(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs whitespace-nowrap transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      Cuadro de vanos / Gemini
                    </span>
                    <span className="sm:hidden">Cuadro / IA</span>
                  </button>
                </div>
              </div>

              {/* Cinta horizontal deslizable de departamentos del nivel activo */}
              <HorizontalScrollStrip
                ariaLabel="departamentos"
                className="items-stretch gap-2.5"
              >
                {departamentosDelNivel.map((dep) => {
                  const isSelected = activeDepartamento === dep;
                  const depElementos = elementosDelNivel.filter(
                    (el) => normalizeDepartamento(el.departamento) === dep
                  );
                  const depResumen = calcularResumenAvance(depElementos);
                  const depPlano = resolvePlanoForDepartamento(activePlano, dep);
                  const depHasImage =
                    Boolean(depPlano?.archivo_url) &&
                    depPlano?.archivo_tipo !== "pdf" &&
                    !depPlano?.archivo_url?.toLowerCase().includes(".pdf");

                  return (
                    <div
                      key={dep}
                      onClick={() => {
                        setDepartamentoFiltro(dep);
                        setRelocatingElementoId(null);
                        setPlacementMode(false);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setDepartamentoFiltro(dep);
                          setRelocatingElementoId(null);
                          setPlacementMode(false);
                        }
                      }}
                      className={`group min-w-[210px] sm:min-w-[225px] shrink-0 flex items-center gap-2.5 p-2 rounded-xl border text-left cursor-pointer transition-all ${
                        isSelected
                          ? "bg-sky-50/70 dark:bg-sky-950/40 border-sky-500 ring-1 ring-sky-500/40 shadow-2xs"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="h-11 w-14 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                        {depHasImage && depPlano?.archivo_url ? (
                          <img
                            src={depPlano.archivo_url}
                            alt={`Plano ${dep}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <MapPin className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {dep}
                          </span>
                          <div className="inline-flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title={`Editar ${dep}`}
                              aria-label={`Editar ${dep}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDepModal(dep);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 opacity-70 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title={`Eliminar ${dep}`}
                              aria-label={`Eliminar ${dep}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteDepWithElements(false);
                                setDeletingDep(dep);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 opacity-70 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {depResumen.avancePonderadoPct}% ·{" "}
                          {depElementos.length}{" "}
                          {depElementos.length === 1 ? "elem." : "elems."}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </HorizontalScrollStrip>
            </div>

            {/* Plano del departamento (100% ancho) + Tabla de elementos debajo */}
            <div className="space-y-4">
              <div
                ref={viewerSectionRef}
                className="w-full min-w-0 relative"
              >
                <PlanoViewer
                  plano={activeDepartamentoPlano ?? activePlano}
                  headerTitle={
                    activeDepartamento ||
                    activeDepartamentoPlano?.nombre ||
                    activePlano?.nombre
                  }
                  versiones={activeDepartamentoPlanoVersiones}
                  elementos={elementosDelDepartamento}
                  selectedElementoId={selectedElementoId}
                  placementMode={placementMode}
                  relocatingElemento={relocatingElemento}
                  statusFilter={estadoFiltro}
                  onStatusFilterChange={setEstadoFiltro}
                  onSelectElemento={(el) => {
                    setSelectedElementoId(el.id);
                    setQuickPopoverOpen(true);
                  }}
                  onPlaceAt={handlePlaceAt}
                  onRelocateElemento={handleRelocateElemento}
                  onCancelRelocate={() => setRelocatingElementoId(null)}
                  onTogglePlacementMode={() => {
                    setRelocatingElementoId(null);
                    setPlacementMode((prev) => !prev);
                  }}
                  onOpenReplaceFile={
                    activeDepartamentoPlano ?? activePlano
                      ? () => replaceFileInputRef.current?.click()
                      : undefined
                  }
                />

                {quickPopoverOpen && !mobileViewerOpen && selectedElemento && (
                  <div
                    className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/20 rounded-2xl"
                    onClick={() => setQuickPopoverOpen(false)}
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedElemento.codigo}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Reubicar elemento"
                            aria-label="Reubicar elemento"
                            onClick={() => {
                              setQuickPopoverOpen(false);
                              handleStartRelocate(selectedElemento);
                            }}
                            className="p-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                          >
                            <Move className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cerrar ventana rápida"
                            onClick={() => setQuickPopoverOpen(false)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        {(
                          [
                            "pendiente",
                            "en_proceso",
                            "en_sitio",
                            "observado",
                            "instalado",
                          ] as EstadoElemento[]
                        ).map((est) => {
                          const estMeta = getEstadoMeta(est);
                          const isCurrent = selectedElemento.estado === est;
                          return (
                            <button
                              key={est}
                              type="button"
                              onClick={() => {
                                handleUpdateElemento(selectedElemento.id, {
                                  estado: est,
                                });
                                setQuickPopoverOpen(false);
                              }}
                              className={`w-full inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors text-left ${
                                isCurrent
                                  ? estMeta.badgeClass
                                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${estMeta.dotClass}`}
                              />
                              <span className="truncate">{estMeta.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <section className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {activeDepartamento || activePlano?.piso || "Elementos"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {elementosFiltradosDepartamento.length}{" "}
                      {elementosFiltradosDepartamento.length === 1
                        ? "elemento"
                        : "elementos"}
                      {estadoFiltro !== "todos"
                        ? ` (de ${elementosDelDepartamento.length})`
                        : ""}{" "}
                      ·{" "}
                      {
                        elementosFiltradosDepartamento.filter(
                          (e) => e.estado === "instalado"
                        ).length
                      }{" "}
                      instalados
                    </p>
                  </div>
                </div>

                {elementosDelDepartamento.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 px-4 py-8 text-center">
                    No hay elementos registrados en{" "}
                    {activeDepartamento || "este departamento"}. Usa
                    &ldquo;Ubicar elemento&rdquo; o el cuadro de vanos para
                    agregarlos.
                  </p>
                ) : elementosFiltradosDepartamento.length === 0 ? (
                  <div className="px-4 py-8 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No hay elementos con estado &ldquo;
                      {getEstadoMeta(estadoFiltro).label}&rdquo; en{" "}
                      {activeDepartamento || "este departamento"}.
                    </p>
                    <button
                      type="button"
                      onClick={() => setEstadoFiltro("todos")}
                      className="inline-flex items-center px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      Ver todos los estados
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Código
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Tipo
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Estado
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Medidas
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Especificaciones
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Responsable
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap text-right">
                            Acción
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {elementosFiltradosDepartamento.map((el) => {
                          const meta = getEstadoMeta(el?.estado);
                          const tipoMeta = getTipoMeta(el?.tipo);
                          const isRelocating = relocatingElementoId === el.id;
                          const isSelected = selectedElementoId === el.id;
                          const TipoIcon =
                            el?.tipo === "puerta"
                              ? DoorOpen
                              : el?.tipo === "mampara"
                              ? Columns2
                              : el?.tipo === "muro_cortina"
                              ? Grid2x2
                              : el?.tipo === "baranda"
                              ? Layers
                              : AppWindow;

                          return (
                            <tr
                              key={el.id}
                              onClick={() => {
                                setElementoMenu(null);
                                setSelectedElementoId(el.id);
                              }}
                              className={`cursor-pointer transition-colors ${
                                isRelocating
                                  ? "bg-amber-50/70 dark:bg-amber-950/30"
                                  : isSelected
                                  ? "bg-sky-50/60 dark:bg-sky-950/30"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                              }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white">
                                {el.codigo}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                                <span className="inline-flex items-center gap-1.5">
                                  <TipoIcon className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                                  <span>{tipoMeta.label}</span>
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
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
                              <td className="py-2.5 px-3 max-w-[260px] text-[11px] text-slate-600 dark:text-slate-300">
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
                                    const openUp = spaceBelow < 165;
                                    setElementoMenu((prev) =>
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
              </section>
            </div>
            </div>

            {/* SMARTPHONE (< md): Visor a pantalla completa + popover rápido + panel inferior ultra compacto */}
            {mobileViewerOpen && (
              <div className="md:hidden fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950">
                <div className="relative flex-1 min-h-0 flex flex-col">
                  <PlanoViewer
                    mobileFullscreen
                    onBackMobile={() => {
                      setMobileViewerOpen(false);
                      setDrawerOpen(false);
                      setQuickPopoverOpen(false);
                      setSelectedElementoId(null);
                      setRelocatingElementoId(null);
                      setPlacementMode(false);
                    }}
                    plano={activeDepartamentoPlano ?? activePlano}
                    headerTitle={
                      activeDepartamento ||
                      activeDepartamentoPlano?.nombre ||
                      activePlano?.nombre
                    }
                    versiones={activeDepartamentoPlanoVersiones}
                    elementos={elementosDelDepartamento}
                    selectedElementoId={selectedElementoId}
                    placementMode={placementMode}
                    relocatingElemento={relocatingElemento}
                    statusFilter={estadoFiltro}
                    onStatusFilterChange={setEstadoFiltro}
                    onSelectElemento={(el) => {
                      setSelectedElementoId(el.id);
                      setQuickPopoverOpen(true);
                    }}
                    onPlaceAt={handlePlaceAt}
                    onRelocateElemento={handleRelocateElemento}
                    onCancelRelocate={() => setRelocatingElementoId(null)}
                    onTogglePlacementMode={() => {
                      setRelocatingElementoId(null);
                      setPlacementMode((prev) => !prev);
                    }}
                    onOpenReplaceFile={
                      activeDepartamentoPlano ?? activePlano
                        ? () => replaceFileInputRef.current?.click()
                        : undefined
                    }
                  />

                  {/* Ventana rápida flotante para cambiar estado al tocar un marcador */}
                  {quickPopoverOpen && selectedElemento && (
                    <div
                      className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/25"
                      onClick={() => setQuickPopoverOpen(false)}
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {selectedElemento.codigo}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title="Reubicar elemento"
                              aria-label="Reubicar elemento"
                              onClick={() => {
                                setQuickPopoverOpen(false);
                                handleStartRelocate(selectedElemento);
                              }}
                              className="p-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                            >
                              <Move className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cerrar ventana rápida"
                              onClick={() => setQuickPopoverOpen(false)}
                              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          {(
                            [
                              "pendiente",
                              "en_proceso",
                              "en_sitio",
                              "observado",
                              "instalado",
                            ] as EstadoElemento[]
                          ).map((est) => {
                            const estMeta = getEstadoMeta(est);
                            const isCurrent = selectedElemento.estado === est;
                            return (
                              <button
                                key={est}
                                type="button"
                                onClick={() => {
                                  handleUpdateElemento(selectedElemento.id, {
                                    estado: est,
                                  });
                                  setQuickPopoverOpen(false);
                                }}
                                className={`w-full inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors text-left ${
                                  isCurrent
                                    ? estMeta.badgeClass
                                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                                }`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${estMeta.dotClass}`}
                                />
                                <span className="truncate">{estMeta.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Franja inferior ultra compacta: izq 2 líneas (código+tipo, medida completa), der badge + Editar/Eliminar */}
                <div className="min-h-[68px] shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center">
                  {selectedElemento ? (
                    <div className="w-full flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs font-bold text-slate-900 dark:text-white shrink-0">
                            {selectedElemento.codigo}
                          </span>
                          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            · {getTipoMeta(selectedElemento.tipo).label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-tight break-words">
                          {selectedElemento.dimensiones || "Sin medida"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${
                            getEstadoMeta(selectedElemento.estado).badgeClass
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              getEstadoMeta(selectedElemento.estado).dotClass
                            }`}
                          />
                          {getEstadoMeta(selectedElemento.estado).label}
                        </span>
                        <button
                          type="button"
                          title="Editar elemento"
                          aria-label={`Editar ${selectedElemento.codigo}`}
                          onClick={() => setDrawerOpen(true)}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar elemento"
                          aria-label={`Eliminar ${selectedElemento.codigo}`}
                          onClick={() => {
                            setQuickPopoverOpen(false);
                            setConfirmDeleteTarget(selectedElemento);
                          }}
                          className="p-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 w-full text-center">
                      Toca un marcador en el plano
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ELEMENTOS */}
        {activeTab === "elementos" && (
          <div className="space-y-4">
            <MapaAvanceHeatmap
              elementos={elementos}
              getTipologia={(el) =>
                getTipologiaForDepartamento(
                  normalizeDepartamento(el.departamento)
                )
              }
              onEditElemento={(el) => {
                setSelectedElementoId(el.id);
                setDrawerMode("edit");
                setDrawerOpen(true);
              }}
              onNotaElemento={(el) => {
                setSelectedElementoId(el.id);
                setDrawerMode("nota");
                setDrawerOpen(true);
              }}
              onHistorialElemento={(el) => {
                setSelectedElementoId(el.id);
                setDrawerMode("historial");
                setDrawerOpen(true);
              }}
              onDeleteElemento={(el) => {
                setConfirmDeleteTarget(el);
              }}
              onJumpToPlano={({ piso, departamento, elemento }) => {
                const targetPlano = planosOrdenados.find(
                  (p) =>
                    p.piso.trim().toLowerCase() === piso.trim().toLowerCase()
                );
                if (targetPlano) {
                  setActivePlanoId(targetPlano.id);
                  setExpandedMobileLevelId(targetPlano.id);
                }
                if (departamento) {
                  setDepartamentoFiltro(departamento);
                } else {
                  setDepartamentoFiltro("todos");
                }
                if (elemento) {
                  setSelectedElementoId(elemento.id);
                }
                setRelocatingElementoId(null);
                setPlacementMode(false);
                setActiveTab("planos");
                if (typeof window !== "undefined") {
                  if (window.innerWidth < 768) {
                    setMobileViewerOpen(true);
                  } else {
                    setTimeout(() => {
                      viewerSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "nearest",
                      });
                    }, 80);
                  }
                }
              }}
            />
          </div>
        )}

        {/* TAB 4: SEGUIMIENTO */}
        {activeTab === "seguimiento" && (
          <div className="space-y-6">
            <IncidenciasManager
              incidencias={incidenciasObra}
              proyectos={[proyectoActivo]}
              planos={planosList}
              elementos={elementos}
              personal={personalCatalog}
              fixedProyectoId={proyectoActivo.id}
              isDemoMode={isDemoMode}
              onIncidenciaCreated={(inc) =>
                setIncidenciasObra((prev) => [inc, ...prev])
              }
              onIncidenciaUpdated={(inc) =>
                setIncidenciasObra((prev) =>
                  prev.map((i) => (i.id === inc.id ? inc : i))
                )
              }
              onIncidenciaDeleted={(id) =>
                setIncidenciasObra((prev) => prev.filter((i) => i.id !== id))
              }
            />
            <TablaRetrasos
              elementos={elementos}
              proyectos={[proyectoActivo]}
              initialFilter="retrasos"
            />
            <CargaResponsable
              elementos={elementos}
              personal={personalCatalog}
              asignaciones={asignacionesObra}
            />
          </div>
        )}

        {/* TAB 5: HISTORIAL */}
        {activeTab === "historial" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Historial de movimientos en obra
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Registro cronológico de cambios de estado, motivos y
                  evidencias ({historialFiltrado.length})
                </p>
              </div>
              <div className="relative sm:w-64">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historialSearch}
                  onChange={(e) => setHistorialSearch(e.target.value)}
                  placeholder="Filtrar por código, usuario..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {historialFiltrado.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No hay movimientos registrados para este criterio.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {historialFiltrado.map((h) => {
                  const el = elementoMap.get(h.elemento_id);
                  const nuevoMeta = getEstadoMeta(h.estado_nuevo);
                  const antMeta = h.estado_anterior
                    ? getEstadoMeta(h.estado_anterior)
                    : null;

                  return (
                    <div
                      key={h.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {el?.codigo ?? "Elemento"}
                          </span>
                          {el && (
                            <span className="text-slate-500 dark:text-slate-400">
                              {el.piso}
                              {el.departamento ? ` · ${el.departamento}` : ""}
                            </span>
                          )}
                          {antMeta && (
                            <span className="text-slate-400">
                              {antMeta.shortLabel} →
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${nuevoMeta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${nuevoMeta.dotClass}`}
                            />
                            {nuevoMeta.label}
                          </span>
                        </div>

                        {h.comentario && (
                          <p className="text-slate-600 dark:text-slate-300">
                            {h.comentario}
                          </p>
                        )}
                        {h.motivo_retraso && (
                          <p className="text-rose-700 dark:text-rose-400 font-medium">
                            Motivo: {h.motivo_retraso}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right text-[11px] text-slate-400">
                          {h.usuario_email && (
                            <span className="block">{h.usuario_email}</span>
                          )}
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {new Date(h.created_at).toLocaleDateString("es-PE", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        {el && (
                          <button
                            type="button"
                            onClick={() => {
                              if (el.plano_id) setActivePlanoId(el.plano_id);
                              setSelectedElementoId(el.id);
                              setActiveTab("planos");
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/60"
                          >
                            Ver en plano
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Modal rápido para agregar departamento al nivel */}
      {nuevoDeptoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !creatingDepto && resetNuevoDeptoModal()}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCrearDepartamento}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Nuevo departamento
              </h3>
              <button
                type="button"
                disabled={creatingDepto}
                onClick={resetNuevoDeptoModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre del departamento o ambiente *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={nuevoDeptoInput}
                onChange={(e) => setNuevoDeptoInput(e.target.value)}
                placeholder="Ej. Dpto. 203, Áreas Comunes, Fachada"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tipología (para Mapa de avance)
              </label>
              <input
                type="text"
                list="tipologias-sugeridas"
                value={nuevoDeptoTipologia}
                onChange={(e) => setNuevoDeptoTipologia(e.target.value)}
                placeholder={`Auto: ${inferTipologiaDepartamento(
                  nuevoDeptoInput || "Dpto. 203"
                )}`}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fecha de entrega (opcional)
              </label>
              <input
                type="date"
                value={nuevoDeptoFechaEntrega}
                onChange={(e) => setNuevoDeptoFechaEntrega(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              />
              {nuevoDeptoFechaEntrega && (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={nuevoDeptoAplicarATodos}
                    onChange={(e) =>
                      setNuevoDeptoAplicarATodos(e.target.checked)
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                  />
                  <span>
                    Aplicar a todos los elementos de este departamento
                  </span>
                </label>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Plano del departamento (opcional)
              </label>
              <input
                ref={nuevoDeptoFileRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) =>
                  handleSelectNuevoDeptoFile(e.target.files?.[0] ?? null)
                }
              />

              {nuevoDeptoFile ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-2.5 flex items-center gap-2.5">
                  <div className="h-12 w-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                    {nuevoDeptoPreviewUrl ? (
                      <img
                        src={nuevoDeptoPreviewUrl}
                        alt="Vista previa plano"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileText className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {nuevoDeptoFile.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {(nuevoDeptoFile.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectNuevoDeptoFile(null);
                      if (nuevoDeptoFileRef.current) {
                        nuevoDeptoFileRef.current.value = "";
                      }
                    }}
                    aria-label="Quitar archivo"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => nuevoDeptoFileRef.current?.click()}
                  className="w-full h-11 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <ImageUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Subir imagen o PDF del plano
                </button>
              )}

              {!nuevoDeptoFile && (
                <input
                  type="url"
                  value={nuevoDeptoUrlInput}
                  onChange={(e) => setNuevoDeptoUrlInput(e.target.value)}
                  placeholder="O pega URL del plano (https://...)"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                />
              )}
            </div>

            {nuevoDeptoError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
                {nuevoDeptoError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={creatingDepto}
                onClick={resetNuevoDeptoModal}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingDepto}
                className="flex-1 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {creatingDepto && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {creatingDepto ? "Guardando..." : "Agregar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal rápido para nuevo marcador tras tocar el plano */}
      {pendingCoords && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !creatingElemento && setPendingCoords(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateElemento}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Nuevo elemento en {activePlano?.piso ?? "plano"}
              </h3>
              <button
                type="button"
                onClick={() => setPendingCoords(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Código
                </label>
                <input
                  type="text"
                  required
                  value={newCodigo}
                  onChange={(e) => setNewCodigo(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo
                </label>
                <select
                  value={newTipo}
                  onChange={(e) => setNewTipo(e.target.value as TipoElemento)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="ventana">Ventana</option>
                  <option value="mampara">Mampara</option>
                  <option value="puerta">Puerta</option>
                  <option value="muro_cortina">Muro cortina</option>
                  <option value="baranda">Baranda</option>
                </select>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dimensiones
                </label>
                <input
                  type="text"
                  value={newDimensiones}
                  onChange={(e) => setNewDimensiones(e.target.value)}
                  placeholder="Ej. 2400 x 1500 mm"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Especificaciones
                </label>
                <textarea
                  rows={2}
                  value={newEspecificacion}
                  onChange={(e) => setNewEspecificacion(e.target.value)}
                  placeholder="Ej. Serie 62 aluminio anodizado negro, vidrio templado 8 mm..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Responsable / Cuadrilla
              </label>
              <input
                type="text"
                list="nuevo-elemento-responsables"
                value={newResponsable}
                onChange={(e) => setNewResponsable(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="nuevo-elemento-responsables">
                {Array.from(
                  new Set(
                    personalCatalog
                      .filter((p) => p.activo)
                      .map((p) => p.cuadrilla?.trim() || p.nombre_completo)
                  )
                ).map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={creatingElemento}
                onClick={() => setPendingCoords(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingElemento}
                className="flex-1 h-10 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {creatingElemento && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Guardar marcador
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de confirmación explícita para eliminar elemento */}
      {confirmDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !deleting && setConfirmDeleteTarget(null)}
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
                  Eliminar elemento {confirmDeleteTarget.codigo}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  ¿Confirmas que deseas eliminar permanentemente{" "}
                  <strong>{confirmDeleteTarget.codigo}</strong> (
                  {confirmDeleteTarget.piso} ·{" "}
                  {normalizeDepartamento(confirmDeleteTarget.departamento)} ·{" "}
                  {confirmDeleteTarget.zona})? Esta acción no se puede deshacer.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteElemento}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deleting ? "Eliminando..." : "Sí, eliminar elemento"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ventana de acción de elemento (Editar / Nueva nota / Ver historial) */}
      <ElementoDrawer
        elemento={drawerOpen ? selectedElemento : null}
        historial={historial}
        isDemoMode={isDemoMode}
        mode={drawerMode}
        onClose={() => setDrawerOpen(false)}
        onUpdateElemento={handleUpdateElemento}
      />

      {/* Modal para agregar nuevo nivel/piso */}
      <NuevoNivelModal
        isOpen={nuevoNivelOpen}
        proyectoId={proyectoActivo.id}
        isDemoMode={isDemoMode}
        existingCount={planosList.length}
        onClose={() => setNuevoNivelOpen(false)}
        onCreated={handleNivelCreated}
      />

      {/* Modal para confirmar reemplazo de plano y guardar versión anterior */}
      {pendingReplaceFile && activePlano && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !replacingFile && setPendingReplaceFile(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmReplacePlanoFile}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Actualizar versión de {activePlano.piso}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Archivo nuevo:{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {pendingReplaceFile.name}
                </strong>
                . La versión actual se guardará automáticamente en{" "}
                <em>Historial de versiones</em> sin mover tus marcadores.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motivo del cambio (opcional)
              </label>
              <input
                type="text"
                autoFocus
                value={replaceMotivoCambio}
                onChange={(e) => setReplaceMotivoCambio(e.target.value)}
                placeholder="Ej. Revisión B: modificación de vanos en fachada"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={replacingFile}
                onClick={() => setPendingReplaceFile(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={replacingFile}
                className="flex-1 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {replacingFile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Guardar nueva versión
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal para editar información general de la obra */}
      {editObraOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveObraEdit}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Editar información de la obra
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {proyectoActivo.codigo} · Datos generales, cliente y
                  cronograma
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditObraOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la obra
                </label>
                <input
                  type="text"
                  required
                  value={editObraForm.nombre}
                  onChange={(e) =>
                    setEditObraForm((f) => ({ ...f, nombre: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ubicación
                </label>
                <input
                  type="text"
                  required
                  value={editObraForm.ubicacion}
                  onChange={(e) =>
                    setEditObraForm((f) => ({
                      ...f,
                      ubicacion: e.target.value,
                    }))
                  }
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cliente (CRM)
                  </label>
                  <select
                    value={editObraForm.clienteId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const found = clientesCatalog.find(
                        (c) => c.id === nextId
                      );
                      setEditObraForm((f) => ({
                        ...f,
                        clienteId: nextId,
                        clienteNombre: found
                          ? found.razon_social
                          : f.clienteNombre,
                      }));
                    }}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="">
                      {editObraForm.clienteNombre || "Solo texto"}
                    </option>
                    {clientesCatalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.razon_social} ({c.numero_documento})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Estado contractual
                  </label>
                  <select
                    value={editObraForm.estado}
                    onChange={(e) =>
                      setEditObraForm((f) => ({
                        ...f,
                        estado: e.target.value as EstadoProyecto,
                      }))
                    }
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {Object.entries(PROYECTO_ESTADO_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha de inicio
                  </label>
                  <input
                    type="date"
                    value={editObraForm.fechaInicio}
                    onChange={(e) =>
                      setEditObraForm((f) => ({
                        ...f,
                        fechaInicio: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Entrega estimada
                  </label>
                  <input
                    type="date"
                    value={editObraForm.fechaEntrega}
                    onChange={(e) =>
                      setEditObraForm((f) => ({
                        ...f,
                        fechaEntrega: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={savingObraEdit}
                onClick={() => setEditObraOpen(false)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingObraEdit}
                className="flex-1 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {savingObraEdit && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modales para editar / eliminar niveles y departamentos */}
      {editingPlano && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditPlano}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editar nivel
              </h3>
              <button
                type="button"
                onClick={() => setEditingPlano(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nivel / Piso
                </label>
                <input
                  type="text"
                  required
                  value={editPlanoPiso}
                  onChange={(e) => setEditPlanoPiso(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre del plano
                </label>
                <input
                  type="text"
                  value={editPlanoNombre}
                  onChange={(e) => setEditPlanoNombre(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={savingPlanoEdit}
                onClick={() => setEditingPlano(null)}
                className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPlanoEdit}
                className="flex-1 h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {savingPlanoEdit && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingPlano && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Eliminar nivel &ldquo;{deletingPlano.piso}&rdquo;
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Se eliminará el plano del nivel, su historial de versiones y{" "}
                  <strong>
                    {
                      elementos.filter((e) => e.plano_id === deletingPlano.id)
                        .length
                    }{" "}
                    elementos
                  </strong>{" "}
                  asociados. Esta acción no se puede deshacer.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deletingPlanoLoading}
                onClick={() => setDeletingPlano(null)}
                className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingPlanoLoading}
                onClick={handleConfirmDeletePlano}
                className="flex-1 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {deletingPlanoLoading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Eliminar nivel
              </button>
            </div>
          </div>
        </div>
      )}

      {editingDep && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditDep}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editar departamento
              </h3>
              <button
                type="button"
                onClick={() => setEditingDep(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre del departamento / zona
              </label>
              <input
                type="text"
                required
                value={editDepNombre}
                onChange={(e) => setEditDepNombre(e.target.value)}
                placeholder="Ej. Dpto. 201, Áreas Comunes..."
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tipología (para Mapa de avance)
              </label>
              <input
                type="text"
                list="tipologias-sugeridas"
                value={editDepTipologia}
                onChange={(e) => setEditDepTipologia(e.target.value)}
                placeholder={`Auto: ${inferTipologiaDepartamento(
                  editDepNombre || "Dpto. 201"
                )}`}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={savingDepEdit}
                onClick={() => setEditingDep(null)}
                className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingDepEdit}
                className="flex-1 h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {savingDepEdit && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingDep && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Eliminar departamento &ldquo;{deletingDep}&rdquo;
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Por defecto sus{" "}
                  <strong>
                    {
                      elementosDelNivel.filter(
                        (e) =>
                          normalizeDepartamento(e.departamento) === deletingDep
                      ).length
                    }{" "}
                    elementos
                  </strong>{" "}
                  pasarán a &ldquo;Sin asignar&rdquo; para no perder avances.
                </p>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={deleteDepWithElements}
                    onChange={(e) => setDeleteDepWithElements(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-rose-600 focus:ring-rose-500"
                  />
                  Eliminar también los elementos de este departamento
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deletingDepLoading}
                onClick={() => setDeletingDep(null)}
                className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingDepLoading}
                onClick={handleConfirmDeleteDep}
                className="flex-1 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {deletingDepLoading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de cuadro de vanos editable e importación con Gemini */}
      <GeminiPlanoImporter
        key={`${activePlano?.id ?? "no-plano"}-${departamentoFiltro}`}
        isOpen={geminiOpen}
        proyectoId={proyectoActivo.id}
        planoId={activePlano?.id ?? null}
        currentPlano={activePlano}
        defaultPiso={activePlano?.piso ?? "Piso 01"}
        defaultDepartamento={
          departamentoFiltro !== "todos" &&
          departamentoFiltro !== DEPARTAMENTO_SIN_ASIGNAR
            ? departamentoFiltro
            : ""
        }
        departamentosDisponibles={departamentosSugeridosParaInput}
        isDemoMode={isDemoMode}
        onClose={() => setGeminiOpen(false)}
        onImportElementos={handleImportFromGemini}
        onPlanoUpdated={handlePlanoUpdated}
        onVersionCreated={(ver) =>
          setPlanosVersiones((prev) => [ver, ...prev])
        }
      />

      <datalist id="tipologias-sugeridas">
        {TIPOLOGIAS_SUGERIDAS.map((tip) => (
          <option key={tip} value={tip} />
        ))}
      </datalist>

      {elementoMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: elementoMenu.top,
              left: elementoMenu.left,
              transform: elementoMenu.openUp ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 text-left"
          >
            <button
              type="button"
              onClick={() => {
                const target = elementoMenu.elemento;
                setElementoMenu(null);
                setSelectedElementoId(target.id);
                setDrawerMode("edit");
                setDrawerOpen(true);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => {
                const target = elementoMenu.elemento;
                setElementoMenu(null);
                setSelectedElementoId(target.id);
                setDrawerMode("nota");
                setDrawerOpen(true);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Nueva nota
            </button>
            <button
              type="button"
              onClick={() => {
                const target = elementoMenu.elemento;
                setElementoMenu(null);
                setSelectedElementoId(target.id);
                setDrawerMode("historial");
                setDrawerOpen(true);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <History className="h-3.5 w-3.5" />
              Ver historial
            </button>
            <button
              type="button"
              onClick={() => {
                const target = elementoMenu.elemento;
                setElementoMenu(null);
                setConfirmDeleteTarget(target);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>,
          document.body
        )}
    </AppShell>
  );
}
