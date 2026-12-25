"use client";

import React, { useRef, useState } from "react";
import {
  Crosshair,
  ExternalLink,
  FileText,
  ImageUp,
  Layers,
  Maximize2,
  Move,
  Plus,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ESTADO_META,
  getEstadoMeta,
  type Elemento,
  type Plano,
} from "@/lib/types/levo";

interface PlanoViewerProps {
  plano: Plano | null;
  elementos: Elemento[];
  selectedElementoId: string | null;
  placementMode: boolean;
  relocatingElemento: Elemento | null;
  onSelectElemento: (elemento: Elemento) => void;
  onPlaceAt?: (posX: number, posY: number) => void;
  onRelocateElemento?: (elementoId: string, posX: number, posY: number) => void;
  onCancelRelocate?: () => void;
  onTogglePlacementMode?: () => void;
  onOpenReplaceFile?: () => void;
}

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.0;

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Number(value.toFixed(2))));
}

export function PlanoViewer({
  plano,
  elementos,
  selectedElementoId,
  placementMode,
  relocatingElemento,
  onSelectElemento,
  onPlaceAt,
  onRelocateElemento,
  onCancelRelocate,
  onTogglePlacementMode,
  onOpenReplaceFile,
}: PlanoViewerProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [dragState, setDragState] = useState<{
    id: string;
    posX: number;
    posY: number;
    moved: boolean;
  } | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);

  function handleZoomIn() {
    setZoom((prev) => {
      const nextStep = ZOOM_STEPS.find((z) => z > prev + 0.001);
      return nextStep ?? MAX_ZOOM;
    });
  }

  function handleZoomOut() {
    setZoom((prev) => {
      const prevStep = [...ZOOM_STEPS].reverse().find((z) => z < prev - 0.001);
      return prevStep ?? MIN_ZOOM;
    });
  }

  function handleResetZoom() {
    setZoom(1);
  }

  /** Calcula coordenadas normalizadas [0..100]% respecto al contenedor escalado actual. */
  function computeCoordsFromClient(
    clientX: number,
    clientY: number
  ): { posX: number; posY: number } | null {
    if (!surfaceRef.current) return null;
    const rect = surfaceRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    return {
      posX: clampPct(rawX),
      posY: clampPct(rawY),
    };
  }

  function handleSurfaceClick(event: React.MouseEvent<HTMLDivElement>) {
    const coords = computeCoordsFromClient(event.clientX, event.clientY);
    if (!coords) return;

    if (relocatingElemento && onRelocateElemento) {
      onRelocateElemento(relocatingElemento.id, coords.posX, coords.posY);
      return;
    }

    if (placementMode && onPlaceAt) {
      onPlaceAt(coords.posX, coords.posY);
    }
  }

  function handlePinPointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    el: Elemento
  ) {
    if (!relocatingElemento || relocatingElemento.id !== el.id) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      id: el.id,
      posX: clampPct(el.pos_x),
      posY: clampPct(el.pos_y),
      moved: false,
    });
  }

  function handlePinPointerMove(
    e: React.PointerEvent<HTMLButtonElement>,
    el: Elemento
  ) {
    if (!dragState || dragState.id !== el.id) return;
    const coords = computeCoordsFromClient(e.clientX, e.clientY);
    if (!coords) return;
    setDragState({
      id: el.id,
      posX: coords.posX,
      posY: coords.posY,
      moved: true,
    });
  }

  function handlePinPointerUp(
    e: React.PointerEvent<HTMLButtonElement>,
    el: Elemento
  ) {
    if (!dragState || dragState.id !== el.id) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalCoords =
      computeCoordsFromClient(e.clientX, e.clientY) ?? {
        posX: dragState.posX,
        posY: dragState.posY,
      };
    const wasMoved = dragState.moved;
    setDragState(null);

    if (wasMoved && onRelocateElemento) {
      onRelocateElemento(el.id, finalCoords.posX, finalCoords.posY);
    }
  }

  if (!plano) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <Layers className="h-10 w-10 text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          No hay planos cargados para esta obra
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Agrega un nuevo nivel/piso con el botón &ldquo;+ Nuevo nivel&rdquo; o sube un
          archivo desde el importador de Gemini.
        </p>
      </div>
    );
  }

  const isPdf = plano.archivo_tipo === "pdf";
  const interactiveMode = placementMode || Boolean(relocatingElemento);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
      {/* Barra de herramientas superior */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700">
              {plano.piso}
            </span>
            <h3 className="text-sm font-semibold text-slate-900 truncate">
              {plano.nombre}
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {elementos.length}{" "}
            {elementos.length === 1 ? "marcador" : "marcadores"} en este nivel ·
            Zoom {Math.round(zoom * 100)}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Controles de zoom 25% a 200% */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= MIN_ZOOM}
              title="Alejar (mín. 25%)"
              aria-label="Alejar zoom"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" />
            </button>

            <select
              aria-label="Porcentaje de zoom"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-8 px-1.5 text-xs font-semibold text-slate-800 bg-transparent focus:outline-none tabular-nums cursor-pointer"
            >
              {ZOOM_STEPS.map((step) => (
                <option key={step} value={step}>
                  {Math.round(step * 100)}%
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= MAX_ZOOM}
              title="Acercar (máx. 200%)"
              aria-label="Acercar zoom"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleResetZoom}
              disabled={zoom === 1}
              title="Restablecer al 100%"
              className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1 disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" />
              100%
            </button>
          </div>

          {onOpenReplaceFile && (
            <button
              type="button"
              onClick={onOpenReplaceFile}
              title="Cambiar o subir archivo de fondo del plano"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              <ImageUp className="h-4 w-4 text-sky-600" />
              <span className="hidden sm:inline">Cambiar plano</span>
            </button>
          )}

          {onTogglePlacementMode && (
            <button
              type="button"
              onClick={onTogglePlacementMode}
              disabled={Boolean(relocatingElemento)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${
                placementMode
                  ? "bg-sky-600 text-white shadow-xs"
                  : "bg-slate-900 text-white hover:bg-slate-800"
              }`}
            >
              {placementMode ? (
                <>
                  <Crosshair className="h-4 w-4 animate-pulse" />
                  Toca el plano…
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Ubicar elemento</span>
                  <span className="sm:hidden">Ubicar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {placementMode && (
        <div className="px-4 py-2 bg-sky-50 border-b border-sky-200 text-sky-900 text-xs flex items-center justify-between gap-2">
          <span>
            Toca o haz clic sobre cualquier punto del plano para posicionar el nuevo
            elemento en coordenadas <code className="font-mono">%</code>.
          </span>
          {onTogglePlacementMode && (
            <button
              type="button"
              onClick={onTogglePlacementMode}
              className="font-semibold text-sky-700 underline shrink-0"
            >
              Cancelar
            </button>
          )}
        </div>
      )}

      {relocatingElemento && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Move className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              <strong>Modo reubicación ({relocatingElemento.codigo}):</strong>{" "}
              arrastra el pin o haz clic en el plano para asignar su nueva ubicación.
            </span>
          </span>
          {onCancelRelocate && (
            <button
              type="button"
              onClick={onCancelRelocate}
              className="font-semibold text-amber-800 underline shrink-0"
            >
              Cancelar
            </button>
          )}
        </div>
      )}

      {/* Área desplazable del plano */}
      <div className="relative bg-slate-100 overflow-auto max-h-[68vh] sm:max-h-[72vh] touch-pan-x touch-pan-y p-2 sm:p-3">
        <div
          ref={surfaceRef}
          onClick={handleSurfaceClick}
          style={{ width: `${zoom * 100}%` }}
          className={`relative mx-auto select-none bg-white shadow-xs ${
            interactiveMode ? "cursor-crosshair" : "cursor-default"
          }`}
        >
          {isPdf ? (
            <div className="relative w-full aspect-[16/10] bg-white">
              <object
                data={`${plano.archivo_url}#toolbar=0&navpanes=0`}
                type="application/pdf"
                className={`w-full h-full ${
                  interactiveMode ? "pointer-events-none" : "pointer-events-auto"
                }`}
              >
                <div className="flex flex-col items-center justify-center h-full p-6 text-center bg-slate-50">
                  <FileText className="h-10 w-10 text-slate-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    Vista previa PDF no disponible en este navegador móvil
                  </p>
                  <a
                    href={plano.archivo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Abrir PDF externo
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </object>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={plano.archivo_url}
              alt={plano.nombre}
              draggable={false}
              className="w-full h-auto block"
            />
          )}

          {/* Capa de marcadores posicionados en porcentaje respecto al contenedor escalado */}
          <div className="absolute inset-0 pointer-events-none">
            {elementos.map((el) => {
              const meta = getEstadoMeta(el?.estado);
              const isSelected = el.id === selectedElementoId;
              const isRelocating = relocatingElemento?.id === el.id;
              const isDragging = dragState?.id === el.id;

              const leftPct = isDragging
                ? dragState.posX
                : clampPct(el.pos_x ?? 50);
              const topPct = isDragging
                ? dragState.posY
                : clampPct(el.pos_y ?? 50);

              return (
                <button
                  key={el.id}
                  type="button"
                  onPointerDown={(e) => handlePinPointerDown(e, el)}
                  onPointerMove={(e) => handlePinPointerMove(e, el)}
                  onPointerUp={(e) => handlePinPointerUp(e, el)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isRelocating) return;
                    onSelectElemento(el);
                  }}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                  }}
                  aria-label={`${el.codigo} - ${meta.label}`}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 group flex items-center gap-1 px-2.5 py-1.5 rounded-full border-2 text-xs font-bold shadow-md transition-transform ${
                    meta.markerClass
                  } ${
                    isRelocating
                      ? "scale-120 ring-4 ring-amber-400 cursor-grab active:cursor-grabbing z-30 touch-none"
                      : isSelected
                      ? "scale-115 ring-4 ring-slate-900/25 z-20"
                      : "hover:scale-105 active:scale-95 z-10"
                  }`}
                >
                  {isRelocating && <Move className="h-3 w-3 shrink-0" />}
                  <span className="leading-none">{el.codigo}</span>
                  {(el.estado === "observado" || el.dias_retraso > 0) && (
                    <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pie informativo */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
          {(Object.keys(ESTADO_META) as Array<keyof typeof ESTADO_META>).map(
            (estado) => {
              const meta = getEstadoMeta(estado);
              return (
                <span
                  key={estado}
                  className="inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </span>
              );
            }
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-slate-400">
          <Maximize2 className="h-3 w-3" />
          Zoom 25%–200% · Toca un pin para editar
        </span>
      </div>
    </div>
  );
}
