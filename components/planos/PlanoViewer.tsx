"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Crosshair,
  ExternalLink,
  FileText,
  History,
  ImageUp,
  Layers,
  Maximize2,
  Move,
  Plus,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ESTADO_META,
  getEstadoMeta,
  type Elemento,
  type EstadoElemento,
  type Plano,
  type PlanoVersion,
} from "@/lib/types/levo";

interface PlanoViewerProps {
  plano: Plano | null;
  headerTitle?: string;
  versiones?: PlanoVersion[];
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
  mobileFullscreen?: boolean;
  onBackMobile?: () => void;
}

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.0;

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Number(value.toFixed(2))));
}

export function PlanoViewer({
  plano,
  headerTitle,
  versiones = [],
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
  mobileFullscreen = false,
  onBackMobile,
}: PlanoViewerProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<"todos" | EstadoElemento>(
    "todos"
  );
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.innerHeight > window.innerWidth
      : true
  );
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(() =>
    plano?.ancho_px && plano?.alto_px
      ? { width: plano.ancho_px, height: plano.alto_px }
      : null
  );
  const [viewportSize, setViewportSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });
  const [dragState, setDragState] = useState<{
    id: string;
    posX: number;
    posY: number;
    moved: boolean;
  } | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileFullscreen) return;

    const updateOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);

    const el = viewportRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      const updateSize = () => {
        setViewportSize({
          width: el.clientWidth,
          height: el.clientHeight,
        });
      };
      updateSize();
      observer = new ResizeObserver(updateSize);
      observer.observe(el);
    }

    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      observer?.disconnect();
    };
  }, [mobileFullscreen]);

  // Permitir cancelar el modo reubicación o colocación con la tecla Escape
  useEffect(() => {
    if (!relocatingElemento && !placementMode) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (relocatingElemento) {
          onCancelRelocate?.();
        } else if (placementMode) {
          onTogglePlacementMode?.();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [relocatingElemento, placementMode, onCancelRelocate, onTogglePlacementMode]);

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

  const isPdf = plano?.archivo_tipo === "pdf";
  const shouldRotate =
    mobileFullscreen &&
    !isPdf &&
    isPortrait &&
    Boolean(naturalSize && naturalSize.width > naturalSize.height);

  const visibleElementos =
    mobileFullscreen && statusFilter !== "todos"
      ? elementos.filter((el) => el.estado === statusFilter)
      : elementos;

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
    if (shouldRotate) {
      return {
        posX: clampPct(rawY),
        posY: clampPct(100 - rawX),
      };
    }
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
        <Layers className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          No hay planos cargados para esta obra
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Agrega un nuevo nivel/piso con el botón &ldquo;+ Nuevo nivel&rdquo; o sube un
          archivo desde el cuadro de vanos.
        </p>
      </div>
    );
  }

  const interactiveMode = placementMode || Boolean(relocatingElemento);

  let rotatedBox: {
    visW: number;
    visH: number;
  } | null = null;
  if (
    shouldRotate &&
    naturalSize &&
    viewportSize.width > 0 &&
    viewportSize.height > 0
  ) {
    const availW = Math.max(120, viewportSize.width - 16);
    const availH = Math.max(120, viewportSize.height - 16);
    const baseScale = Math.min(
      availW / naturalSize.height,
      availH / naturalSize.width
    );
    rotatedBox = {
      visW: Math.round(naturalSize.height * baseScale * zoom),
      visH: Math.round(naturalSize.width * baseScale * zoom),
    };
  }

  return (
    <div
      className={
        mobileFullscreen
          ? "h-full flex flex-col bg-white dark:bg-slate-950 overflow-hidden"
          : "bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col"
      }
    >
      {/* Barra de herramientas superior */}
      <div
        className={
          mobileFullscreen
            ? "px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 flex flex-col gap-2 shrink-0"
            : "px-3 sm:px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 flex flex-col gap-2.5"
        }
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {mobileFullscreen && onBackMobile && (
              <button
                type="button"
                onClick={onBackMobile}
                aria-label="Volver a departamentos"
                className="p-1.5 -ml-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white min-w-0 truncate">
              {headerTitle || plano.nombre}
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
            {visibleElementos.length}{" "}
            {visibleElementos.length === 1 ? "marcador" : "marcadores"} · Zoom{" "}
            {Math.round(zoom * 100)}%
          </p>
        </div>

        <div
          className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap ${
            mobileFullscreen ? "justify-between" : ""
          }`}
        >
          {mobileFullscreen && (
            <select
              aria-label="Filtrar marcadores por estado"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "todos" | EstadoElemento)
              }
              className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 focus:outline-none"
            >
              <option value="todos">Todos</option>
              <option value="instalado">Instalado</option>
              <option value="observado">Observado</option>
              <option value="en_proceso">En proceso</option>
              <option value="en_sitio">En sitio</option>
              <option value="pendiente">Pendiente</option>
            </select>
          )}

          <div
            className={
              mobileFullscreen
                ? "flex items-center justify-end gap-1 whitespace-nowrap shrink-0 ml-auto"
                : "flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
            }
          >
          {/* Controles de zoom 25% a 200% */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 shrink-0">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= MIN_ZOOM}
              title="Alejar (mín. 25%)"
              aria-label="Alejar zoom"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>

            <select
              aria-label="Porcentaje de zoom"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-7 px-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none tabular-nums cursor-pointer"
            >
              {ZOOM_STEPS.map((step) => (
                <option
                  key={step}
                  value={step}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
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
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetZoom}
              disabled={zoom === 1}
              title="Restablecer al 100%"
              className="hidden sm:inline-flex px-1.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg items-center gap-1 disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" />
              100%
            </button>
          </div>

          <button
            type="button"
            onClick={() => setVersionsOpen(true)}
            title="Consultar historial de versiones anteriores del plano"
            aria-label="Historial de versiones"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors shrink-0"
          >
            <History className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span className="hidden sm:inline">Versiones</span>
            <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-[10px] font-bold tabular-nums">
              v{versiones.length + 1}
            </span>
          </button>

            {onOpenReplaceFile && (
            <button
              type="button"
              onClick={onOpenReplaceFile}
              title="Cambiar o subir archivo de fondo del plano"
              aria-label="Cambiar plano"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors shrink-0"
            >
              <ImageUp className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span className={mobileFullscreen ? "inline" : "hidden sm:inline"}>
                {mobileFullscreen ? "Plano" : "Cambiar plano"}
              </span>
            </button>
          )}

          {onTogglePlacementMode && (
            <button
              type="button"
              onClick={onTogglePlacementMode}
              disabled={Boolean(relocatingElemento)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 shrink-0 ${
                placementMode
                  ? "bg-sky-600 text-white shadow-xs"
                  : "bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500"
              }`}
            >
              {placementMode ? (
                <>
                  <Crosshair className="h-3.5 w-3.5 animate-pulse" />
                  <span>Toca el plano…</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Ubicar elemento</span>
                  <span className="sm:hidden">Pin</span>
                </>
              )}
            </button>
          )}
          </div>
        </div>
      </div>

      {placementMode && (
        <div className="px-4 py-2 bg-sky-50 dark:bg-sky-950/70 border-b border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs flex items-center justify-between gap-2">
          <span>
            Haz clic o toca cualquier punto del plano para ubicar el nuevo
            elemento · Esc para cancelar.
          </span>
          {onTogglePlacementMode && (
            <button
              type="button"
              onClick={onTogglePlacementMode}
              className="font-semibold text-sky-700 dark:text-sky-300 underline shrink-0"
            >
              Cancelar
            </button>
          )}
        </div>
      )}

      {/* Área desplazable del plano */}
      <div
        ref={viewportRef}
        className={`relative bg-slate-100 dark:bg-slate-950 overflow-auto touch-pan-x touch-pan-y p-2 sm:p-3 ${
          mobileFullscreen ? "flex-1 min-h-0" : "max-h-[68vh] sm:max-h-[72vh]"
        }`}
      >
        {/* Indicador flotante sobre el visor en modo reubicación */}
        {relocatingElemento && (
          <div className="sticky top-2 z-30 mx-auto mb-2 w-fit max-w-full px-3.5 py-2 rounded-full bg-amber-500 text-slate-950 shadow-lg border border-amber-300 text-xs font-semibold flex items-center gap-2.5">
            <Move className="h-4 w-4 shrink-0 animate-pulse" />
            <span className="truncate">
              Haz clic en la nueva ubicación para{" "}
              <strong>{relocatingElemento.codigo}</strong> · Esc para cancelar
            </span>
            {onCancelRelocate && (
              <button
                type="button"
                onClick={onCancelRelocate}
                className="px-2 py-0.5 rounded-full bg-slate-950/15 hover:bg-slate-950/25 text-slate-950 font-bold shrink-0"
              >
                Cancelar
              </button>
            )}
          </div>
        )}

        <div
          style={
            rotatedBox
              ? { width: `${rotatedBox.visW}px`, height: `${rotatedBox.visH}px` }
              : undefined
          }
          className={rotatedBox ? "relative mx-auto" : "w-full"}
        >
          <div
            ref={surfaceRef}
            onClick={handleSurfaceClick}
            style={
              rotatedBox
                ? {
                    width: `${rotatedBox.visH}px`,
                    height: `${rotatedBox.visW}px`,
                    transform: "translate(-50%, -50%) rotate(90deg)",
                  }
                : { width: `${zoom * 100}%` }
            }
            className={`${
              rotatedBox ? "absolute top-1/2 left-1/2" : "relative mx-auto"
            } select-none bg-white shadow-xs ${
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
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    setNaturalSize((prev) =>
                      prev &&
                      prev.width === img.naturalWidth &&
                      prev.height === img.naturalHeight
                        ? prev
                        : { width: img.naturalWidth, height: img.naturalHeight }
                    );
                  }
                }}
                className={
                  rotatedBox
                    ? "w-full h-full block object-fill"
                    : "w-full h-auto block"
                }
              />
            )}

            {/* Capa de marcadores posicionados en porcentaje respecto al contenedor escalado */}
            <div className="absolute inset-0 pointer-events-none">
              {visibleElementos.map((el) => {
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

                const isCompactZoom =
                  zoom < 0.65 && !isSelected && !isRelocating;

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
                    title={`${el.codigo} · ${meta.label}`}
                    aria-label={`${el.codigo} - ${meta.label}`}
                    className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
                      shouldRotate ? "-rotate-90" : ""
                    } group flex items-center gap-1 rounded-full border-[1.5px] text-[9px] sm:text-[10px] font-semibold shadow-sm transition-transform ${
                      isCompactZoom
                        ? "h-3.5 w-3.5 p-0 justify-center hover:w-auto hover:h-auto hover:px-1.5 hover:py-0.5 hover:z-30"
                        : "px-1.5 py-0.5"
                    } ${
                      meta.markerClass
                    } ${
                      isRelocating
                        ? "scale-120 ring-4 ring-amber-400 cursor-grab active:cursor-grabbing z-30 touch-none"
                        : isSelected
                        ? "scale-110 ring-3 ring-slate-900/25 dark:ring-white/40 z-20"
                        : "hover:scale-105 active:scale-95 z-10"
                    }`}
                  >
                    {isRelocating && <Move className="h-2.5 w-2.5 shrink-0" />}
                    <span
                      className={`leading-none ${
                        isCompactZoom ? "hidden group-hover:inline" : ""
                      }`}
                    >
                      {el.codigo}
                    </span>
                    {!isCompactZoom &&
                      (el.estado === "observado" || el.dias_retraso > 0) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                      )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Pie informativo */}
      {!mobileFullscreen && (
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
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
          <span className="inline-flex items-center gap-1 text-slate-400 dark:text-slate-500">
            <Maximize2 className="h-3 w-3" />
            Zoom 25%–200% · Toca un pin para editar
          </span>
        </div>
      )}

      {/* Modal de Historial de Versiones */}
      {versionsOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setVersionsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Historial de versiones · {plano.piso}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Los marcadores y coordenadas se conservan intactos entre versiones
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVersionsOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {/* Versión vigente */}
              <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold text-[10px]">
                      v{versiones.length + 1} · VIGENTE
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {plano.nombre}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Actualizado:{" "}
                    {new Date(plano.updated_at).toLocaleDateString("es-PE", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>

                <a
                  href={plano.archivo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  Abrir
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Versiones anteriores */}
              {versiones.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No hay versiones anteriores archivadas para este plano todavía.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {[...versiones]
                    .sort((a, b) => b.version - a.version)
                    .map((v) => (
                      <div
                        key={v.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-[10px]">
                              v{v.version}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {v.nombre_archivo || "Plano anterior"}
                            </span>
                          </div>
                          {v.motivo_cambio && (
                            <p className="text-slate-600 dark:text-slate-300">
                              Motivo: {v.motivo_cambio}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Archivado:{" "}
                            {new Date(v.created_at).toLocaleDateString(
                              "es-PE",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </p>
                        </div>

                        <a
                          href={v.archivo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          Abrir
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
