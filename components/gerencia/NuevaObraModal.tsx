"use client";

import React, { useState } from "react";
import { Building2, FileUp, Layers, Loader2, X } from "lucide-react";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { uploadPlanoArchivo } from "@/lib/supabase/storage";
import type { EstadoProyecto, Proyecto } from "@/lib/types/levo";

interface NuevaObraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (proyecto: Proyecto) => void;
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

export function NuevaObraModal({
  isOpen,
  onClose,
  onCreated,
}: NuevaObraModalProps) {
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [cliente, setCliente] = useState("");
  const [estado, setEstado] = useState<EstadoProyecto>("en_ejecucion");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaEntrega, setFechaEntrega] = useState("");

  // Sección opcional de plano inicial
  const [incluirPlano, setIncluirPlano] = useState(false);
  const [planoNombre, setPlanoNombre] = useState("");
  const [planoPiso, setPlanoPiso] = useState("Piso 01");
  const [planoZona, setPlanoZona] = useState("General");
  const [planoArchivo, setPlanoArchivo] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function resetForm() {
    setCodigo("");
    setNombre("");
    setUbicacion("");
    setCliente("");
    setEstado("en_ejecucion");
    setFechaInicio("");
    setFechaEntrega("");
    setIncluirPlano(false);
    setPlanoNombre("");
    setPlanoPiso("Piso 01");
    setPlanoZona("General");
    setPlanoArchivo(null);
    setError(null);
  }

  function handleClose() {
    if (submitting) return;
    resetForm();
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (incluirPlano && !planoArchivo) {
      setError(
        "Adjunta un archivo PDF o imagen para crear el plano inicial, o desmarca la sección opcional."
      );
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

      if (incluirPlano && planoArchivo) {
        const planoId = crypto.randomUUID();
        const { publicUrl, archivoTipo } = await uploadPlanoArchivo(supabase, {
          proyectoId: nuevoProyecto.id,
          planoId,
          file: planoArchivo,
        });

        const pisoClean = planoPiso.trim() || "Piso 01";
        const { error: planoError } = await supabase.from("planos").insert({
          id: planoId,
          proyecto_id: nuevoProyecto.id,
          nombre: planoNombre.trim() || `Planta ${pisoClean}`,
          piso: pisoClean,
          zona: planoZona.trim() || "General",
          archivo_url: publicUrl,
          archivo_tipo: archivoTipo,
        });

        if (planoError) {
          setError(
            `Obra creada (${nuevoProyecto.codigo}), pero falló el registro del plano inicial: ${planoError.message}`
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Nueva obra</h3>
              <p className="text-xs text-slate-500">
                Registra un proyecto en Supabase y opcionalmente su plano inicial.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Código *
              </label>
              <input
                type="text"
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="OBR-2026-04"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estado *
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoProyecto)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {ESTADO_PROYECTO_OPCIONES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre de la obra *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Edificio Mirador Sur"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ubicación *
              </label>
              <input
                type="text"
                required
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                placeholder="Av. República de Panamá 450"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cliente *
              </label>
              <input
                type="text"
                required
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                placeholder="Constructora Horizonte SAC"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fecha de inicio (opcional)
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fecha de entrega estimada (opcional)
              </label>
              <input
                type="date"
                value={fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Sección opcional: plano inicial */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={incluirPlano}
                onChange={(e) => setIncluirPlano(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Layers className="h-3.5 w-3.5 text-sky-600" />
                Agregar plano inicial (opcional)
              </span>
            </label>

            {incluirPlano && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Nombre del plano
                  </label>
                  <input
                    type="text"
                    value={planoNombre}
                    onChange={(e) => setPlanoNombre(e.target.value)}
                    placeholder="Planta Piso 01 - Carpintería Aluminio"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Piso
                  </label>
                  <input
                    type="text"
                    value={planoPiso}
                    onChange={(e) => setPlanoPiso(e.target.value)}
                    placeholder="Piso 01"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Zona
                  </label>
                  <input
                    type="text"
                    value={planoZona}
                    onChange={(e) => setPlanoZona(e.target.value)}
                    placeholder="General"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Archivo PDF o imagen (bucket planos-pdf) *
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-white hover:bg-slate-50 cursor-pointer">
                    <span className="inline-flex items-center gap-2 text-xs text-slate-700 truncate">
                      <FileUp className="h-4 w-4 text-sky-600 shrink-0" />
                      {planoArchivo
                        ? `${planoArchivo.name} (${Math.round(
                            planoArchivo.size / 1024
                          )} KB)`
                        : "Seleccionar PDF, PNG, JPG o WEBP..."}
                    </span>
                    {planoArchivo && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.preventDefault();
                          setPlanoArchivo(null);
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline shrink-0"
                      >
                        Quitar
                      </button>
                    )}
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(ev) =>
                        setPlanoArchivo(ev.target.files?.[0] ?? null)
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="flex-1 h-11 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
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
