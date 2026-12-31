"use client";

import React, { useState } from "react";
import { Layers, Loader2, X } from "lucide-react";
import { createPlano as createDemoPlano } from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { createPlaceholderPlanoUrl } from "@/lib/supabase/storage";
import type { Plano } from "@/lib/types/levo";

interface NuevoNivelModalProps {
  isOpen: boolean;
  proyectoId: string;
  isDemoMode: boolean;
  existingCount: number;
  onClose: () => void;
  onCreated: (
    nuevoPlano: Plano,
    options?: { fechaEntrega: string | null; aplicarATodos: boolean }
  ) => void;
}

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
  const [fechaEntrega, setFechaEntrega] = useState("");
  const [aplicarATodos, setAplicarATodos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const pisoClean = piso.trim();
    if (!pisoClean) {
      setError("Ingresa el nombre del piso o nivel (ej. Piso 02, Azotea).");
      return;
    }

    const nombreClean = `Planta ${pisoClean}`;
    const zonaClean = "General";
    const planoId = crypto.randomUUID();
    const archivoUrl = createPlaceholderPlanoUrl(pisoClean, nombreClean);
    const archivoTipo: "pdf" | "imagen" = "imagen";
    const anchoPx = 1200;
    const altoPx = 760;

    setSubmitting(true);
    try {
      if (isDemoMode) {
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
        onCreated(localPlano, {
          fechaEntrega: fechaEntrega || null,
          aplicarATodos,
        });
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

      onCreated(data as Plano, {
        fechaEntrega: fechaEntrega || null,
        aplicarATodos,
      });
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
                onChange={(e) => setOrden(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fecha de entrega (opcional)
            </label>
            <input
              type="date"
              value={fechaEntrega}
              onChange={(e) => setFechaEntrega(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
            {fechaEntrega && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={aplicarATodos}
                  onChange={(e) => setAplicarATodos(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                />
                <span>
                  Aplicar a todos los departamentos y elementos de este nivel
                </span>
              </label>
            )}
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
