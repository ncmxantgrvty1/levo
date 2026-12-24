"use client";

import React, { useRef, useState } from "react";
import {
  Crosshair,
  ExternalLink,
  FileText,
  Layers,
  Maximize2,
  Plus,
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
  onSelectElemento: (elemento: Elemento) => void;
  onPlaceAt?: (posX: number, posY: number) => void;
  onTogglePlacementMode?: () => void;
}

export function PlanoViewer({
  plano,
  elementos,
  selectedElementoId,
  placementMode,
  onSelectElemento,
  onPlaceAt,
  onTogglePlacementMode,
}: PlanoViewerProps) {
  const [zoom, setZoom] = useState<number>(1);
  const surfaceRef = useRef<HTMLDivElement | null>(null);

  function handleZoomIn() {
    setZoom((prev) => Math.min(2.5, Number((prev + 0.25).toFixed(2))));
  }

  function handleZoomOut() {
    setZoom((prev) => Math.max(1, Number((prev - 0.25).toFixed(2))));
  }

  function handleResetZoom() {
    setZoom(1);
  }

  function handleSurfaceClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!placementMode || !onPlaceAt || !surfaceRef.current) return;

    const rect = surfaceRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const rawX = ((event.clientX - rect.left) / rect.width) * 100;
    const rawY = ((event.clientY - rect.top) / rect.height) * 100;

    const posX = Math.max(0, Math.min(100, Number(rawX.toFixed(2))));
    const posY = Math.max(0, Math.min(100, Number(rawY.toFixed(2))));

    onPlaceAt(posX, posY);
  }

  if (!plano) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <Layers className="h-10 w-10 text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          No hay planos cargados para este nivel
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Sube un plano en PDF o imagen al bucket{" "}
          <code className="font-mono">planos-pdf</code> o importa un cuadro de vanos con Gemini.
        </p>
      </div>
    );
  }

  const isPdf = plano.archivo_tipo === "pdf";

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
            {elementos.length === 1 ? "marcador" : "marcadores"} en este plano
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 1}
              title="Alejar"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Ajustar al 100%"
              className="px-2 py-1 text-xs font-semibold text-slate-700 tabular-nums hover:bg-slate-100 rounded-lg"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 2.5}
              title="Acercar"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {onTogglePlacementMode && (
            <button
              type="button"
              onClick={onTogglePlacementMode}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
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

      {/* Área desplazable del plano */}
      <div className="relative bg-slate-100 overflow-auto max-h-[68vh] sm:max-h-[72vh] touch-pan-x touch-pan-y">
        <div
          ref={surfaceRef}
          onClick={handleSurfaceClick}
          style={{ width: `${zoom * 100}%` }}
          className={`relative min-w-full select-none ${
            placementMode ? "cursor-crosshair" : "cursor-default"
          }`}
        >
          {isPdf ? (
            <div className="relative w-full aspect-[16/10] bg-white">
              <object
                data={`${plano.archivo_url}#toolbar=0&navpanes=0`}
                type="application/pdf"
                className={`w-full h-full ${
                  placementMode ? "pointer-events-none" : "pointer-events-auto"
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

          {/* Capa de marcadores posicionados en porcentaje */}
          <div className="absolute inset-0 pointer-events-none">
            {elementos.map((el) => {
              const meta = getEstadoMeta(el?.estado);
              const isSelected = el.id === selectedElementoId;

              return (
                <button
                  key={el.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectElemento(el);
                  }}
                  style={{
                    left: `${el.pos_x}%`,
                    top: `${el.pos_y}%`,
                  }}
                  aria-label={`${el.codigo} - ${meta.label}`}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 group flex items-center gap-1 px-2.5 py-1.5 rounded-full border-2 text-xs font-bold shadow-md transition-all active:scale-95 ${
                    meta.markerClass
                  } ${
                    isSelected
                      ? "scale-115 ring-4 ring-slate-900/25 z-20"
                      : "hover:scale-105 z-10"
                  }`}
                >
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
          Toca un pin para actualizar estado
        </span>
      </div>
    </div>
  );
}
