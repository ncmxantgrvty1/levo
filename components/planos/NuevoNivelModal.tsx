"use client";

import React, { useState } from "react";
import { FileUp, Layers, Loader2, X } from "lucide-react";
import {
  createPlano as createDemoPlano,
  fileToDemoUrl,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  createPlaceholderPlanoUrl,
  readImageDimensions,
  uploadPlanoArchivo,
} from "@/lib/supabase/storage";
import type { Plano } from "@/lib/types/levo";

interface NuevoNivelModalProps {
  isOpen: boolean;
  proyectoId: string;
  isDemoMode: boolean;
  existingCount: number;
  onClose: () => void;
  onCreated: (nuevoPlano: Plano) => void;
}

const NIVEL_PRESETS = ["Sótano 01", "Piso 01", "Piso 02", "Piso 03", "Azotea"];

export function NuevoNivelModal({
  isOpen,
  proyectoId,
  isDemoMode,
  existingCount,
  onClose,
  onCreated,
}: NuevoNivelModalProps) {
  const defaultNum = String(existingCount + 1).padStart(2, "0");
  const [piso, setPiso] = useState(`Piso ${defaultNum}`);
  const [orden, setOrden] = useState(String(existingCount + 1));
  const [nombre, setNombre] = useState(
    `Planta Piso ${defaultNum} - Carpintería`
  );
  const [zona, setZona] = useState("General");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handlePreset(preset: string) {
    setPiso(preset);
    setNombre(`Planta ${preset} - Carpintería`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const pisoClean = piso.trim();
    if (!pisoClean) {
      setError("Ingresa el nombre del piso o nivel (ej. Piso 02, Azotea).");
      return;
    }

    const nombreClean = nombre.trim() || `Planta ${pisoClean}`;
    const zonaClean = zona.trim() || "General";
    const planoId = crypto.randomUUID();

    setSubmitting(true);
    try {
      if (isDemoMode) {
        let archivoUrl = createPlaceholderPlanoUrl(pisoClean, nombreClean);
        let archivoTipo: "pdf" | "imagen" = "imagen";
        let anchoPx: number | null = 1200;
        let altoPx: number | null = 760;

        if (archivo) {
          const [{ archivoUrl: demoUrl, archivoTipo: demoTipo }, dims] =
            await Promise.all([
              fileToDemoUrl(archivo),
              readImageDimensions(archivo),
            ]);
          archivoUrl = demoUrl;
          archivoTipo = demoTipo;
          anchoPx = dims.width;
          altoPx = dims.height;
        }

        const localPlano = createDemoPlano({
          id: planoId,
          proyecto_id: proyectoId,
          nombre: nombreClean,
          piso: pisoClean,
          zona: zonaClean,
          archivo_url: archivoUrl,
          archivo_tipo: archivoTipo,
          ancho_px: anchoPx,
          alto_px: altoPx,
        });
        onCreated(localPlano);
        onClose();
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setError(
          "Supabase no está configurado en las variables de entorno del navegador."
        );
        return;
      }

      let archivoUrl = createPlaceholderPlanoUrl(pisoClean, nombreClean);
      let archivoTipo: "pdf" | "imagen" = "imagen";
      let anchoPx: number | null = 1200;
      let altoPx: number | null = 760;

      if (archivo) {
        const uploaded = await uploadPlanoArchivo(supabase, {
          proyectoId,
          planoId,
          file: archivo,
        });
        archivoUrl = uploaded.publicUrl;
        archivoTipo = uploaded.archivoTipo;
        anchoPx = uploaded.anchoPx;
        altoPx = uploaded.altoPx;
      }

      const { data, error: insertError } = await supabase
        .from("planos")
        .insert({
          id: planoId,
          proyecto_id: proyectoId,
          nombre: nombreClean,
          piso: pisoClean,
          zona: zonaClean,
          archivo_url: archivoUrl,
          archivo_tipo: archivoTipo,
          ancho_px: anchoPx,
          alto_px: altoPx,
        })
        .select()
        .single();

      if (insertError || !data) {
        setError(
          insertError?.message ||
            "No se pudo guardar el nuevo nivel en public.planos."
        );
        return;
      }

      onCreated(data as Plano);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado al crear el nivel."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={() => !submitting && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Agregar nivel / piso
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Se guardará como un plano independiente en esta obra.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {NIVEL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handlePreset(preset)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  piso === preset
                    ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Piso / Nivel *
              </label>
              <input
                type="text"
                required
                value={piso}
                onChange={(e) => setPiso(e.target.value)}
                placeholder="Ej. Piso 02, Azotea, Sótano 01"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                N° / Orden
              </label>
              <input
                type="number"
                value={orden}
                onChange={(e) => {
                  const val = e.target.value;
                  setOrden(val);
                  const n = Number.parseInt(val, 10);
                  if (!Number.isNaN(n)) {
                    const label =
                      n < 0
                        ? `Sótano ${String(Math.abs(n)).padStart(2, "0")}`
                        : n === 0
                        ? "Planta Baja"
                        : `Piso ${String(n).padStart(2, "0")}`;
                    setPiso(label);
                    setNombre(`Planta ${label} - Carpintería`);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nombre del plano *
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Planta Piso 02 - Carpintería Aluminio"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Zona / Frente
            </label>
            <input
              type="text"
              value={zona}
              onChange={(e) => setZona(e.target.value)}
              placeholder="General"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Archivo inicial del plano (PDF o imagen) — opcional
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
              <span className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 truncate">
                <FileUp className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                {archivo
                  ? `${archivo.name} (${Math.round(archivo.size / 1024)} KB)`
                  : "Seleccionar PDF, PNG, JPG o WEBP..."}
              </span>
              {archivo && (
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.preventDefault();
                    setArchivo(null);
                  }}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                >
                  Quitar
                </button>
              )}
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(ev) => setArchivo(ev.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-10 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Creando nivel..." : "Crear nivel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
