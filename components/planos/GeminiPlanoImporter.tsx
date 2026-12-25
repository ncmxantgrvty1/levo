"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  detectPlanoArchivoTipo,
  isImageFile,
  uploadPlanoArchivo,
} from "@/lib/supabase/storage";
import {
  getTipoMeta,
  type GeminiElementoSugerido,
  type ParsePlanoResponse,
  type Plano,
} from "@/lib/types/levo";

interface GeminiPlanoImporterProps {
  isOpen: boolean;
  proyectoId: string;
  planoId?: string | null;
  isDemoMode?: boolean;
  onClose: () => void;
  onImportElementos: (
    elementos: GeminiElementoSugerido[],
    overridePlanoId?: string
  ) => Promise<void>;
  onPlanoUpdated?: (plano: Plano) => void;
}

const EJEMPLO_CUADRO_VANOS = `CUADRO DE VANOS - PISO 04
V-402 | Ventana Proyectante Serie 42 DVH | Piso 04 | Fachada Norte | 2400 x 1500 mm
M-401 | Mampara Corrediza Serie 80 Templado 10mm | Piso 04 | Zona Oeste | 3200 x 2400 mm
P-401 | Puerta Batiente Heavy Duty Aluminio | Piso 04 | Hall Este | 1050 x 2400 mm
MC-401 | Muro Cortina Sistema Stick Cristal Reflectivo | Piso 04 | Fachada Sur | 5400 x 3200 mm`;

