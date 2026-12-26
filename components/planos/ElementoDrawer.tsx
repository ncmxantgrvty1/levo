"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  History,
  Loader2,
  MapPin,
  Move,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  ESTADOS_ORDEN,
  MOTIVOS_RETRASO_COMUNES,
  getEstadoMeta,
  getTipoMeta,
  type Elemento,
  type EstadoElemento,
  type HistorialElemento,
} from "@/lib/types/levo";
import { fileToDemoUrl } from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";

interface ElementoDrawerProps {
  elemento: Elemento | null;
  historial: HistorialElemento[];
  isDemoMode: boolean;
  onClose: () => void;
  onStartRelocate?: (elemento: Elemento) => void;
  onRequestDelete?: (elemento: Elemento) => void;
  onUpdateElemento: (
    elementoId: string,
    patch: Partial<Elemento>,
    registro?: {
      comentario?: string;
      motivo_retraso?: string | null;
      evidencia_url?: string | null;
    }
  ) => Promise<void>;
}

export function ElementoDrawer({
  elemento,
  historial,
  isDemoMode,
  onClose,
  onStartRelocate,
  onRequestDelete,
  onUpdateElemento,
}: ElementoDrawerProps) {
  if (!elemento) return null;

  return (
    <ElementoDrawerContent
      key={elemento.id}
      elemento={elemento}
      historial={historial}
      isDemoMode={isDemoMode}
      onClose={onClose}
      onStartRelocate={onStartRelocate}
      onRequestDelete={onRequestDelete}
      onUpdateElemento={onUpdateElemento}
    />
  );
}

interface ElementoDrawerContentProps {
  elemento: Elemento;
  historial: HistorialElemento[];
  isDemoMode: boolean;
  onClose: () => void;
  onStartRelocate?: (elemento: Elemento) => void;
  onRequestDelete?: (elemento: Elemento) => void;
  onUpdateElemento: ElementoDrawerProps["onUpdateElemento"];
}

