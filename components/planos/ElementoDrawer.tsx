"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Clock,
  History,
  Loader2,
  Pencil,
  User,
  Wrench,
  X,
} from "lucide-react";
import { fileToDemoUrl } from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  ESTADOS_ORDEN,
  MOTIVOS_RETRASO_COMUNES,
  TIPO_META,
  getEstadoMeta,
  getTipoMeta,
  type Elemento,
  type EstadoElemento,
  type HistorialElemento,
  type TipoElemento,
} from "@/lib/types/levo";

export type ElementoActionMode = "edit" | "nota" | "historial";

interface ElementoDrawerProps {
  elemento: Elemento | null;
  historial: HistorialElemento[];
  isDemoMode: boolean;
  mode?: ElementoActionMode;
  onClose: () => void;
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
  mode = "edit",
  onClose,
  onUpdateElemento,
}: ElementoDrawerProps) {
  if (!elemento) return null;

  return (
    <ElementoDrawerContent
      key={`${elemento.id}-${mode}`}
      elemento={elemento}
      historial={historial}
      isDemoMode={isDemoMode}
      mode={mode}
      onClose={onClose}
      onUpdateElemento={onUpdateElemento}
    />
  );
}

interface ElementoDrawerContentProps {
  elemento: Elemento;
  historial: HistorialElemento[];
  isDemoMode: boolean;
  mode: ElementoActionMode;
  onClose: () => void;
  onUpdateElemento: ElementoDrawerProps["onUpdateElemento"];
}

function ElementoDrawerContent({
  elemento,
  historial,
  isDemoMode,
  mode,
  onClose,
  onUpdateElemento,
}: ElementoDrawerContentProps) {
  const [codigo, setCodigo] = useState(elemento.codigo);
  const [tipo, setTipo] = useState<TipoElemento>(elemento.tipo);
  const [estado, setEstado] = useState<EstadoElemento>(elemento.estado);
  const [dimensiones, setDimensiones] = useState(elemento.dimensiones ?? "");
  const [responsable, setResponsable] = useState(elemento.responsable ?? "");
  const [especificacion, setEspecificacion] = useState(
    elemento.especificacion ?? ""
  );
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

  const tipoMeta = getTipoMeta(elemento.tipo);
  const estadoActualMeta = getEstadoMeta(elemento.estado);
  const historialElemento = historial
    .filter((h) => h.elemento_id === elemento.id)
    .slice(0, 5);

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

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const cleanCodigo = codigo.trim().toUpperCase() || elemento.codigo;
    const todayIso = new Date().toISOString().slice(0, 10);

    setSaving(true);
    setFeedback(null);
    try {
      await onUpdateElemento(
        elemento.id,
        {
          codigo: cleanCodigo,
          tipo,
          estado,
          dimensiones: dimensiones.trim() || elemento.dimensiones,
          fecha_instalacion:
            estado === "instalado"
              ? elemento.fecha_instalacion ?? todayIso
              : elemento.fecha_instalacion,
          responsable: responsable.trim() || null,
          especificacion: especificacion.trim() || null,
        },
        {
          comentario: "Datos del elemento actualizados",
        }
      );
      setFeedback("Cambios guardados correctamente");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveNota(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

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
              : "Nota de campo registrada"),
          motivo_retraso: motivoRetraso.trim() || null,
          evidencia_url: evidenciaUrl,
        }
      );
      setFeedback("Nota guardada correctamente");
    } finally {
      setSaving(false);
    }
  }

  const headerTitle =
    mode === "edit"
      ? `Editar ${elemento.codigo}`
      : mode === "nota"
      ? `Nueva nota · ${elemento.codigo}`
      : `Historial · ${elemento.codigo}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        {/* Handle móvil */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {mode === "edit" && (
                <Pencil className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              )}
              {mode === "nota" && (
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
              )}
              {mode === "historial" && (
                <History className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              )}
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {headerTitle}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {tipoMeta.label}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${estadoActualMeta.badgeClass}`}
              >
                {estadoActualMeta.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="touch-target flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
              {feedback}
            </div>
          )}

          {mode === "edit" && (
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Código
                  </label>
                  <input
                    type="text"
                    required
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tipo
                  </label>
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value as TipoElemento)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  >
                    {(Object.keys(TIPO_META) as TipoElemento[]).map((t) => (
                      <option key={t} value={t}>
                        {TIPO_META[t].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Dimensiones
                  </label>
                  <input
                    type="text"
                    value={dimensiones}
                    onChange={(e) => setDimensiones(e.target.value)}
                    placeholder="Ej. 1800 x 1400 mm"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Estado
                  </label>
                  <select
                    value={estado}
                    onChange={(e) =>
                      setEstado(e.target.value as EstadoElemento)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  >
                    {ESTADOS_ORDEN.map((est) => (
                      <option key={est} value={est}>
                        {getEstadoMeta(est).label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Especificaciones
                </label>
                <div className="relative">
                  <Wrench className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <textarea
                    rows={2}
                    value={especificacion}
                    onChange={(e) => setEspecificacion(e.target.value)}
                    placeholder="Ej. Serie 62 aluminio anodizado negro, vidrio templado 8 mm..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Responsable / Cuadrilla
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={responsable}
                    onChange={(e) => setResponsable(e.target.value)}
                    placeholder="Ej. Cuadrilla Alpha, Equipo Fachada"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-10 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          )}

          {mode === "nota" && (
            <form onSubmit={handleSaveNota} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Motivo de retraso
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
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 mb-2"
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
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Foto de evidencia
                  </label>
                  <label className="h-10 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer">
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4 text-sky-600 dark:text-sky-400" />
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
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={evidenciaUrl}
                    alt={`Evidencia ${codigo}`}
                    className="w-full h-36 object-cover"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notas de campo
                </label>
                <textarea
                  rows={3}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Notas de sellado, herrajes, recepción o liberación..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-10 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          )}

          {mode === "historial" && (
            <div className="space-y-3">
              {historialElemento.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Sin movimientos registrados para este elemento.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {historialElemento.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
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
                        <p className="text-slate-600 dark:text-slate-300 mt-1">
                          {h.comentario}
                        </p>
                      )}
                      {h.motivo_retraso && (
                        <p className="text-rose-700 dark:text-rose-400 font-medium mt-0.5">
                          Motivo: {h.motivo_retraso}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
