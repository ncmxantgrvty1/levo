"use client";

import React, { useState } from "react";
import { Building2, FileUp, Layers, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  createPlano as createDemoPlano,
  createProyecto as createDemoProyecto,
  fileToDemoUrl,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  createPlaceholderPlanoUrl,
  readImageDimensions,
  uploadPlanoArchivo,
} from "@/lib/supabase/storage";
import type {
  Cliente,
  EstadoProyecto,
  Proyecto,
  TipoArchivoPlano,
} from "@/lib/types/levo";

interface NuevaObraModalProps {
  isOpen: boolean;
  isDemoMode: boolean;
  clientes?: Cliente[];
  onClose: () => void;
  onCreated: (proyecto: Proyecto) => void;
}

interface NivelInicialDraft {
  id: string;
  orden: string;
  piso: string;
  nombre: string;
  zona: string;
  archivo: File | null;
}

const ESTADO_PROYECTO_OPCIONES: Array<{
  value: EstadoProyecto;
  label: string;
}> = [
  { value: "planificacion", label: "Planificación (planificacion)" },
  { value: "en_ejecucion", label: "En ejecución (en_ejecucion)" },
  { value: "pausado", label: "Pausada (pausado)" },
  { value: "completado", label: "Finalizada (completado)" },
];

function createEmptyNivel(index: number): NivelInicialDraft {
  const num = index + 1;
  const padded = String(num).padStart(2, "0");
  return {
    id: `nivel-${Date.now()}-${index}`,
    orden: String(num),
    piso: `Piso ${padded}`,
    nombre: `Planta Piso ${padded} - Carpintería`,
    zona: "General",
    archivo: null,
  };
}

