"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { getRolLabel, normalizeRol, type LevoRol } from "@/lib/auth/roles";
import {
  DEMO_UPDATED_EVENT,
  createDemoUsuario,
  loadDemoState,
  updateDemoEmpresa,
  updateDemoUsuarioRol,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import type {
  EmpresaInfo,
  EmpresaUsuarioPerfil,
  PerfilUsuario,
} from "@/lib/types/levo";

interface AdministracionClientProps {
  initialEmpresa: EmpresaInfo | null;
  initialUsuarios: EmpresaUsuarioPerfil[];
  counts: {
    obras: number;
    obrasActivas: number;
    elementos: number;
    planos: number;
    incidenciasAbiertas: number;
  };
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

type AdminTab = "empresa" | "usuarios" | "suscripcion";

const ROLES_OPCIONES: { value: LevoRol; label: string }[] = [
  { value: "propietario", label: "Propietario" },
  { value: "administrador", label: "Administrador" },
  { value: "gerencia", label: "Gerencia" },
  { value: "supervisor", label: "Supervisor" },
];

export function AdministracionClient({
  initialEmpresa,
  initialUsuarios,
  counts,
  isDemoMode,
  userEmail,
  perfil,
}: AdministracionClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("empresa");

  const [empresa, setEmpresa] = useState<EmpresaInfo | null>(initialEmpresa);
  const [usuarios, setUsuarios] =
    useState<EmpresaUsuarioPerfil[]>(initialUsuarios);

  // Form Empresa
  const [nombre, setNombre] = useState(initialEmpresa?.nombre ?? "");
  const [ruc, setRuc] = useState(initialEmpresa?.ruc ?? "");
  const [direccion, setDireccion] = useState(initialEmpresa?.direccion ?? "");
  const [telefono, setTelefono] = useState(initialEmpresa?.telefono ?? "");
  const [emailContacto, setEmailContacto] = useState(
    initialEmpresa?.email_contacto ?? ""
  );
  const [savingEmpresa, setSavingEmpresa] = useState(false);
  const [empresaMsg, setEmpresaMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Modal Invitar/Crear Usuario
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newNombre, setNewNombre] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRol, setNewRol] = useState<LevoRol>("gerencia");
  const [newPassword, setNewPassword] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [userFeedback, setUserFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  useEffect(() => {
    if (!isDemoMode) return;

    const sync = () => {
      const state = loadDemoState();
      setEmpresa(state.empresaDemo);
      setUsuarios(state.usuariosDemo);
      setNombre(state.empresaDemo.nombre);
      setRuc(state.empresaDemo.ruc ?? "");
      setDireccion(state.empresaDemo.direccion ?? "");
      setTelefono(state.empresaDemo.telefono ?? "");
      setEmailContacto(state.empresaDemo.email_contacto ?? "");
    };

    sync();
    window.addEventListener(DEMO_UPDATED_EVENT, sync);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, sync);
  }, [isDemoMode]);

  async function handleSaveEmpresa(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      setEmpresaMsg({
        type: "err",
        text: "El nombre de la empresa es obligatorio.",
      });
      return;
    }

    setSavingEmpresa(true);
    setEmpresaMsg(null);

    try {
      if (isDemoMode) {
        const updated = updateDemoEmpresa({
          nombre: nombre.trim(),
          ruc: ruc.trim() || null,
          direccion: direccion.trim() || null,
          telefono: telefono.trim() || null,
          email_contacto: emailContacto.trim() || null,
        });
        setEmpresa(updated);
        setEmpresaMsg({
          type: "ok",
          text: "Datos de empresa actualizados (Modo Demo local).",
        });
        return;
      }

      if (!empresa?.id) {
        setEmpresaMsg({
          type: "err",
          text: "No se encontró el identificador de la empresa.",
        });
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setEmpresaMsg({
          type: "err",
          text: "Cliente Supabase no disponible.",
        });
        return;
      }

      const { data, error } = await supabase
        .from("empresas")
        .update({
          nombre: nombre.trim(),
          ruc: ruc.trim() || null,
          direccion: direccion.trim() || null,
          telefono: telefono.trim() || null,
          email_contacto: emailContacto.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", empresa.id)
        .select("*")
        .single();

      if (error || !data) {
        setEmpresaMsg({
          type: "err",
          text: error?.message ?? "No se pudo actualizar la empresa.",
        });
        return;
      }

      setEmpresa(data as EmpresaInfo);
      setEmpresaMsg({
        type: "ok",
        text: "Configuración de empresa guardada correctamente.",
      });
      router.refresh();
    } finally {
      setSavingEmpresa(false);
    }
  }

  async function handleRoleChange(userId: string, rol: LevoRol) {
    setUpdatingRoleId(userId);
    setUserFeedback(null);

    try {
      if (isDemoMode) {
        const updated = updateDemoUsuarioRol(userId, rol);
        if (updated) {
          setUsuarios((prev) =>
            prev.map((u) => (u.id === userId ? updated : u))
          );
          setUserFeedback({
            type: "ok",
            text: `Rol actualizado a ${getRolLabel(rol)} (Modo Demo).`,
          });
        }
        return;
      }

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, rol }),
      });

      const payload = (await res.json()) as {
        usuario?: EmpresaUsuarioPerfil;
        error?: string;
      };

      if (!res.ok || !payload.usuario) {
        setUserFeedback({
          type: "err",
          text: payload.error ?? "No se pudo actualizar el rol.",
        });
        return;
      }

      setUsuarios((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, rol: payload.usuario!.rol } : u
        )
      );
      setUserFeedback({
        type: "ok",
        text: `Rol actualizado a ${getRolLabel(rol)}.`,
      });
      router.refresh();
    } finally {
      setUpdatingRoleId(null);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUserFeedback(null);

    if (!newNombre.trim() || !newEmail.trim()) {
      setUserFeedback({
        type: "err",
        text: "Nombre completo y correo son obligatorios.",
      });
      return;
    }

    setSavingUser(true);
    try {
      if (isDemoMode) {
        const created = createDemoUsuario({
          nombre_completo: newNombre.trim(),
          email: newEmail.trim(),
          rol: newRol,
        });
        setUsuarios((prev) => [created, ...prev]);
        setNewNombre("");
        setNewEmail("");
        setNewPassword("");
        setNewRol("gerencia");
        setUserModalOpen(false);
        setUserFeedback({
          type: "ok",
          text: "Usuario agregado al directorio (Modo Demo local).",
        });
        return;
      }

      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre_completo: newNombre.trim(),
          email: newEmail.trim(),
          rol: newRol,
          password: newPassword.trim() || undefined,
        }),
      });

      const payload = (await res.json()) as {
        usuario?: EmpresaUsuarioPerfil;
        error?: string;
      };

      if (!res.ok || !payload.usuario) {
        setUserFeedback({
          type: "err",
          text: payload.error ?? "No se pudo registrar el usuario.",
        });
        return;
      }

      setUsuarios((prev) => [...prev, payload.usuario!]);
      setNewNombre("");
      setNewEmail("");
      setNewPassword("");
      setNewRol("gerencia");
      setUserModalOpen(false);
      setUserFeedback({
        type: "ok",
        text: "Usuario creado / invitado correctamente.",
      });
      router.refresh();
    } finally {
      setSavingUser(false);
    }
  }

  const planLabel = empresa?.plan?.trim() || "Profesional";

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Administración"
      subtitle="Configuración de empresa, usuarios, roles y suscripción"
    >
      <div className="space-y-4">
        {/* Pestañas */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            {
              key: "empresa" as const,
              label: "Empresa",
              icon: Building2,
            },
            {
              key: "usuarios" as const,
              label: "Usuarios y Roles",
              icon: Users,
              count: usuarios.length,
            },
            {
              key: "suscripcion" as const,
              label: "Suscripción",
              icon: CreditCard,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-900 dark:bg-sky-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Empresa */}
        {activeTab === "empresa" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs max-w-3xl">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Datos de la Empresa
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Información corporativa usada en reportes gerenciales y
                cabeceras de proyecto
              </p>
            </div>

            {empresaMsg && (
              <div
                className={`mb-4 rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                  empresaMsg.type === "ok"
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                }`}
              >
                {empresaMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveEmpresa} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Razón Social / Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    RUC
                  </label>
                  <input
                    type="text"
                    value={ruc}
                    onChange={(e) => setRuc(e.target.value)}
                    placeholder="20XXXXXXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Dirección
                  </label>
                  <input
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Av. / Calle, distrito, ciudad"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="+51 999 999 999"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Correo de contacto
                  </label>
                  <input
                    type="email"
                    value={emailContacto}
                    onChange={(e) => setEmailContacto(e.target.value)}
                    placeholder="contacto@empresa.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingEmpresa}
                  className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-60"
                >
                  {savingEmpresa ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Guardar cambios
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Tab 2: Usuarios y Roles */}
        {activeTab === "usuarios" && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Usuarios y Matriz de Roles
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Administra los accesos de tu organización en LEVO
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserFeedback(null);
                  setUserModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
              >
                <Plus className="h-3.5 w-3.5" />
                Invitar / Crear usuario
              </button>
            </div>

            {userFeedback && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                  userFeedback.type === "ok"
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                }`}
              >
                {userFeedback.text}
              </div>
            )}

            {usuarios.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No hay usuarios registrados en la empresa.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {usuarios.map((u) => {
                  const normalized = normalizeRol(u.rol, false);
                  const isCurrent = perfil?.id === u.id;
                  return (
                    <div
                      key={u.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {u.nombre_completo || "Usuario"}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              Tú
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {u.email ? `${u.email} · ` : ""}
                          {u.created_at
                            ? `Desde ${new Date(u.created_at).toLocaleDateString("es-PE", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}`
                            : "Activo"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {updatingRoleId === u.id && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                        )}
                        <select
                          value={normalized}
                          disabled={updatingRoleId === u.id}
                          onChange={(e) =>
                            handleRoleChange(u.id, e.target.value as LevoRol)
                          }
                          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          {ROLES_OPCIONES.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Suscripción */}
        {activeTab === "suscripcion" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Plan Actual
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {planLabel}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Incluye gestión multi-obra, planos interactivos con IA, control
                de incidencias, reportes CSV/PDF y trazabilidad de cuadrillas.
              </p>
              <div className="pt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Suscripción activa</span>
              </div>
            </section>

            <section className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Resumen de Uso de la Cuenta
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Obras Activas
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {counts.obrasActivas}
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    de {counts.obras} totales
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Usuarios
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {usuarios.length}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    perfiles activos
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Elementos
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {counts.elementos}
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    en {counts.planos} planos
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Incidencias Abiertas
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {counts.incidenciasAbiertas}
                  </p>
                  <p className="text-[11px] text-slate-400">en seguimiento</p>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Modal Crear / Invitar Usuario */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Invitar o Crear Usuario
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={newNombre}
                  onChange={(e) => setNewNombre(e.target.value)}
                  placeholder="Ej. Carlos Mendoza"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="carlos@empresa.com"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rol asignado *
                </label>
                <select
                  value={newRol}
                  onChange={(e) => setNewRol(e.target.value as LevoRol)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {ROLES_OPCIONES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {!isDemoMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Contraseña temporal (opcional)
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Si la dejas vacía, se enviará invitación por correo"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {savingUser && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Registrar usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
