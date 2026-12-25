"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Layers,
  Plus,
  Search,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ElementoDrawer } from "@/components/planos/ElementoDrawer";
import { GeminiPlanoImporter } from "@/components/planos/GeminiPlanoImporter";
import { PlanoViewer } from "@/components/planos/PlanoViewer";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  ESTADOS_ORDEN,
  getEstadoMeta,
  getTipoMeta,
  type Elemento,
  type EstadoElemento,
  type GeminiElementoSugerido,
  type HistorialElemento,
  type Plano,
  type Proyecto,
  type TipoElemento,
} from "@/lib/types/levo";

interface ObraDetalleClientProps {
  proyecto: Proyecto;
  planos: Plano[];
  initialElementos: Elemento[];
  initialHistorial: HistorialElemento[];
  initialSelectedElementoId?: string | null;
  isDemoMode: boolean;
  userEmail: string | null;
}

export function ObraDetalleClient({
  proyecto,
  planos,
  initialElementos,
  initialHistorial,
  initialSelectedElementoId = null,
  isDemoMode,
  userEmail,
}: ObraDetalleClientProps) {
  const router = useRouter();
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementos, setElementos] = useState<Elemento[]>(initialElementos);
  const [historial, setHistorial] =
    useState<HistorialElemento[]>(initialHistorial);
  const [activePlanoId, setActivePlanoId] = useState<string>(() => {
    if (initialSelectedElementoId) {
      const target = initialElementos.find(
        (e) => e.id === initialSelectedElementoId
      );
      if (target?.plano_id) {
        return target.plano_id;
      }
    }
    return planos[0]?.id ?? "";
  });
  const [selectedElementoId, setSelectedElementoId] = useState<string | null>(
    initialSelectedElementoId
  );
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoElemento | "todos">(
    "todos"
  );
  const [search, setSearch] = useState("");
  const [placementMode, setPlacementMode] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{
    posX: number;
    posY: number;
  } | null>(null);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [realtimeActive, setRealtimeActive] = useState(false);

  // Estado formulario rápido de nuevo marcador
  const [newCodigo, setNewCodigo] = useState("");
  const [newTipo, setNewTipo] = useState<TipoElemento>("ventana");
  const [newZona, setNewZona] = useState("Norte");
  const [newDimensiones, setNewDimensiones] = useState("2400 x 1500 mm");
  const [newResponsable, setNewResponsable] = useState("Cuadrilla Alpha");

  const activePlano = useMemo(
    () =>
      planosList.find((p) => p.id === activePlanoId) ?? planosList[0] ?? null,
    [planosList, activePlanoId]
  );

  // Suscripción Realtime a cambios de elementos en Supabase
  useEffect(() => {
    if (isDemoMode) return;
    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`elementos-obra-${proyecto.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "elementos",
          filter: `proyecto_id=eq.${proyecto.id}`,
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
  }, [isDemoMode, proyecto.id]);

  const elementosDelPlano = useMemo(() => {
    const q = search.trim().toLowerCase();
    return elementos.filter((el) => {
      if (activePlano && el.plano_id && el.plano_id !== activePlano.id) {
        return false;
      }
      if (estadoFiltro !== "todos" && el.estado !== estadoFiltro) {
        return false;
      }
      if (q) {
        const hay = `${el.codigo} ${el.zona} ${el.piso} ${el.responsable ?? ""}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [elementos, activePlano, estadoFiltro, search]);

  const selectedElemento = useMemo(
    () => elementos.find((e) => e.id === selectedElementoId) ?? null,
    [elementos, selectedElementoId]
  );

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

    if (!isDemoMode) {
      const supabase = tryCreateBrowserClient();
      if (supabase) {
        await supabase.from("elementos").update(patch).eq("id", elementoId);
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
  }

  function handlePlaceAt(posX: number, posY: number) {
    setPendingCoords({ posX, posY });
    setPlacementMode(false);
    setNewCodigo(`V-${elementos.length + 101}`);
  }

  async function handleCreateElemento(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingCoords || !newCodigo.trim()) return;

    const nowIso = new Date().toISOString();
    const nuevoElemento: Elemento = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `el-${Date.now()}`,
      proyecto_id: proyecto.id,
      plano_id: activePlano?.id ?? null,
      codigo: newCodigo.trim().toUpperCase(),
      tipo: newTipo,
      piso: activePlano?.piso ?? "Piso 01",
      zona: newZona.trim() || "General",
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

    setElementos((prev) => [...prev, nuevoElemento]);
    setPendingCoords(null);
    setSelectedElementoId(nuevoElemento.id);

    if (!isDemoMode) {
      const supabase = tryCreateBrowserClient();
      if (supabase) {
        const { data } = await supabase
          .from("elementos")
          .insert({
            proyecto_id: nuevoElemento.proyecto_id,
            plano_id: nuevoElemento.plano_id,
            codigo: nuevoElemento.codigo,
            tipo: nuevoElemento.tipo,
            piso: nuevoElemento.piso,
            zona: nuevoElemento.zona,
            dimensiones: nuevoElemento.dimensiones,
            estado: nuevoElemento.estado,
            pos_x: nuevoElemento.pos_x,
            pos_y: nuevoElemento.pos_y,
            responsable: nuevoElemento.responsable,
          })
          .select()
          .single();

        if (data) {
          const saved = data as Elemento;
          setElementos((prev) =>
            prev.map((item) => (item.id === nuevoElemento.id ? saved : item))
          );
          setSelectedElementoId(saved.id);
        }
      }
    }
  }

  async function handleImportFromGemini(
    sugeridos: GeminiElementoSugerido[],
    overridePlanoId?: string
  ) {
    const targetPlanoId = overridePlanoId ?? activePlano?.id ?? null;
    const nowIso = new Date().toISOString();
    const nuevos: Elemento[] = sugeridos.map((s, idx) => ({
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `gem-${Date.now()}-${idx}`,
      proyecto_id: proyecto.id,
      plano_id: targetPlanoId,
      codigo: s.codigo,
      tipo: s.tipo,
      piso: s.piso,
      zona: s.zona,
      dimensiones: s.dimensiones,
      especificacion: s.especificacion ?? null,
      estado: "pendiente",
      pos_x: Math.min(88, 15 + ((idx * 17) % 72)),
      pos_y: Math.min(85, 20 + Math.floor(idx / 4) * 20),
      responsable: "Por asignar",
      fecha_programada: null,
      fecha_instalacion: null,
      motivo_retraso: null,
      dias_retraso: 0,
      evidencia_url: null,
      observaciones: "Importado con Gemini AI",
      created_at: nowIso,
      updated_at: nowIso,
    }));

    setElementos((prev) => [...prev, ...nuevos]);

    if (!isDemoMode) {
      const supabase = tryCreateBrowserClient();
      if (supabase) {
        const { data } = await supabase
          .from("elementos")
          .insert(
            nuevos.map((n) => ({
              proyecto_id: n.proyecto_id,
              plano_id: n.plano_id,
              codigo: n.codigo,
              tipo: n.tipo,
              piso: n.piso,
              zona: n.zona,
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

        if (data) {
          const inserted = data as Elemento[];
          const tempIds = new Set(nuevos.map((n) => n.id));
          setElementos((prev) => [
            ...prev.filter((item) => !tempIds.has(item.id)),
            ...inserted,
          ]);
        }
      }
    }
  }

  function handlePlanoUpdated(planoActualizado: Plano) {
    setPlanosList((prev) => {
      const exists = prev.some((p) => p.id === planoActualizado.id);
      if (exists) {
        return prev.map((p) =>
          p.id === planoActualizado.id ? planoActualizado : p
        );
      }
      return [...prev, planoActualizado];
    });
    setActivePlanoId(planoActualizado.id);
    router.refresh();
  }

  return (
    <AppShell
      activeProyectoId={proyecto.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      title={proyecto.nombre}
      subtitle={`${proyecto.codigo} · ${proyecto.ubicacion}`}
    >
      <div className="space-y-4">
        {/* Cabecera móvil / acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Gerencia
            </Link>
            {realtimeActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                <Wifi className="h-3 w-3" />
                Realtime
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setGeminiOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Extraer plano con Gemini
          </button>
        </div>

        {/* Selector de planos por piso + búsqueda */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {planosList.map((pl) => {
                const isSelected = activePlano?.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setActivePlanoId(pl.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                      isSelected
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {pl.piso}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:w-64">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código (ej. V-201)..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setEstadoFiltro("todos")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                estadoFiltro === "todos"
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              Todos
            </button>
            {ESTADOS_ORDEN.map((estado) => {
              const meta = getEstadoMeta(estado);
              const active = estadoFiltro === estado;
              return (
                <button
                  key={estado}
                  type="button"
                  onClick={() => setEstadoFiltro(active ? "todos" : estado)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                    active
                      ? `${meta.badgeClass} ring-2 ${meta.ringClass}`
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Visor de plano interactivo */}
        <PlanoViewer
          plano={activePlano}
          elementos={elementosDelPlano}
          selectedElementoId={selectedElementoId}
          placementMode={placementMode}
          onSelectElemento={(el) => setSelectedElementoId(el.id)}
          onPlaceAt={handlePlaceAt}
          onTogglePlacementMode={() => setPlacementMode((prev) => !prev)}
        />

        {/* Lista rápida táctil de elementos en este plano */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Elementos en {activePlano?.piso ?? "obra"} ({elementosDelPlano.length})
            </h3>
            <span className="text-xs text-slate-500">
              Toca una tarjeta para actualizar estado
            </span>
          </div>

          {elementosDelPlano.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No hay elementos visibles con los filtros actuales.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {elementosDelPlano.map((el) => {
                const meta = getEstadoMeta(el?.estado);
                const tipoMeta = getTipoMeta(el?.tipo);
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => setSelectedElementoId(el.id)}
                    className={`text-left p-3 rounded-xl border transition-all active:scale-[0.99] ${
                      selectedElementoId === el.id
                        ? "border-sky-500 bg-sky-50/40 ring-2 ring-sky-200"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">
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
                    <p className="text-xs text-slate-600 mt-1">
                      {tipoMeta.label} · {el.zona} · {el.dimensiones}
                    </p>
                    {el.motivo_retraso && (
                      <p className="text-[11px] text-rose-700 font-medium mt-1 truncate">
                        {el.motivo_retraso}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal rápido para nuevo marcador tras tocar el plano */}
      {pendingCoords && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
          onClick={() => setPendingCoords(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateElemento}
            className="w-full max-w-md bg-white rounded-2xl p-5 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-sky-600" />
                  Nuevo elemento en plano
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Posición: X {pendingCoords.posX}% · Y {pendingCoords.posY}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingCoords(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código
                </label>
                <input
                  type="text"
                  required
                  value={newCodigo}
                  onChange={(e) => setNewCodigo(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo
                </label>
                <select
                  value={newTipo}
                  onChange={(e) => setNewTipo(e.target.value as TipoElemento)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="ventana">Ventana</option>
                  <option value="mampara">Mampara</option>
                  <option value="puerta">Puerta</option>
                  <option value="muro_cortina">Muro cortina</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Zona / Frente
                </label>
                <input
                  type="text"
                  value={newZona}
                  onChange={(e) => setNewZona(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dimensiones
                </label>
                <input
                  type="text"
                  value={newDimensiones}
                  onChange={(e) => setNewDimensiones(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Responsable / Cuadrilla
              </label>
              <input
                type="text"
                value={newResponsable}
                onChange={(e) => setNewResponsable(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingCoords(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Guardar marcador
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Drawer táctil de detalle y actualización en 1 toque */}
      <ElementoDrawer
        elemento={selectedElemento}
        historial={historial}
        isDemoMode={isDemoMode}
        onClose={() => setSelectedElementoId(null)}
        onUpdateElemento={handleUpdateElemento}
      />

      {/* Modal de importación con Gemini */}
      <GeminiPlanoImporter
        isOpen={geminiOpen}
        proyectoId={proyecto.id}
        planoId={activePlano?.id ?? null}
        isDemoMode={isDemoMode}
        onClose={() => setGeminiOpen(false)}
        onImportElementos={handleImportFromGemini}
        onPlanoUpdated={handlePlanoUpdated}
      />
    </AppShell>
  );
}