export function NuevaObraModal({
  isOpen,
  isDemoMode,
  clientes = [],
  onClose,
  onCreated,
}: NuevaObraModalProps) {
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [cliente, setCliente] = useState("");
  const [clienteId, setClienteId] = useState<string>("");
  const clientesCatalog = clientes;
  const [estado, setEstado] = useState<EstadoProyecto>("en_ejecucion");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaEntrega, setFechaEntrega] = useState("");

  // Sección multi-nivel opcional
  const [niveles, setNiveles] = useState<NivelInicialDraft[]>([
    createEmptyNivel(0),
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function resetForm() {
    setCodigo("");
    setNombre("");
    setUbicacion("");
    setCliente("");
    setClienteId("");
    setEstado("en_ejecucion");
    setFechaInicio("");
    setFechaEntrega("");
    setNiveles([createEmptyNivel(0)]);
    setError(null);
  }

  function handleClose() {
    if (submitting) return;
    resetForm();
    onClose();
  }

  function handleAddNivel() {
    setNiveles((prev) => [...prev, createEmptyNivel(prev.length)]);
  }

  function handleRemoveNivel(id: string) {
    setNiveles((prev) => prev.filter((n) => n.id !== id));
  }

  function handleUpdateNivel(
    id: string,
    patch: Partial<NivelInicialDraft>
  ) {
    setNiveles((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isDemoMode) {
      setSubmitting(true);
      try {
        const nuevoProyecto = createDemoProyecto({
          codigo,
          nombre,
          ubicacion,
          cliente,
          cliente_id: clienteId || null,
          estado,
          fecha_inicio: fechaInicio || null,
          fecha_entrega_estimada: fechaEntrega || null,
        });

        const nivelesValidos = niveles.filter((n) => n.piso.trim() !== "");
        for (const nivel of nivelesValidos) {
          const pisoClean = nivel.piso.trim();
          const nombreClean = nivel.nombre.trim() || `Planta ${pisoClean}`;
          const zonaClean = nivel.zona.trim() || "General";

          if (nivel.archivo) {
            const [{ archivoUrl, archivoTipo }, dims] = await Promise.all([
              fileToDemoUrl(nivel.archivo),
              readImageDimensions(nivel.archivo),
            ]);
            createDemoPlano({
              proyecto_id: nuevoProyecto.id,
              nombre: nombreClean,
              piso: pisoClean,
              zona: zonaClean,
              archivo_url: archivoUrl,
              archivo_tipo: archivoTipo,
              ancho_px: dims.width,
              alto_px: dims.height,
            });
          } else {
            createDemoPlano({
              proyecto_id: nuevoProyecto.id,
              nombre: nombreClean,
              piso: pisoClean,
              zona: zonaClean,
              archivo_url: createPlaceholderPlanoUrl(pisoClean, nombreClean),
              archivo_tipo: "imagen",
              ancho_px: 1200,
              alto_px: 760,
            });
          }
        }

        resetForm();
        onCreated(nuevoProyecto);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Error al crear la obra en modo demo."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) {
      setError(
        "Supabase no está configurado en las variables de entorno del navegador."
      );
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: proyectoCreado, error: insertError } = await supabase
        .from("proyectos")
        .insert({
          codigo: codigo.trim().toUpperCase(),
          nombre: nombre.trim(),
          ubicacion: ubicacion.trim(),
          cliente: cliente.trim(),
          cliente_id: clienteId || null,
          estado,
          fecha_inicio: fechaInicio || null,
          fecha_entrega_estimada: fechaEntrega || null,
          ...(user ? { created_by: user.id } : {}),
        })
        .select()
        .single();

      if (insertError || !proyectoCreado) {
        setError(
          insertError?.message ||
            "No se pudo crear la obra en Supabase. Verifica tu sesión y permisos."
        );
        return;
      }

      const nuevoProyecto = proyectoCreado as Proyecto;

      const nivelesValidos = niveles.filter((n) => n.piso.trim() !== "");
      if (nivelesValidos.length > 0) {
        const planosPayload: Array<{
          id: string;
          proyecto_id: string;
          nombre: string;
          piso: string;
          zona: string;
          archivo_url: string;
          archivo_tipo: TipoArchivoPlano;
          ancho_px: number | null;
          alto_px: number | null;
        }> = [];

        for (const nivel of nivelesValidos) {
          const planoId = crypto.randomUUID();
          const pisoClean = nivel.piso.trim();
          const nombreClean = nivel.nombre.trim() || `Planta ${pisoClean}`;
          const zonaClean = nivel.zona.trim() || "General";

          if (nivel.archivo) {
            const uploaded = await uploadPlanoArchivo(supabase, {
              proyectoId: nuevoProyecto.id,
              planoId,
              file: nivel.archivo,
            });
            planosPayload.push({
              id: planoId,
              proyecto_id: nuevoProyecto.id,
              nombre: nombreClean,
              piso: pisoClean,
              zona: zonaClean,
              archivo_url: uploaded.publicUrl,
              archivo_tipo: uploaded.archivoTipo,
              ancho_px: uploaded.anchoPx,
              alto_px: uploaded.altoPx,
            });
          } else {
            planosPayload.push({
              id: planoId,
              proyecto_id: nuevoProyecto.id,
              nombre: nombreClean,
              piso: pisoClean,
              zona: zonaClean,
              archivo_url: createPlaceholderPlanoUrl(pisoClean, nombreClean),
              archivo_tipo: "imagen",
              ancho_px: 1200,
              alto_px: 760,
            });
          }
        }

        const { error: planoError } = await supabase
          .from("planos")
          .insert(planosPayload);

        if (planoError) {
          setError(
            `Obra creada (${nuevoProyecto.codigo}), pero falló el registro de niveles iniciales: ${planoError.message}`
          );
          onCreated(nuevoProyecto);
          return;
        }
      }

      resetForm();
      onCreated(nuevoProyecto);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado al registrar la nueva obra."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Nueva obra
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registra un proyecto en Supabase y define sus niveles o pisos iniciales.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Código *
              </label>
              <input
                type="text"
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="OBR-2026-04"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Estado *
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoProyecto)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {ESTADO_PROYECTO_OPCIONES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre de la obra *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Edificio Mirador Sur"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ubicación *
              </label>
              <input
                type="text"
                required
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                placeholder="Av. República de Panamá 450"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cliente registrado (CRM)
              </label>
              <select
                value={clienteId}
                onChange={(e) => {
                  const id = e.target.value;
                  setClienteId(id);
                  const found = clientesCatalog.find((c) => c.id === id);
                  if (found) {
                    setCliente(found.razon_social);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Seleccionar de CRM o escribir abajo...</option>
                {clientesCatalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razon_social} ({c.tipo_documento}: {c.numero_documento})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre de cliente (visible en obra) *
              </label>
              <input
                type="text"
                required
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                placeholder="Constructora Horizonte SAC"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fecha de inicio (opcional)
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fecha de entrega estimada (opcional)
              </label>
              <input
                type="date"
                value={fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Sección multi-nivel */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Niveles / pisos iniciales ({niveles.length})
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddNivel}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                Agregar nivel
              </button>
            </div>

            {niveles.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-2">
                Sin niveles iniciales. Podrás crearlos luego dentro de la obra.
              </p>
            ) : (
              <div className="space-y-2.5">
                {niveles.map((nivel, idx) => (
                  <div
                    key={nivel.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Nivel {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveNivel(nivel.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                          Piso *
                        </label>
                        <input
                          type="text"
                          required
                          value={nivel.piso}
                          onChange={(e) =>
                            handleUpdateNivel(nivel.id, { piso: e.target.value })
                          }
                          placeholder="Piso 01 / Azotea"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                          Nombre del plano
                        </label>
                        <input
                          type="text"
                          value={nivel.nombre}
                          onChange={(e) =>
                            handleUpdateNivel(nivel.id, {
                              nombre: e.target.value,
                            })
                          }
                          placeholder="Planta Piso 01 - Carpintería"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                          Zona
                        </label>
                        <input
                          type="text"
                          value={nivel.zona}
                          onChange={(e) =>
                            handleUpdateNivel(nivel.id, { zona: e.target.value })
                          }
                          placeholder="General"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="sm:col-span-12">
                        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                          <span className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 truncate">
                            <FileUp className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                            {nivel.archivo
                              ? `${nivel.archivo.name} (${Math.round(
                                  nivel.archivo.size / 1024
                                )} KB)`
                              : "Archivo PDF o imagen (opcional)..."}
                          </span>
                          {nivel.archivo && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.preventDefault();
                                handleUpdateNivel(nivel.id, { archivo: null });
                              }}
                              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                            >
                              Quitar archivo
                            </button>
                          )}
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={(ev) =>
                              handleUpdateNivel(nivel.id, {
                                archivo: ev.target.files?.[0] ?? null,
                              })
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-11 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Guardando obra...
                </>
              ) : (
                "Crear obra"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
