"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  Layers,
  LayoutGrid,
  Loader2,
  MapPin,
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
import { EstadoProgressBar } from "@/components/gerencia/EstadoProgressBar";
import { IncidenciasManager } from "@/components/gerencia/IncidenciasManager";
import { MatrizElevacion } from "@/components/gerencia/MatrizElevacion";
import { TablaRetrasos } from "@/components/gerencia/TablaRetrasos";
import { ElementoDrawer } from "@/components/planos/ElementoDrawer";
import { GeminiPlanoImporter } from "@/components/planos/GeminiPlanoImporter";
import { NuevoNivelModal } from "@/components/planos/NuevoNivelModal";
import { PlanoViewer } from "@/components/planos/PlanoViewer";
import {
  DEMO_UPDATED_EVENT,
  createElemento as createDemoElemento,
  deleteElemento as deleteDemoElemento,
  fileToDemoUrl,
  getDemoObraDetail,
  loadDemoState,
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
  ESTADOS_ORDEN,
  PROYECTO_ESTADO_META,
  getEstadoMeta,
  getTipoMeta,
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

  const [estadoFiltro, setEstadoFiltro] = useState<EstadoElemento | "todos">(
    "todos"
  );
  const [departamentoFiltro, setDepartamentoFiltro] = useState<string>("todos");
  const [customDepartamentos, setCustomDepartamentos] = useState<string[]>([]);
  const [nuevoDeptoModalOpen, setNuevoDeptoModalOpen] = useState(false);
  const [nuevoDeptoInput, setNuevoDeptoInput] = useState("");

  const [search, setSearch] = useState("");
  const [placementMode, setPlacementMode] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{
    posX: number;
    posY: number;
  } | null>(null);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [nuevoNivelOpen, setNuevoNivelOpen] = useState(false);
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
  const [newResponsable, setNewResponsable] = useState("Cuadrilla Alpha");
  const [creatingElemento, setCreatingElemento] = useState(false);

  const planosOrdenados = useMemo(
    () => sortPlanosPorPiso(planosList),
    [planosList]
  );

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
    return elementos.filter((el) => {
      if (!activePlano) return true;
      if (el.plano_id) return el.plano_id === activePlano.id;
      return el.piso === activePlano.piso;
    });
  }, [elementos, activePlano]);

  // Lista única de departamentos en el nivel activo + departamentos creados por el usuario
  const departamentosDelNivel = useMemo(() => {
    const set = new Set<string>();
    for (const el of elementosDelNivel) {
      set.add(normalizeDepartamento(el.departamento));
    }
    for (const dep of customDepartamentos) {
      if (dep.trim()) set.add(dep.trim());
    }
    return Array.from(set).sort((a, b) => {
      if (a === DEPARTAMENTO_SIN_ASIGNAR) return 1;
      if (b === DEPARTAMENTO_SIN_ASIGNAR) return -1;
      return a.localeCompare(b, "es", { numeric: true });
    });
  }, [elementosDelNivel, customDepartamentos]);

  const departamentosSugeridosParaInput = useMemo(() => {
    const set = new Set<string>([
      ...departamentosDelNivel.filter((d) => d !== DEPARTAMENTO_SIN_ASIGNAR),
      ...DEPARTAMENTOS_SUGERIDOS,
    ]);
    return Array.from(set);
  }, [departamentosDelNivel]);

  const elementosDelPlano = useMemo(() => {
    const q = search.trim().toLowerCase();
    return elementosDelNivel.filter((el) => {
      if (estadoFiltro !== "todos" && el.estado !== estadoFiltro) {
        return false;
      }
      if (
        departamentoFiltro !== "todos" &&
        normalizeDepartamento(el.departamento) !== departamentoFiltro
      ) {
        return false;
      }
      if (q) {
        const hay = `${el.codigo} ${el.zona} ${el.piso} ${el.departamento ?? ""} ${el.responsable ?? ""}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [elementosDelNivel, estadoFiltro, departamentoFiltro, search]);

  // Agrupación visual por departamento dentro del nivel activo
  const gruposPorDepartamento = useMemo(() => {
    const map = new Map<string, Elemento[]>();

    for (const el of elementosDelPlano) {
      const dep = normalizeDepartamento(el.departamento);
      const list = map.get(dep);
      if (list) {
        list.push(el);
      } else {
        map.set(dep, [el]);
      }
    }

    // Si hay filtro de departamento específico o búsqueda vacía y departamento creado sin elementos aún
    if (
      departamentoFiltro !== "todos" &&
      !map.has(departamentoFiltro) &&
      search.trim() === "" &&
      estadoFiltro === "todos"
    ) {
      map.set(departamentoFiltro, []);
    }

    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === DEPARTAMENTO_SIN_ASIGNAR) return 1;
      if (b === DEPARTAMENTO_SIN_ASIGNAR) return -1;
      return a.localeCompare(b, "es", { numeric: true });
    });
  }, [elementosDelPlano, departamentoFiltro, search, estadoFiltro]);

  const selectedElemento = useMemo(
    () => elementos.find((e) => e.id === selectedElementoId) ?? null,
    [elementos, selectedElementoId]
  );

  const relocatingElemento = useMemo(
    () => elementos.find((e) => e.id === relocatingElementoId) ?? null,
    [elementos, relocatingElementoId]
  );

  const resumenObra = useMemo(
    () => calcularResumenAvance(elementos),
    [elementos]
  );

  const resumenNivel = useMemo(
    () => calcularResumenAvance(elementosDelNivel),
    [elementosDelNivel]
  );

  function getLevelResumen(plano: Plano) {
    const items = elementos.filter((el) =>
      el.plano_id ? el.plano_id === plano.id : el.piso === plano.piso
    );
    return calcularResumenAvance(items);
  }

  function handleCrearDepartamento(e: React.FormEvent) {
    e.preventDefault();
    const depClean = nuevoDeptoInput.trim();
    if (!depClean) return;

    setCustomDepartamentos((prev) =>
      prev.includes(depClean) ? prev : [...prev, depClean]
    );
    setDepartamentoFiltro(depClean);
    setNewDepartamento(depClean);
    setNuevoDeptoInput("");
    setNuevoDeptoModalOpen(false);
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
        setHistorial((prev) => [result.historial, ...prev]);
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
      id: `hist-${Date.now()}`,
      elemento_id: elementoId,
      estado_anterior: current.estado,
      estado_nuevo: updated.estado,
      comentario: registro?.comentario ?? null,
      motivo_retraso: registro?.motivo_retraso ?? null,
      evidencia_url: registro?.evidencia_url ?? null,
      usuario_email: userEmail ?? "supervisor@levo.pe",
      created_at: nowIso,
    };
    setHistorial((prev) => [newHist, ...prev]);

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
      departamentoFiltro !== "todos" &&
        departamentoFiltro !== DEPARTAMENTO_SIN_ASIGNAR
        ? departamentoFiltro
        : ""
    );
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

    const nuevoElemento: Elemento = {
      id: tempId,
      proyecto_id: proyectoActivo.id,
      plano_id: activePlano?.id ?? null,
      codigo: codigoClean,
      tipo: newTipo,
      piso: activePlano?.piso ?? "Piso 01",
      zona: newZona.trim() || "General",
      departamento: departamentoClean,
      dimensiones: newDimensiones.trim() || "Por definir",
      especificacion: null,
      estado: "pendiente",
      pos_x: pendingCoords.posX,
      pos_y: pendingCoords.posY,
      responsable: newResponsable.trim() || null,
      fecha_programada: null,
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
          piso: activePlano?.piso ?? "Piso 01",
          zona: newZona.trim() || "General",
          departamento: departamentoClean,
          dimensiones: newDimensiones.trim() || "Por definir",
          pos_x: pendingCoords.posX,
          pos_y: pendingCoords.posY,
          responsable: newResponsable.trim() || null,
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
          estado: nuevoElemento.estado,
          pos_x: nuevoElemento.pos_x,
          pos_y: nuevoElemento.pos_y,
          responsable: nuevoElemento.responsable,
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

  function handleNivelCreated(nuevoPlano: Plano) {
    setPlanosList((prev) => sortPlanosPorPiso([...prev, nuevoPlano]));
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

  const activePlanoVersiones = useMemo(() => {
    if (!activePlano) return [];
    return planosVersiones.filter((v) => v.plano_id === activePlano.id);
  }, [planosVersiones, activePlano]);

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

  return (
    <AppShell
      activeProyectoId={proyectoActivo.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title={proyectoActivo.nombre}
      subtitle={`${proyectoActivo.codigo} · ${proyectoActivo.ubicacion}`}
    >
      <div className="space-y-4">
        {/* Cabecera superior limpia: ← Obras, estado y acceso rápido a editar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/obras"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Obras
            </Link>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${proyectoEstadoMeta.badgeClass}`}
            >
              {proyectoEstadoMeta.label}
            </span>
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

          <button
            type="button"
            onClick={openEditObraModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            Editar
          </button>
        </div>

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
            {/* Información general de la obra (1 sola tarjeta compacta) */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-slate-400 dark:text-slate-500">
                      Cliente:
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {proyectoActivo.cliente}
                    </span>
                    {clienteVinculado && (
                      <Link
                        href="/clientes"
                        className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                      >
                        ({clienteVinculado.tipo_documento}:{" "}
                        {clienteVinculado.numero_documento})
                      </Link>
                    )}
                  </div>

                  <span
                    className="hidden sm:inline text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </span>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300 truncate">
                      {proyectoActivo.ubicacion}
                    </span>
                  </div>

                  <span
                    className="hidden sm:inline text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </span>

                  <div className="flex items-center gap-1.5 tabular-nums">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {proyectoActivo.fecha_inicio ?? "—"} →{" "}
                      {proyectoActivo.fecha_entrega_estimada ?? "Por definir"}
                    </span>
                  </div>

                  <span
                    className="hidden sm:inline text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </span>

                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {planosOrdenados.length} niveles ·{" "}
                      {responsablesUnicos.length} cuadrillas
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openEditObraModal}
                    className="h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("planos")}
                    className="h-8 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Planos
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Fila 1: Gráfica Real vs Plan + Proyección (8 cols) y Avance por estado vertical (4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-8 min-w-0">
                <AvanceProyeccionChart
                  proyecto={proyectoActivo}
                  elementos={elementos}
                  historial={historial}
                />
              </div>
              <div className="lg:col-span-4 min-w-0">
                <EstadoProgressBar
                  elementos={elementos}
                  layout="vertical"
                  onSelectEstado={(est) => {
                    setEstadoFiltro(est);
                    setActiveTab("planos");
                  }}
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
            {/* Cabecera de avance ponderado de obra y nivel */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Avance ponderado de obra
                    </span>
                    <span
                      title="Instalado: 100% · Observado: 75% · En proceso / en sitio: 40% · Pendiente: 0%"
                      className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
                    >
                      {resumenObra.avancePonderadoPct}%{" "}
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        ({resumenObra.total}{" "}
                        {resumenObra.total === 1 ? "elemento" : "elementos"})
                      </span>
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex border border-slate-200/70 dark:border-slate-700">
                    {resumenObra.total > 0 &&
                      ESTADOS_ORDEN.map((estado) => {
                        const count = elementos.filter(
                          (e) => e.estado === estado
                        ).length;
                        if (count === 0) return null;
                        return (
                          <div
                            key={estado}
                            style={{
                              width: `${(count / resumenObra.total) * 100}%`,
                            }}
                            className={ESTADO_META[estado].barClass}
                          />
                        );
                      })}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {resumenObra.instalados} instalados ·{" "}
                    {resumenObra.enProcesoTotal} en proceso ·{" "}
                    {resumenObra.observados} observados ·{" "}
                    {resumenObra.pendientes} pendientes
                  </p>
                </div>

                {activePlano && (
                  <div className="lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-4 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Nivel activo · {activePlano.piso}
                      </span>
                      <span className="text-base sm:text-lg font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                        {resumenNivel.avancePonderadoPct}%{" "}
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          ({resumenNivel.total}{" "}
                          {resumenNivel.total === 1 ? "elem." : "elems."})
                        </span>
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 dark:bg-sky-500 transition-all"
                        style={{
                          width: `${resumenNivel.avancePonderadoPct}%`,
                        }}
                      />
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {resumenNivel.instalados} instalados ·{" "}
                      {resumenNivel.enProcesoTotal} en proceso ·{" "}
                      {resumenNivel.observados} observados ·{" "}
                      {resumenNivel.pendientes} pendientes
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Selector jerárquico Nivel -> Departamento + búsqueda y estados */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs space-y-3">
              {/* Nivel 1: Pisos / Niveles */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {planosOrdenados.length === 0 ? (
                    <span className="text-xs text-slate-500 dark:text-slate-400 px-2 py-1">
                      Sin niveles registrados aún
                    </span>
                  ) : (
                    planosOrdenados.map((pl) => {
                      const isSelected = activePlano?.id === pl.id;
                      const lvlResumen = getLevelResumen(pl);
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          title={`${pl.piso}: ${lvlResumen.avancePonderadoPct}% ponderado (${lvlResumen.instalados} inst · ${lvlResumen.enProcesoTotal} proc · ${lvlResumen.observados} obs · ${lvlResumen.pendientes} pend)`}
                          onClick={() => {
                            setActivePlanoId(pl.id);
                            setDepartamentoFiltro("todos");
                            setRelocatingElementoId(null);
                            setPlacementMode(false);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                            isSelected
                              ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                          }`}
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>{pl.piso}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {lvlResumen.total} · {lvlResumen.avancePonderadoPct}%
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative w-full sm:w-56">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar código, dpto., zona..."
                      className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setNuevoNivelOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
                  >
                    <Plus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Nuevo nivel
                  </button>

                  <button
                    type="button"
                    onClick={() => setGeminiOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs transition-colors"
                  >
                    <Sparkles className="h-4 w-4" />
                    Cuadro de vanos / Gemini
                  </button>
                </div>
              </div>

              {/* Nivel 2: Departamentos dentro del nivel activo */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1 shrink-0 whitespace-nowrap">
              <Building className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Departamentos:</span>
            </span>

            <button
              type="button"
              onClick={() => setDepartamentoFiltro("todos")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                departamentoFiltro === "todos"
                  ? "bg-sky-600 text-white border-sky-600"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              Todos ({elementosDelNivel.length})
            </button>

            {departamentosDelNivel.map((dep) => {
              const active = departamentoFiltro === dep;
              const count = elementosDelNivel.filter(
                (el) => normalizeDepartamento(el.departamento) === dep
              ).length;
              return (
                <button
                  key={dep}
                  type="button"
                  onClick={() =>
                    setDepartamentoFiltro(active ? "todos" : dep)
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  {dep} ({count})
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setNuevoDeptoModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-sky-400 dark:border-sky-600 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-3 w-3" />
              Departamento
            </button>
          </div>

          {/* Filtros de estado */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setEstadoFiltro("todos")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                estadoFiltro === "todos"
                  ? "bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              Todos ({elementosDelNivel.length})
            </button>
            {ESTADOS_ORDEN.map((estado) => {
              const meta = getEstadoMeta(estado);
              const active = estadoFiltro === estado;
              const count = elementosDelNivel.filter(
                (el) => el.estado === estado
              ).length;
              return (
                <button
                  key={estado}
                  type="button"
                  onClick={() => setEstadoFiltro(active ? "todos" : estado)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                    active
                      ? `${meta.badgeClass} ring-2 ${meta.ringClass}`
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Input oculto para reemplazar rápidamente el archivo de plano activo */}
        <input
          ref={replaceFileInputRef}
          type="file"
          accept=".pdf,image/*"
          onChange={handleQuickReplacePlanoFile}
          className="hidden"
        />

        {/* Visor de plano interactivo */}
        <div ref={viewerSectionRef}>
          <PlanoViewer
            plano={activePlano}
            versiones={activePlanoVersiones}
            elementos={elementosDelPlano}
            selectedElementoId={selectedElementoId}
            placementMode={placementMode}
            relocatingElemento={relocatingElemento}
            onSelectElemento={(el) => setSelectedElementoId(el.id)}
            onPlaceAt={handlePlaceAt}
            onRelocateElemento={handleRelocateElemento}
            onCancelRelocate={() => setRelocatingElementoId(null)}
            onTogglePlacementMode={() => {
              setRelocatingElementoId(null);
              setPlacementMode((prev) => !prev);
            }}
            onOpenReplaceFile={
              activePlano ? () => replaceFileInputRef.current?.click() : undefined
            }
          />
        </div>

        {/* Lista/tabla del nivel agrupada visualmente por Departamento */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Elementos en {activePlano?.piso ?? "obra"} (
                {elementosDelPlano.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Agrupados por departamento · Toca una tarjeta para actualizar
                estado o reubicar
              </p>
            </div>
          </div>

          {gruposPorDepartamento.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No hay elementos registrados en este nivel con los filtros actuales.
            </p>
          ) : (
            <div className="space-y-5">
              {gruposPorDepartamento.map(([depNombre, items]) => {
                const instCount = items.filter(
                  (i) => i.estado === "instalado"
                ).length;

                return (
                  <div key={depNombre} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                          {depNombre}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {instCount}/{items.length} instalados
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400 dark:text-slate-500 px-3 py-2">
                        Aún no hay elementos en {depNombre}. Usa &ldquo;Ubicar
                        elemento&rdquo; o el cuadro de vanos para agregarlos.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {items.map((el) => {
                          const meta = getEstadoMeta(el?.estado);
                          const tipoMeta = getTipoMeta(el?.tipo);
                          const isRelocating = relocatingElementoId === el.id;

                          return (
                            <div
                              key={el.id}
                              onClick={() => setSelectedElementoId(el.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedElementoId(el.id);
                                }
                              }}
                              className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                isRelocating
                                  ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/40 ring-2 ring-amber-200 dark:ring-amber-700"
                                  : selectedElementoId === el.id
                                  ? "border-sky-500 bg-sky-50/40 dark:bg-sky-950/40 ring-2 ring-sky-200 dark:ring-sky-800"
                                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white">
                                  {el.codigo}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                                  />
                                  {meta.label}
                                </span>
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                                {tipoMeta.label} · {el.zona} · {el.dimensiones}
                              </p>
                              <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                                Posición: X {el.pos_x}% · Y {el.pos_y}%
                              </p>

                              {el.motivo_retraso && (
                                <p className="text-[11px] text-rose-700 dark:text-rose-400 font-medium mt-1 truncate">
                                  {el.motivo_retraso}
                                </p>
                              )}

                              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleStartRelocate(el);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[11px] font-semibold transition-colors"
                                >
                                  <Move className="h-3 w-3" />
                                  Editar ubicación
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteTarget(el);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-200 text-[11px] font-semibold transition-colors"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Eliminar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
          </div>
        )}

        {/* TAB 3: ELEMENTOS */}
        {activeTab === "elementos" && (
          <div className="space-y-4">
            <EstadoProgressBar elementos={elementos} />
            <MatrizElevacion
              elementos={elementos}
              onSelectElemento={(el) => setSelectedElementoId(el.id)}
            />
            <TablaRetrasos
              elementos={elementos}
              proyectos={[proyectoActivo]}
              initialFilter="todos"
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
          onClick={() => setNuevoDeptoModalOpen(false)}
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
                onClick={() => setNuevoDeptoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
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

            <div className="flex flex-wrap gap-1.5">
              {DEPARTAMENTOS_SUGERIDOS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setNuevoDeptoInput(sug)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {sug}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNuevoDeptoModalOpen(false)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
              >
                Agregar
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
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Nuevo elemento en {activePlano?.piso ?? "plano"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Posición: X {pendingCoords.posX}% · Y {pendingCoords.posY}%
                </p>
              </div>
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
                  Departamento / ambiente
                </label>
                <input
                  type="text"
                  list="nuevo-elemento-departamentos"
                  value={newDepartamento}
                  onChange={(e) => setNewDepartamento(e.target.value)}
                  placeholder="Ej. Dpto. 201, Áreas Comunes, Fachada"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
                <datalist id="nuevo-elemento-departamentos">
                  {departamentosSugeridosParaInput.map((dep) => (
                    <option key={dep} value={dep} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Zona / Frente
                </label>
                <input
                  type="text"
                  value={newZona}
                  onChange={(e) => setNewZona(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dimensiones
                </label>
                <input
                  type="text"
                  value={newDimensiones}
                  onChange={(e) => setNewDimensiones(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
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

      {/* Drawer táctil de detalle y actualización en 1 toque */}
      <ElementoDrawer
        elemento={selectedElemento}
        historial={historial}
        departamentosDisponibles={departamentosSugeridosParaInput}
        isDemoMode={isDemoMode}
        onClose={() => setSelectedElementoId(null)}
        onStartRelocate={handleStartRelocate}
        onRequestDelete={(el) => {
          setSelectedElementoId(null);
          setConfirmDeleteTarget(el);
        }}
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
    </AppShell>
  );
}
