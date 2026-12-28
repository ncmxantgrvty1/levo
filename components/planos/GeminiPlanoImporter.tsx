"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  createPlano as createDemoPlano,
  fileToDemoUrl,
  updatePlanoArchivo as updateDemoPlanoArchivo,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { archivePreviousPlanoVersion } from "@/lib/supabase/plano-versiones";
import {
  isImageFile,
  readImageDimensions,
  uploadPlanoArchivo,
} from "@/lib/supabase/storage";
import {
  normalizeTipoElemento,
  type CuadroVanoRow,
  type GeminiElementoSugerido,
  type ParsePlanoResponse,
  type Plano,
  type PlanoVersion,
  type TipoElemento,
} from "@/lib/types/levo";

interface GeminiPlanoImporterProps {
  isOpen: boolean;
  proyectoId: string;
  planoId?: string | null;
  currentPlano?: Plano | null;
  defaultPiso?: string;
  defaultDepartamento?: string;
  departamentosDisponibles?: string[];
  isDemoMode?: boolean;
  onClose: () => void;
  onImportElementos: (
    elementos: GeminiElementoSugerido[],
    overridePlanoId?: string
  ) => Promise<void>;
  onPlanoUpdated?: (plano: Plano) => void;
  onVersionCreated?: (version: PlanoVersion) => void;
}

function createEmptyRow(
  defaultPiso: string,
  defaultDepartamento: string,
  index: number
): CuadroVanoRow {
  return {
    id: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    codigo: "",
    tipo: "ventana",
    piso: defaultPiso,
    zona: "General",
    departamento: defaultDepartamento,
    ancho: "",
    alto: "",
    notas: "",
  };
}

function parseDimensionPair(raw?: string): { ancho: string; alto: string } {
  if (!raw) return { ancho: "", alto: "" };
  const match = raw.match(/(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)/i);
  if (!match) return { ancho: "", alto: "" };
  return { ancho: match[1], alto: match[2] };
}

function formatDimensiones(ancho: string, alto: string): string {
  const a = ancho.trim();
  const h = alto.trim();
  if (a && h) return `${a} x ${h} mm`;
  if (a) return `${a} mm`;
  if (h) return `${h} mm`;
  return "Por definir";
}

function toGeminiElemento(row: CuadroVanoRow): GeminiElementoSugerido {
  const anchoNum = Number.parseFloat(row.ancho);
  const altoNum = Number.parseFloat(row.alto);
  return {
    codigo: row.codigo.trim().toUpperCase(),
    tipo: row.tipo,
    piso: row.piso.trim() || "Piso 01",
    zona: row.zona.trim() || "General",
    departamento: row.departamento.trim() || null,
    dimensiones: formatDimensiones(row.ancho, row.alto),
    ancho_mm: Number.isFinite(anchoNum) ? anchoNum : null,
    alto_mm: Number.isFinite(altoNum) ? altoNum : null,
    especificacion: row.notas.trim() || undefined,
  };
}