function ElementoDrawerContent({
  elemento,
  historial,
  isDemoMode,
  onClose,
  onStartRelocate,
  onRequestDelete,
  onUpdateElemento,
}: ElementoDrawerContentProps) {
  const [motivoRetraso, setMotivoRetraso] = useState(
    elemento.motivo_retraso ?? ""
  );
  const [diasRetraso, setDiasRetraso] = useState<number>(
    elemento.dias_retraso ?? 0
  );
  const [observaciones, setObservaciones] = useState(
    elemento.observaciones ?? ""
  );
  const [evidenciaUrl, setEvidenciaUrl] = useState<string | null>(
    elemento.evidencia_url ?? null
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const tipoMeta = getTipoMeta(elemento?.tipo);
  const estadoActualMeta = getEstadoMeta(elemento?.estado);
  const historialElemento = historial.filter(
    (h) => h.elemento_id === elemento.id
  );

  async function handleOneTapEstado(nuevoEstado: EstadoElemento) {
    if (!elemento) return;
    setSaving(true);
    setFeedback(null);
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const patch: Partial<Elemento> = {
        estado: nuevoEstado,
        fecha_instalacion:
          nuevoEstado === "instalado"
            ? elemento.fecha_instalacion ?? todayIso
            : elemento.fecha_instalacion,
      };
      const nuevoEstadoLabel = getEstadoMeta(nuevoEstado).label;
      await onUpdateElemento(elemento.id, patch, {
        comentario: `Estado actualizado en obra a "${nuevoEstadoLabel}"`,
        motivo_retraso: nuevoEstado === "observado" ? motivoRetraso || null : null,
        evidencia_url: evidenciaUrl,
      });
      setFeedback(`Estado cambiado a ${nuevoEstadoLabel}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadEvidence(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file || !elemento) return;

    setUploading(true);
    setFeedback(null);

    try {
      if (isDemoMode) {
        const { archivoUrl } = await fileToDemoUrl(file);
        setEvidenciaUrl(archivoUrl);
        setFeedback("Foto adjuntada en el navegador (Modo Demo)");
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setFeedback(
          "Supabase no está configurado para subir evidencias en almacenamiento."
        );
        return;
      }

      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `${elemento.proyecto_id}/${elemento.id}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("evidencias-obra")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setFeedback(`Error al subir evidencia: ${uploadError.message}`);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("evidencias-obra")
        .getPublicUrl(filePath);

      setEvidenciaUrl(publicData.publicUrl);
      setFeedback("Evidencia subida correctamente a Supabase Storage");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!elemento) return;

    setSaving(true);
    setFeedback(null);
    try {
      await onUpdateElemento(
        elemento.id,
        {
          motivo_retraso: motivoRetraso.trim() || null,
          dias_retraso: Math.max(0, Number(diasRetraso) || 0),
          observaciones: observaciones.trim() || null,
          evidencia_url: evidenciaUrl,
        },
        {
          comentario:
            observaciones.trim() ||
            (motivoRetraso.trim()
              ? `Retraso reportado: ${motivoRetraso.trim()}`
              : "Evidencia / notas actualizadas"),
          motivo_retraso: motivoRetraso.trim() || null,
          evidencia_url: evidenciaUrl,
        }
      );
      setFeedback("Registro de evidencia y retraso guardado");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-slate-950/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:w-[440px] max-h-[88vh] md:max-h-full bg-white rounded-t-3xl md:rounded-none md:rounded-l-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Handle móvil */}
        <div className="md:hidden flex justify-center pt-2.5 pb-1">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-slate-900">
                {elemento.codigo}
              </span>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                {tipoMeta.label}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${estadoActualMeta.badgeClass}`}
              >
                {estadoActualMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {elemento.piso} · {elemento.zona}
              </span>
              <span>•</span>
              <span>{elemento.dimensiones}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="touch-target flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Meta técnica */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <span className="text-slate-400 block">Responsable</span>
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1 mt-0.5">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {elemento.responsable || "Sin asignar"}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <span className="text-slate-400 block">Coordenada plano</span>
              <span className="font-mono font-semibold text-slate-800 block mt-0.5">
                X: {elemento.pos_x}% · Y: {elemento.pos_y}%
              </span>
            </div>
              {elemento.especificacion && (
                <div className="col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-slate-400 block">Especificación</span>
                  <span className="font-medium text-slate-800 block mt-0.5">
                    {elemento.especificacion}
                  </span>
                </div>
              )}
          </div>

          {/* Acciones de ubicación y eliminación */}
          {(onStartRelocate || onRequestDelete) && (
            <div className="grid grid-cols-2 gap-2">
              {onStartRelocate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartRelocate(elemento);
                  }}
                  className="h-10 px-3 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Move className="h-3.5 w-3.5" />
                  Editar ubicación
                </button>
              )}
              {onRequestDelete && (
                <button
                  type="button"
                  onClick={() => onRequestDelete(elemento)}
                  className="h-10 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              )}
            </div>
          )}

          {/* Cambio de estado con un toque */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Actualizar estado (1 toque)
              </h4>
              {saving && (
                <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ESTADOS_ORDEN.map((estado) => {
                const meta = getEstadoMeta(estado);
                const isActive = elemento.estado === estado;

                return (
                  <button
                    key={estado}
                    type="button"
                    disabled={saving}
                    onClick={() => handleOneTapEstado(estado)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all active:scale-[0.98] flex items-center justify-between gap-2 ${
                      isActive
                        ? `${meta.badgeClass} ring-2 ${meta.ringClass} font-bold`
                        : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass}`}
                      />
                      {meta.label}
                    </span>
                    {isActive && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              {feedback}
            </div>
          )}

          {/* Evidencia y retraso */}
          <form onSubmit={handleSaveDetails} className="space-y-3 pt-1 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pt-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Evidencia y reporte de retraso
            </h4>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motivo de retraso / observación
              </label>
              <select
                value={
                  MOTIVOS_RETRASO_COMUNES.includes(motivoRetraso)
                    ? motivoRetraso
                    : motivoRetraso
                    ? "__custom__"
                    : ""
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== "__custom__") {
                    setMotivoRetraso(val);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 mb-2"
              >
                <option value="">Sin retraso / seleccionar motivo...</option>
                {MOTIVOS_RETRASO_COMUNES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                {motivoRetraso &&
                  !MOTIVOS_RETRASO_COMUNES.includes(motivoRetraso) && (
                    <option value="__custom__">Motivo personalizado</option>
                  )}
              </select>

              <input
                type="text"
                value={motivoRetraso}
                onChange={(e) => setMotivoRetraso(e.target.value)}
                placeholder="Detalle del motivo o incidencia..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Días de retraso
                </label>
                <div className="relative">
                  <Clock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={diasRetraso}
                    onChange={(e) => setDiasRetraso(Number(e.target.value))}
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Foto evidencia
                </label>
                <label className="h-10 px-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4 text-sky-600" />
                  )}
                  <span>{uploading ? "Subiendo..." : "Tomar / Subir"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleUploadEvidence}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {evidenciaUrl && (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={evidenciaUrl}
                  alt={`Evidencia ${elemento.codigo}`}
                  className="w-full h-36 object-cover"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notas de campo
              </label>
              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Notas de sellado, herrajes, recepción o liberación..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar evidencia y notas"}
            </button>
          </form>

          {/* Historial */}
          <div className="pt-2 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
              <History className="h-3.5 w-3.5" />
              Historial reciente
            </h4>

            {historialElemento.length === 0 ? (
              <p className="text-xs text-slate-400">
                Sin movimientos registrados para este elemento.
              </p>
            ) : (
              <div className="space-y-2.5">
                {historialElemento.map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {getEstadoMeta(h?.estado_nuevo).label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(h.created_at).toLocaleDateString("es-PE", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {h.comentario && (
                      <p className="text-slate-600 mt-1">{h.comentario}</p>
                    )}
                    {h.motivo_retraso && (
                      <p className="text-rose-700 font-medium mt-0.5">
                        Motivo: {h.motivo_retraso}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
