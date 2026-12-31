"use client";

import React, { useMemo, useState } from "react";
import { Building, Building2, Layers, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  addDemoDepartamentoToNivel,
  createPlano as createDemoPlano,
  createProyecto as createDemoProyecto,
  setDemoDepartamentoTipologia,
  setDemoFechaEntregaDefault,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { createPlaceholderPlanoUrl } from "@/lib/supabase/storage";
import {
  TIPOLOGIAS_SUGERIDAS,
  inferTipologiaDepartamento,
  type Cliente,
  type EstadoProyecto,
  type Proyecto,
} from "@/lib/types/levo";

interface NuevaObraModalProps {
  isOpen: boolean;
  isDemoMode: boolean;
  clientes?: Cliente[];
  existingCount?: number;
  onClose: () => void;
  onCreated: (proyecto: Proyecto) => void;
}

interface DeptoDraft {
  id: string;
  nombre: string;
  tipologia: string;
}

interface NivelInicialDraft {
  id: string;
  piso: string;
  departamentos: DeptoDraft[];
}

const ESTADO_PROYECTO_OPCIONES: Array<{
  value: EstadoProyecto;
  label: string;
}> = [
  { value: "planificacion", label: "Planificación" },
  { value: "en_ejecucion", label: "En ejecución" },
  { value: "pausado", label: "Pausada" },
  { value: "completado", label: "Finalizada" },
];

function createEmptyDepto(index: number, seed: number): DeptoDraft {
  return {
    id: `dep-${seed}-${index}`,
    nombre: "",
    tipologia: "",
  };
}

function createEmptyNivel(index: number): NivelInicialDraft {
  const num = index + 1;
  const padded = String(num).padStart(2, "0");
  return {
    id: `nivel-${Date.now()}-${index}`,
    piso: `Piso ${padded}`,
    departamentos: [],
  };
}

export function NuevaObraModal({
  isOpen,
  isDemoMode,
  clientes = [],
  existingCount = 0,
  onClose,
  onCreated,
}: NuevaObraModalProps) {
  const year = new Date().getFullYear();
  const autoCodigo = useMemo(() => {
    const seq = String(existingCount + 1).padStart(2, "0");
    return `OBR-${year}-${seq}`;
  }, [existingCount, year]);

  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [clienteId, setClienteId] = useState<string>("");
  const [clienteCustom, setClienteCustom] = useState("");
  const [useCustomCliente, setUseCustomCliente] = useState(
    clientes.length === 0
  );
  const [estado, setEstado] = useState<EstadoProyecto>("en_ejecucion");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaEntrega, setFechaEntrega] = useState("");
  const [aplicarFechaATodos, setAplicarFechaATodos] = useState(false);

  const [niveles, setNiveles] = useState<NivelInicialDraft[]>([
    createEmptyNivel(0),
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedCrmCliente = clientes.find((c) => c.id === clienteId) ?? null;
  const resolvedClienteNombre = useCustomCliente
    ? clienteCustom.trim()
    : selectedCrmCliente?.razon_social ?? "";

  function resetForm() {
    setNombre("");
    setUbicacion("");
    setClienteId("");
    setClienteCustom("");
    setUseCustomCliente(clientes.length === 0);
    setEstado("en_ejecucion");
    setFechaInicio("");
    setFechaEntrega("");
    setAplicarFechaATodos(false);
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

  function handleUpdateNivel(id: string, patch: Partial<NivelInicialDraft>) {
    setNiveles((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
    );
  }

  function handleAddDeptoToNivel(nivelId: string) {
    setNiveles((prev) =>
      prev.map((n) =>
        n.id === nivelId
          ? {
              ...n,
              departamentos: [
                ...n.departamentos,
                createEmptyDepto(n.departamentos.length, Date.now()),
              ],
            }
          : n
      )
    );
  }

  function handleUpdateDeptoInNivel(
    nivelId: string,
    depId: string,
    patch: Partial<DeptoDraft>
  ) {
    setNiveles((prev) =>
      prev.map((n) =>
        n.id === nivelId
          ? {
              ...n,
              departamentos: n.departamentos.map((d) =>
                d.id === depId ? { ...d, ...patch } : d
              ),
            }
          : n
      )
    );
  }

  function handleRemoveDeptoFromNivel(nivelId: string, depId: string) {
    setNiveles((prev) =>
      prev.map((n) =>
        n.id === nivelId
          ? {
              ...n,
              departamentos: n.departamentos.filter((d) => d.id !== depId),
            }
          : n
      )
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!resolvedClienteNombre) {
      setError("Selecciona o ingresa el cliente de la obra.");
      return;
    }

    if (isDemoMode) {
      setSubmitting(true);
      try {
        const nuevoProyecto = createDemoProyecto({
          codigo: autoCodigo,
          nombre,
          ubicacion,
          cliente: resolvedClienteNombre,
          cliente_id: useCustomCliente ? null : clienteId || null,
          estado,
          fecha_inicio: fechaInicio || null,
          fecha_entrega_estimada: fechaEntrega || null,
        });

        if (aplicarFechaATodos && fechaEntrega) {
          setDemoFechaEntregaDefault(nuevoProyecto.id, fechaEntrega);
        }

        const nivelesValidos = niveles.filter((n) => n.piso.trim() !== "");
        for (const nivel of nivelesValidos) {
          const pisoClean = nivel.piso.trim();
          const nombreClean = `Planta ${pisoClean}`;

          createDemoPlano({
            proyecto_id: nuevoProyecto.id,
            nombre: nombreClean,
            piso: pisoClean,
            zona: "General",
            archivo_url: createPlaceholderPlanoUrl(pisoClean, nombreClean),
            archivo_tipo: "imagen",
            ancho_px: 1200,
            alto_px: 760,
          });

          for (const dep of nivel.departamentos) {
            const depClean = dep.nombre.trim();
            if (!depClean) continue;
            addDemoDepartamentoToNivel(nuevoProyecto.id, pisoClean, depClean);
            const tipClean =
              dep.tipologia.trim() || inferTipologiaDepartamento(depClean);
            setDemoDepartamentoTipologia(nuevoProyecto.id, depClean, tipClean);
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
          codigo: autoCodigo,
          nombre: nombre.trim(),
          ubicacion: ubicacion.trim(),
          cliente: resolvedClienteNombre,
          cliente_id: useCustomCliente ? null : clienteId || null,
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
        const planosPayload = nivelesValidos.map((nivel) => {
          const planoId = crypto.randomUUID();
          const pisoClean = nivel.piso.trim();
          const nombreClean = `Planta ${pisoClean}`;
          return {
            id: planoId,
            proyecto_id: nuevoProyecto.id,
            nombre: nombreClean,
            piso: pisoClean,
            zona: "General",
            archivo_url: createPlaceholderPlanoUrl(pisoClean, nombreClean),
            archivo_tipo: "imagen" as const,
            ancho_px: 1200,
            alto_px: 760,
          };
        });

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
                Registra el proyecto y define sus niveles y departamentos iniciales.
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
                Código (asignado automáticamente)
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={autoCodigo}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 text-sm font-semibold text-slate-500 dark:text-slate-400 cursor-not-allowed tabular-nums"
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
                Cliente (CRM) *
              </label>
              {clientes.length > 0 && !useCustomCliente ? (
                <select
                  required
                  value={clienteId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "__custom__") {
                      setUseCustomCliente(true);
                      setClienteId("");
                    } else {
                      setClienteId(val);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">Seleccionar cliente...</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razon_social} ({c.tipo_documento}: {c.numero_documento})
                    </option>
                  ))}
                  <option value="__custom__">+ Escribir cliente nuevo...</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={clienteCustom}
                    onChange={(e) => setClienteCustom(e.target.value)}
                    placeholder="Constructora Horizonte SAC"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {clientes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomCliente(false);
                        setClienteCustom("");
                      }}
                      className="px-2.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      CRM
                    </button>
                  )}
                </div>
              )}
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

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fecha de entrega estimada (opcional)
              </label>
              <input
                type="date"
                value={fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {fechaEntrega && (
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={aplicarFechaATodos}
                    onChange={(e) => setAplicarFechaATodos(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                  />
                  <span>Aplicar a todos los elementos de esta obra</span>
                </label>
              )}
            </div>
          </div>

          {/* Sección multi-nivel simplificada */}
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
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5"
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

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                        Nombre del nivel *
                      </label>
                      <input
                        type="text"
                        required
                        value={nivel.piso}
                        onChange={(e) =>
                          handleUpdateNivel(nivel.id, { piso: e.target.value })
                        }
                        placeholder="Ej. Piso 01, Azotea, Sótano 01"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    {/* Departamentos / ambientes iniciales del nivel */}
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                          <Building className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                          Departamentos / ambientes ({nivel.departamentos.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddDeptoToNivel(nivel.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-dashed border-sky-400 dark:border-sky-600 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-[11px] font-semibold"
                        >
                          <Plus className="h-3 w-3" />
                          Departamento
                        </button>
                      </div>

                      {nivel.departamentos.length > 0 && (
                        <div className="space-y-1.5">
                          {nivel.departamentos.map((dep) => (
                            <div
                              key={dep.id}
                              className="grid grid-cols-12 gap-1.5 items-center"
                            >
                              <input
                                type="text"
                                value={dep.nombre}
                                onChange={(e) =>
                                  handleUpdateDeptoInNivel(nivel.id, dep.id, {
                                    nombre: e.target.value,
                                  })
                                }
                                placeholder="Nombre (ej. Dpto. 101)"
                                className="col-span-6 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <input
                                type="text"
                                list="nueva-obra-tipologias"
                                value={dep.tipologia}
                                onChange={(e) =>
                                  handleUpdateDeptoInNivel(nivel.id, dep.id, {
                                    tipologia: e.target.value,
                                  })
                                }
                                placeholder={`Tipología (${inferTipologiaDepartamento(
                                  dep.nombre || "Dpto. 101"
                                )})`}
                                className="col-span-5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                aria-label="Quitar departamento"
                                onClick={() =>
                                  handleRemoveDeptoFromNivel(nivel.id, dep.id)
                                }
                                className="col-span-1 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <datalist id="nueva-obra-tipologias">
            {TIPOLOGIAS_SUGERIDAS.map((tip) => (
              <option key={tip} value={tip} />
            ))}
          </datalist>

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