export function GeminiPlanoImporter({
  isOpen,
  proyectoId,
  planoId = null,
  currentPlano = null,
  defaultPiso = "Piso 01",
  defaultDepartamento = "",
  departamentosDisponibles = [],
  isDemoMode = false,
  onClose,
  onImportElementos,
  onPlanoUpdated,
  onVersionCreated,
}: GeminiPlanoImporterProps) {
  const router = useRouter();
  const [rows, setRows] = useState<CuadroVanoRow[]>(() => [
    {
      id: "row-init-1",
      codigo: "V-101",
      tipo: "ventana",
      piso: defaultPiso,
      zona: "Fachada Norte",
      departamento: defaultDepartamento || "Dpto. 101",
      ancho: "2400",
      alto: "1500",
      notas: "Serie 42 Proyectante DVH",
    },
  ]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(["row-init-1"])
  );
  const [notasGenerales, setNotasGenerales] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [setAsPlanoImage, setSetAsPlanoImage] = useState(false);
  const [motivoCambio, setMotivoCambio] = useState("");

  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [savingBackgroundOnly, setSavingBackgroundOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleSelectArchivo(file: File | null) {
    setArchivo(file);
    setSetAsPlanoImage(file ? isImageFile(file) : false);
  }

  function handleAddRow() {
    const newRow = createEmptyRow(defaultPiso, defaultDepartamento, rows.length);
    setRows((prev) => [...prev, newRow]);
    setSelectedIds((prev) => new Set(prev).add(newRow.id));
  }

  function handleRemoveRow(rowId: string) {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(rowId);
      return next;
    });
  }

  function handleUpdateRow(rowId: string, patch: Partial<CuadroVanoRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r))
    );
  }

  function toggleRowSelection(rowId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) {
        next.delete(rowId);
      } else {
        next.add(rowId);
      }
      return next;
    });
  }

  /**
   * Sube el archivo a Storage (o lo convierte a URL local en modo demo) y actualiza
   * SOLO archivo_url, archivo_tipo y metadatos del plano sin modificar elementos existentes.
   */
  async function applyArchivoAlPlano(): Promise<string | undefined> {
    if (!archivo || !setAsPlanoImage) {
      return planoId ?? undefined;
    }

    const targetPlanoId = planoId || crypto.randomUUID();

    if (isDemoMode) {
      const [{ archivoUrl, archivoTipo }, dims] = await Promise.all([
        fileToDemoUrl(archivo),
        readImageDimensions(archivo),
      ]);

      if (planoId) {
        const result = updateDemoPlanoArchivo(planoId, {
          archivo_url: archivoUrl,
          archivo_tipo: archivoTipo,
          ancho_px: dims.width,
          alto_px: dims.height,
          nombre_archivo: currentPlano?.nombre ?? null,
          motivo_cambio: motivoCambio.trim() || null,
        });
        if (result) {
          if (result.nuevaVersion) {
            onVersionCreated?.(result.nuevaVersion);
          }
          onPlanoUpdated?.(result.plano);
          return result.plano.id;
        }
      }

      const created = createDemoPlano({
        id: targetPlanoId,
        proyecto_id: proyectoId,
        nombre: archivo.name.replace(/\.[^.]+$/, "") || `Planta ${defaultPiso}`,
        piso: defaultPiso,
        zona: "General",
        archivo_url: archivoUrl,
        archivo_tipo: archivoTipo,
        ancho_px: dims.width,
        alto_px: dims.height,
      });
      onPlanoUpdated?.(created);
      return created.id;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) {
      throw new Error(
        "Supabase no está configurado en las variables de entorno del navegador."
      );
    }

    const { publicUrl, archivoTipo, anchoPx, altoPx } = await uploadPlanoArchivo(
      supabase,
      {
        proyectoId,
        planoId: targetPlanoId,
        file: archivo,
      }
    );

    if (planoId) {
      if (currentPlano) {
        const archived = await archivePreviousPlanoVersion(supabase, {
          plano: currentPlano,
          nombreArchivo: currentPlano.nombre,
          motivoCambio: motivoCambio.trim() || null,
        });
        if (archived) {
          onVersionCreated?.(archived);
        }
      }

      const updatePayload: {
        archivo_url: string;
        archivo_tipo: "imagen" | "pdf";
        ancho_px?: number | null;
        alto_px?: number | null;
      } = {
        archivo_url: publicUrl,
        archivo_tipo: archivoTipo,
      };
      if (anchoPx !== null && altoPx !== null) {
        updatePayload.ancho_px = anchoPx;
        updatePayload.alto_px = altoPx;
      }

      const { data: updatedPlano, error: updateError } = await supabase
        .from("planos")
        .update(updatePayload)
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
        nombre: archivo.name.replace(/\.[^.]+$/, "") || `Planta ${defaultPiso}`,
        piso: defaultPiso,
        zona: "General",
        archivo_url: publicUrl,
        archivo_tipo: archivoTipo,
        ancho_px: anchoPx,
        alto_px: altoPx,
      })
      .select()
      .single();

    if (insertError || !createdPlano) {
      throw new Error(
        insertError?.message || "No se pudo registrar el plano en Supabase."
      );
    }

    onPlanoUpdated?.(createdPlano as Plano);
    router.refresh();
    return (createdPlano as Plano).id;
  }

  async function handleAnalyzeWithGemini() {
    const validRows = rows.filter((r) => r.codigo.trim() !== "");
    if (!archivo && validRows.length === 0 && !notasGenerales.trim()) {
      setError(
        "Adjunta un archivo de plano, agrega al menos una fila con código o escribe notas generales."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setAiStatus(null);

    try {
      const formData = new FormData();
      if (notasGenerales.trim()) {
        formData.append("texto", notasGenerales.trim());
      }
      if (validRows.length > 0) {
        formData.append(
          "cuadro",
          JSON.stringify(
            validRows.map((r) => ({
              codigo: r.codigo.trim(),
              tipo: r.tipo,
              piso: r.piso.trim() || defaultPiso,
              zona: r.zona.trim() || "General",
              departamento: r.departamento.trim() || null,
              ancho_mm: r.ancho.trim() || null,
              alto_mm: r.alto.trim() || null,
              notas: r.notas.trim() || null,
            }))
          )
        );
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

      const sugeridos = Array.isArray(payload.elementos) ? payload.elementos : [];
      if (sugeridos.length === 0) {
        setAiStatus(
          "Gemini no detectó nuevos vanos. Puedes editar o agregar filas manualmente en la tabla."
        );
        return;
      }

      const parsedRows: CuadroVanoRow[] = sugeridos.map((el, idx) => {
        const pair = parseDimensionPair(el.dimensiones);
        return {
          id: `gem-${Date.now()}-${idx}`,
          codigo: String(el.codigo ?? "").trim(),
          tipo: normalizeTipoElemento(el.tipo),
          piso: String(el.piso ?? defaultPiso).trim() || defaultPiso,
          zona: String(el.zona ?? "General").trim() || "General",
          departamento: String(
            el.departamento ?? defaultDepartamento ?? ""
          ).trim(),
          ancho:
            el.ancho_mm !== undefined && el.ancho_mm !== null
              ? String(el.ancho_mm)
              : pair.ancho,
          alto:
            el.alto_mm !== undefined && el.alto_mm !== null
              ? String(el.alto_mm)
              : pair.alto,
          notas: String(el.descripcion ?? el.especificacion ?? "").trim(),
        };
      });

      setRows(parsedRows);
      setSelectedIds(new Set(parsedRows.map((r) => r.id)));
      const modelLabel = payload.model ?? payload.modelo ?? "Gemini";
      setAiStatus(
        `Gemini (${modelLabel}) cargó ${parsedRows.length} filas en la tabla editable.`
      );
    } catch {
      setError("Error de red al conectar con /api/gemini/parse-plano.");
    } finally {
      setLoading(false);
    }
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

  const filasSeleccionadasValidas = rows.filter(
    (r) => selectedIds.has(r.id) && r.codigo.trim() !== ""
  );

  async function handleConfirmImport() {
    if (filasSeleccionadasValidas.length === 0) {
      setError(
        "Selecciona al menos una fila con Código válido para guardar en el plano."
      );
      return;
    }

    setImporting(true);
    setError(null);
    try {
      const resolvedPlanoId = await applyArchivoAlPlano();
      const elementosEstructurados = filasSeleccionadasValidas.map(
        toGeminiElemento
      );
      await onImportElementos(elementosEstructurados, resolvedPlanoId);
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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cuadro de vanos e importación Gemini AI
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjunta un plano, extrae con Gemini o edita directamente la tabla
                de vanos por departamento sin alterar pines existentes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Archivo del plano + opción establecer como fondo */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Archivo de plano o cuadro de vanos (PDF, PNG, JPG, WEBP) — opcional
            </label>
            <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileUp className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="text-xs text-slate-700 dark:text-slate-200 truncate">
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
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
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
              <div className="space-y-2.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={setAsPlanoImage}
                      onChange={(e) => setSetAsPlanoImage(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                      <ImageIcon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                      Establecer este archivo como imagen del plano
                    </span>
                  </label>

                  {setAsPlanoImage && (
                    <button
                      type="button"
                      disabled={savingBackgroundOnly || loading || importing}
                      onClick={handleSaveBackgroundOnly}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {savingBackgroundOnly && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Aplicar solo al fondo del plano
                    </button>
                  )}
                </div>

                {setAsPlanoImage && planoId && (
                  <input
                    type="text"
                    value={motivoCambio}
                    onChange={(e) => setMotivoCambio(e.target.value)}
                    placeholder="Motivo del cambio de versión (opcional, ej. Rev. B ajuste de vanos)"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>
            )}
          </div>

          {/* Tabla editable de Cuadro de Vanos */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Cuadro de vanos (tabla editable)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Edita directamente las filas o analízalas junto con el plano
                  usando Gemini AI.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Agregar fila
                </button>
                <button
                  type="button"
                  disabled={loading || savingBackgroundOnly || importing}
                  onClick={handleAnalyzeWithGemini}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {loading ? "Analizando..." : "Extraer con Gemini"}
                </button>
              </div>
            </div>

            <datalist id="cuadro-vanos-departamentos">
              {departamentosDisponibles.map((dep) => (
                <option key={dep} value={dep} />
              ))}
            </datalist>

            <div className="w-full border border-slate-200 dark:border-slate-700 rounded-lg overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-left whitespace-nowrap">
                    <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 p-2 w-9 text-center border-r border-slate-200 dark:border-slate-700">
                      Inc.
                    </th>
                    <th className="p-2 w-24">Código *</th>
                    <th className="p-2 w-32">Tipo</th>
                    <th className="p-2 w-24">Piso</th>
                    <th className="p-2 w-32">Departamento</th>
                    <th className="p-2 w-28">Zona</th>
                    <th className="p-2 w-20">Ancho (mm)</th>
                    <th className="p-2 w-20">Alto (mm)</th>
                    <th className="p-2">Notas / Especificación</th>
                    <th className="p-2 w-10 text-center">Eli.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="p-6 text-center text-slate-400"
                      >
                        Sin filas en el cuadro. Usa &ldquo;+ Agregar fila&rdquo; o
                        extrae desde un plano con Gemini.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const checked = selectedIds.has(row.id);
                      return (
                        <tr
                          key={row.id}
                          className={
                            checked
                              ? "bg-white dark:bg-slate-900"
                              : "bg-slate-50/70 dark:bg-slate-900/40 opacity-65"
                          }
                        >
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => toggleRowSelection(row.id)}
                              aria-label="Incluir fila"
                              className="p-1 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950 rounded"
                            >
                              {checked ? (
                                <CheckSquare className="h-4 w-4" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-400" />
                              )}
                            </button>
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.codigo}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  codigo: e.target.value,
                                })
                              }
                              placeholder="V-101"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={row.tipo}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  tipo: e.target.value as TipoElemento,
                                })
                              }
                              className="w-full h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                            >
                              <option value="ventana">Ventana</option>
                              <option value="mampara">Mampara</option>
                              <option value="puerta">Puerta</option>
                              <option value="muro_cortina">Muro cortina</option>
                              <option value="baranda">Baranda</option>
                            </select>
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.piso}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  piso: e.target.value,
                                })
                              }
                              placeholder="Piso 01"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              list="cuadro-vanos-departamentos"
                              value={row.departamento}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  departamento: e.target.value,
                                })
                              }
                              placeholder="Dpto. 201"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.zona}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  zona: e.target.value,
                                })
                              }
                              placeholder="Norte"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.ancho}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  ancho: e.target.value,
                                })
                              }
                              placeholder="2400"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.alto}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  alto: e.target.value,
                                })
                              }
                              placeholder="1500"
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.notas}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  notas: e.target.value,
                                })
                              }
                              placeholder="Serie, cristal, observaciones..."
                              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              title="Eliminar fila"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Campo opcional de notas generales aparte de la tabla */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Notas generales del plano (opcional)
            </label>
            <textarea
              rows={2}
              value={notasGenerales}
              onChange={(e) => setNotasGenerales(e.target.value)}
              placeholder="Ej. Aluminio anodizado negro mate, cristal DVH 6+12+6 en fachadas exteriores..."
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {aiStatus && (
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs font-medium">
              {aiStatus}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {filasSeleccionadasValidas.length} filas listas para guardar en el
            nivel activo
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={importing || savingBackgroundOnly}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={
                importing ||
                savingBackgroundOnly ||
                filasSeleccionadasValidas.length === 0
              }
              onClick={handleConfirmImport}
              className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              {importing
                ? "Guardando..."
                : `Guardar ${filasSeleccionadasValidas.length} elementos al plano`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