export function GeminiPlanoImporter({
  isOpen,
  proyectoId,
  planoId = null,
  isDemoMode = false,
  onClose,
  onImportElementos,
  onPlanoUpdated,
}: GeminiPlanoImporterProps) {
  const router = useRouter();
  const [texto, setTexto] = useState(EJEMPLO_CUADRO_VANOS);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [setAsPlanoImage, setSetAsPlanoImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [savingBackgroundOnly, setSavingBackgroundOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ParsePlanoResponse | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  if (!isOpen) return null;

  function handleSelectArchivo(file: File | null) {
    setArchivo(file);
    setSetAsPlanoImage(file ? isImageFile(file) : false);
  }

  async function applyArchivoAlPlano(): Promise<string | undefined> {
    if (!archivo || !setAsPlanoImage) {
      return planoId ?? undefined;
    }

    const targetPlanoId = planoId || crypto.randomUUID();
    const supabase = tryCreateBrowserClient();

    if (!supabase || isDemoMode) {
      const localUrl = URL.createObjectURL(archivo);
      const nowIso = new Date().toISOString();
      onPlanoUpdated?.({
        id: targetPlanoId,
        proyecto_id: proyectoId,
        nombre: archivo.name.replace(/\.[^.]+$/, "") || "Plano actualizado",
        piso: "Piso 01",
        zona: "General",
        archivo_url: localUrl,
        archivo_tipo: detectPlanoArchivoTipo(archivo),
        ancho_px: null,
        alto_px: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
      return targetPlanoId;
    }

    const { publicUrl, archivoTipo } = await uploadPlanoArchivo(supabase, {
      proyectoId,
      planoId: targetPlanoId,
      file: archivo,
    });

    if (planoId) {
      const { data: updatedPlano, error: updateError } = await supabase
        .from("planos")
        .update({
          archivo_url: publicUrl,
          archivo_tipo: archivoTipo,
        })
        .eq("id", planoId)
        .select()
        .single();

      if (updateError || !updatedPlano) {
        throw new Error(
          updateError?.message ||
            "No se pudo actualizar el archivo del plano en Supabase."
        );
      }

      onPlanoUpdated?.(updatedPlano as Plano);
      router.refresh();
      return (updatedPlano as Plano).id;
    }

    const { data: createdPlano, error: insertError } = await supabase
      .from("planos")
      .insert({
        id: targetPlanoId,
        proyecto_id: proyectoId,
        nombre: archivo.name.replace(/\.[^.]+$/, "") || "Plano principal",
        piso: "Piso 01",
        zona: "General",
        archivo_url: publicUrl,
        archivo_tipo: archivoTipo,
      })
      .select()
      .single();

    if (insertError || !createdPlano) {
      throw new Error(
        insertError?.message ||
          "No se pudo registrar el plano en Supabase."
      );
    }

    onPlanoUpdated?.(createdPlano as Plano);
    router.refresh();
    return (createdPlano as Plano).id;
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResultado(null);

    try {
      const formData = new FormData();
      if (texto.trim()) {
        formData.append("texto", texto.trim());
      }
      if (archivo) {
        formData.append("file", archivo);
      }

      const res = await fetch("/api/gemini/parse-plano", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json()) as ParsePlanoResponse & {
        error?: string;
      };

      if (!res.ok) {
        setError(payload.error || "No se pudo analizar el plano con Gemini.");
        return;
      }

      setResultado(payload);
      setSelectedIndices(new Set(payload.elementos.map((_, i) => i)));
    } catch {
      setError("Error de red al conectar con /api/gemini/parse-plano.");
    } finally {
      setLoading(false);
    }
  }

  function toggleIndex(index: number) {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  async function handleSaveBackgroundOnly() {
    if (!archivo || !setAsPlanoImage) return;
    setSavingBackgroundOnly(true);
    setError(null);
    try {
      await applyArchivoAlPlano();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al establecer el archivo como imagen del plano."
      );
    } finally {
      setSavingBackgroundOnly(false);
    }
  }

  async function handleConfirmImport() {
    if (!resultado) return;
    const elegidos = resultado.elementos.filter((_, i) =>
      selectedIndices.has(i)
    );
    if (elegidos.length === 0) return;

    setImporting(true);
    setError(null);
    try {
      const resolvedPlanoId = await applyArchivoAlPlano();
      await onImportElementos(elegidos, resolvedPlanoId);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al guardar el plano o importar los elementos."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Extraer elementos con Gemini AI
              </h3>
              <p className="text-xs text-slate-500">
                Sube un plano (PDF/imagen) o pega el cuadro de vanos para sugerir
                código, tipo, piso, zona y dimensiones.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <form onSubmit={handleAnalyze} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Archivo de plano o cuadro de vanos (PDF, PNG, JPG) — opcional
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileUp className="h-4 w-4 text-sky-600 shrink-0" />
                  <span className="text-xs text-slate-700 truncate">
                    {archivo
                      ? `${archivo.name} (${Math.round(archivo.size / 1024)} KB)`
                      : "Seleccionar archivo PDF o imagen de plano..."}
                  </span>
                </div>
                {archivo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      handleSelectArchivo(null);
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Quitar
                  </button>
                )}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) =>
                    handleSelectArchivo(e.target.files?.[0] ?? null)
                  }
                  className="hidden"
                />
              </label>

              {archivo && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={setAsPlanoImage}
                      onChange={(e) => setSetAsPlanoImage(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                      <ImageIcon className="h-3.5 w-3.5 text-sky-600" />
                      Establecer este archivo como imagen del plano
                    </span>
                  </label>

                  {setAsPlanoImage && (
                    <button
                      type="button"
                      disabled={savingBackgroundOnly || loading || importing}
                      onClick={handleSaveBackgroundOnly}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {savingBackgroundOnly && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Aplicar ahora al plano
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Texto del cuadro de vanos o notas del plano
              </label>
              <textarea
                rows={5}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Pega aquí filas del cuadro de vanos, especificaciones o listado de carpintería..."
                className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || savingBackgroundOnly || (!texto.trim() && !archivo)}
              className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analizando con Gemini...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analizar y sugerir elementos
                </>
              )}
            </button>
          </form>

          {resultado && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Elementos detectados ({resultado.elementos.length})
                  </h4>
                  <p className="text-xs text-slate-500">{resultado.resumen}</p>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {resultado.modelo}
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {resultado.elementos.map((el, idx) => {
                  const checked = selectedIndices.has(idx);
                  return (
                    <button
                      key={`${el.codigo}-${idx}`}
                      type="button"
                      onClick={() => toggleIndex(idx)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 ${
                        checked
                          ? "bg-sky-50/70 border-sky-300"
                          : "bg-white border-slate-200 opacity-60"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">
                            {el.codigo}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 font-medium text-slate-700">
                            {getTipoMeta(el?.tipo).label}
                          </span>
                          <span className="text-xs text-slate-600">
                            {el.piso} · {el.zona}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            {el.dimensiones}
                          </span>
                        </div>
                        {el.especificacion && (
                          <p className="text-xs text-slate-500 mt-1 truncate">
                            {el.especificacion}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={importing || savingBackgroundOnly || selectedIndices.size === 0}
                onClick={handleConfirmImport}
                className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                {importing
                  ? "Guardando plano e importando..."
                  : `Importar ${selectedIndices.size} elementos al plano`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
