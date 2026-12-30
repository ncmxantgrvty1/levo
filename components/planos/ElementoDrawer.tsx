"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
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

interface ElementoDrawerProps {
  elemento: Elemento | null;
  historial: HistorialElemento[];
  isDemoMode: boolean;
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
  onClose,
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
      onUpdateElemento={onUpdateElemento}
    />
  );
}

interface ElementoDrawerContentProps {
  elemento: Elemento;
  historial: HistorialElemento[];
  isDemoMode: boolean;
  onClose: () => void;
  onUpdateElemento: ElementoDrawerProps["onUpdateElemento"];
}

function ElementoDrawerContent({
  elemento,
  historial,
  isDemoMode,
  onClose,
  onUpdateElemento,
}: ElementoDrawerContentProps) {
  const [editingHeader, setEditingHeader] = useState(false);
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

  const tipoMeta = getTipoMeta(tipo);
  const estadoActualMeta = getEstadoMeta(estado);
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

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!elemento || saving) return;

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
              : "Detalles del elemento actualizados"),
          motivo_retraso: motivoRetraso.trim() || null,
          evidencia_url: evidenciaUrl,
        }
      );
      setEditingHeader(false);
      setFeedback("Cambios guardados correctamente");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end md:items-stretch md:justify-end bg-slate-950/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:w-[440px] max-h-[88vh] md:max-h-full bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-none md:rounded-l-2xl shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        {/* Handle móvil */}
        <div className="md:hidden flex justify-center pt-2.5 pb-1">
          <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {editingHeader ? (
              <div className="space-y-2 pr-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Código"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value as TipoElemento)}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    {(Object.keys(TIPO_META) as TipoElemento[]).map((t) => (
                      <option key={t} value={t}>
                        {TIPO_META[t].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={estado}
                    onChange={(e) =>
                      setEstado(e.target.value as EstadoElemento)
                    }
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    {ESTADOS_ORDEN.map((est) => (
                      <option key={est} value={est}>
                        {getEstadoMeta(est).label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={dimensiones}
                    onChange={(e) => setDimensiones(e.target.value)}
                    placeholder="Medidas (ej. 1800 x 1400 mm)"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-bold text-slate-900 dark:text-white">
                    {codigo}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    {tipoMeta.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${estadoActualMeta.badgeClass}`}
                  >
                    {estadoActualMeta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {dimensiones || "Sin medidas"}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setEditingHeader((prev) => !prev)}
              title={
                editingHeader
                  ? "Listo edición básica"
                  : "Editar información básica"
              }
              aria-label="Editar información básica"
              className={`p-2 rounded-xl transition-colors ${
                editingHeader
                  ? "bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400"
                  : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {editingHeader ? (
                <Check className="h-4 w-4" />
              ) : (
                <Pencil className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel"
              className="touch-target flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
              {feedback}
            </div>
          )}

          <form onSubmit={handleSaveDetails} className="space-y-4">
            {/* Equipo responsable y Especificaciones */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Equipo responsable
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
            </div>

            {/* Motivo de retraso, evidencia y notas */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Motivo de retraso, evidencia y notas
              </h4>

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
                  rows={2}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Notas de sellado, herrajes, recepción o liberación..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </form>

          {/* Historial reciente (últimos 5 registros) */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-3">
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
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs"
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
          </div>
        </div>
      </div>
    </div>
  );
}
