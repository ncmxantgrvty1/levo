"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  DEMO_UPDATED_EVENT,
  createDemoCliente,
  createDemoClienteContacto,
  deleteDemoCliente,
  deleteDemoClienteContacto,
  loadDemoState,
  updateDemoCliente,
  updateDemoClienteContacto,
} from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import {
  CLASIFICACION_CLIENTE_META,
  ESTADO_CLIENTE_META,
  type ClasificacionCliente,
  type Cliente,
  type ClienteContacto,
  type Elemento,
  type EstadoCliente,
  type PerfilUsuario,
  type Proyecto,
  type TipoDocumentoCliente,
  type TipoPersonaCliente,
} from "@/lib/types/levo";
import { calcularResumenAvance } from "@/lib/utils/avance";

interface ClientesClientProps {
  initialClientes: Cliente[];
  initialContactos: ClienteContacto[];
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

const ORIGENES_SUGERIDOS = [
  "directo",
  "referido",
  "licitacion",
  "web",
  "redes",
  "otro",
];

export function ClientesClient({
  initialClientes,
  initialContactos,
  proyectos,
  elementos,
  isDemoMode,
  userEmail,
  perfil,
}: ClientesClientProps) {
  const router = useRouter();
  const [clientes, setClientes] = useState<Cliente[]>(initialClientes);
  const [contactos, setContactos] =
    useState<ClienteContacto[]>(initialContactos);
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);

  const [search, setSearch] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoCliente | "todos">(
    "todos"
  );
  const [clasificacionFiltro, setClasificacionFiltro] = useState<
    ClasificacionCliente | "todos"
  >("todos");

  const [selectedClienteId, setSelectedClienteId] = useState<string | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Cliente | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario de Cliente
  const [tipoPersona, setTipoPersona] =
    useState<TipoPersonaCliente>("empresa");
  const [razonSocial, setRazonSocial] = useState("");
  const [nombreComercial, setNombreComercial] = useState("");
  const [tipoDocumento, setTipoDocumento] =
    useState<TipoDocumentoCliente>("RUC");
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [clasificacion, setClasificacion] =
    useState<ClasificacionCliente>("constructora");
  const [origen, setOrigen] = useState("directo");
  const [estado, setEstado] = useState<EstadoCliente>("activo");
  const [direccion, setDireccion] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [notas, setNotas] = useState("");

  // Formulario de Contacto dentro del drawer
  const [nuevoContactoNombre, setNuevoContactoNombre] = useState("");
  const [nuevoContactoCargo, setNuevoContactoCargo] = useState("");
  const [nuevoContactoTel, setNuevoContactoTel] = useState("");
  const [nuevoContactoEmail, setNuevoContactoEmail] = useState("");
  const [nuevoContactoPrincipal, setNuevoContactoPrincipal] = useState(false);
  const [savingContacto, setSavingContacto] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const sync = () => {
      const state = loadDemoState();
      setClientes(state.clientes);
      setContactos(state.clienteContactos);
      setProyectosList(state.proyectos);
      setElementosList(state.elementos);
    };

    sync();
    window.addEventListener(DEMO_UPDATED_EVENT, sync);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, sync);
  }, [isDemoMode]);

  const selectedCliente = useMemo(
    () => clientes.find((c) => c.id === selectedClienteId) ?? null,
    [clientes, selectedClienteId]
  );

  function getObrasCliente(cliente: Cliente): Proyecto[] {
    const cleanName = cliente.razon_social.trim().toLowerCase();
    return proyectosList.filter(
      (p) =>
        p.cliente_id === cliente.id ||
        (!p.cliente_id && p.cliente.trim().toLowerCase() === cleanName)
    );
  }

  function getContactosCliente(clienteId: string): ClienteContacto[] {
    return contactos
      .filter((cc) => cc.cliente_id === clienteId)
      .sort((a, b) => Number(b.es_principal) - Number(a.es_principal));
  }

  const stats = useMemo(() => {
    const activos = clientes.filter((c) => c.estado === "activo").length;
    const prospectos = clientes.filter((c) => c.estado === "prospecto").length;
    const obrasVinculadas = proyectosList.filter((p) =>
      Boolean(p.cliente_id)
    ).length;
    return {
      total: clientes.length,
      activos,
      prospectos,
      obrasVinculadas,
    };
  }, [clientes, proyectosList]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientes.filter((c) => {
      if (estadoFiltro !== "todos" && c.estado !== estadoFiltro) return false;
      if (
        clasificacionFiltro !== "todos" &&
        c.clasificacion !== clasificacionFiltro
      ) {
        return false;
      }
      if (q) {
        const hay = `${c.razon_social} ${c.nombre_comercial ?? ""} ${c.tipo_documento} ${c.numero_documento} ${c.email ?? ""} ${c.telefono ?? ""}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clientes, estadoFiltro, clasificacionFiltro, search]);

  function openCreateModal() {
    setEditingCliente(null);
    setTipoPersona("empresa");
    setRazonSocial("");
    setNombreComercial("");
    setTipoDocumento("RUC");
    setNumeroDocumento("");
    setClasificacion("constructora");
    setOrigen("directo");
    setEstado("activo");
    setDireccion("");
    setTelefono("");
    setEmail("");
    setNotas("");
    setErrorMsg(null);
    setModalOpen(true);
  }

  function openEditModal(c: Cliente) {
    setEditingCliente(c);
    setTipoPersona(c.tipo_persona);
    setRazonSocial(c.razon_social);
    setNombreComercial(c.nombre_comercial ?? "");
    setTipoDocumento(c.tipo_documento);
    setNumeroDocumento(c.numero_documento);
    setClasificacion(c.clasificacion);
    setOrigen(c.origen ?? "directo");
    setEstado(c.estado);
    setDireccion(c.direccion ?? "");
    setTelefono(c.telefono ?? "");
    setEmail(c.email ?? "");
    setNotas(c.notas ?? "");
    setErrorMsg(null);
    setModalOpen(true);
  }

  async function handleSaveCliente(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!razonSocial.trim() || !numeroDocumento.trim()) {
      setErrorMsg("Completa la razón social / nombre y el número de documento.");
      return;
    }

    const payload = {
      tipo_persona: tipoPersona,
      razon_social: razonSocial.trim(),
      nombre_comercial: nombreComercial.trim() || null,
      tipo_documento: tipoDocumento,
      numero_documento: numeroDocumento.trim(),
      clasificacion,
      origen: origen.trim() || "directo",
      estado,
      direccion: direccion.trim() || null,
      telefono: telefono.trim() || null,
      email: email.trim() || null,
      notas: notas.trim() || null,
    };

    setSaving(true);
    try {
      if (isDemoMode) {
        if (editingCliente) {
          const updated = updateDemoCliente(editingCliente.id, payload);
          if (updated) {
            setClientes((prev) =>
              prev.map((c) => (c.id === updated.id ? updated : c))
            );
          }
        } else {
          const created = createDemoCliente(payload);
          setClientes((prev) => [created, ...prev]);
          setSelectedClienteId(created.id);
        }
        setModalOpen(false);
        return;
      }

      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setErrorMsg("Supabase no está configurado.");
        return;
      }

      if (editingCliente) {
        const { data, error } = await supabase
          .from("clientes")
          .update(payload)
          .eq("id", editingCliente.id)
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo actualizar el cliente.");
          return;
        }
        const updated = data as Cliente;
        setClientes((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      } else {
        const { data, error } = await supabase
          .from("clientes")
          .insert(payload)
          .select()
          .single();

        if (error || !data) {
          setErrorMsg(error?.message || "No se pudo crear el cliente.");
          return;
        }
        const created = data as Cliente;
        setClientes((prev) => [created, ...prev]);
        setSelectedClienteId(created.id);
      }

      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeleteCliente() {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      if (isDemoMode) {
        deleteDemoCliente(confirmDelete.id);
      } else {
        const supabase = tryCreateBrowserClient();
        if (!supabase) return;
        const { error } = await supabase
          .from("clientes")
          .delete()
          .eq("id", confirmDelete.id);
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      }

      setClientes((prev) => prev.filter((c) => c.id !== confirmDelete.id));
      setContactos((prev) =>
        prev.filter((cc) => cc.cliente_id !== confirmDelete.id)
      );
      if (selectedClienteId === confirmDelete.id) {
        setSelectedClienteId(null);
      }
      setConfirmDelete(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddContacto(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCliente || !nuevoContactoNombre.trim()) return;

    const payload = {
      cliente_id: selectedCliente.id,
      nombre: nuevoContactoNombre.trim(),
      cargo: nuevoContactoCargo.trim() || null,
      telefono: nuevoContactoTel.trim() || null,
      email: nuevoContactoEmail.trim() || null,
      es_principal: nuevoContactoPrincipal,
    };

    setSavingContacto(true);
    try {
      if (isDemoMode) {
        const created = createDemoClienteContacto(payload);
        setContactos((prev) => {
          const base = payload.es_principal
            ? prev.map((cc) =>
                cc.cliente_id === selectedCliente.id
                  ? { ...cc, es_principal: false }
                  : cc
              )
            : prev;
          return [created, ...base];
        });
      } else {
        const supabase = tryCreateBrowserClient();
        if (!supabase) return;

        if (payload.es_principal) {
          await supabase
            .from("cliente_contactos")
            .update({ es_principal: false })
            .eq("cliente_id", selectedCliente.id);
        }

        const { data, error } = await supabase
          .from("cliente_contactos")
          .insert(payload)
          .select()
          .single();

        if (error || !data) return;
        const created = data as ClienteContacto;
        setContactos((prev) => {
          const base = payload.es_principal
            ? prev.map((cc) =>
                cc.cliente_id === selectedCliente.id
                  ? { ...cc, es_principal: false }
                  : cc
              )
            : prev;
          return [created, ...base];
        });
        router.refresh();
      }

      setNuevoContactoNombre("");
      setNuevoContactoCargo("");
      setNuevoContactoTel("");
      setNuevoContactoEmail("");
      setNuevoContactoPrincipal(false);
    } finally {
      setSavingContacto(false);
    }
  }

  async function handleSetContactoPrincipal(contacto: ClienteContacto) {
    if (contacto.es_principal) return;
    if (isDemoMode) {
      updateDemoClienteContacto(contacto.id, { es_principal: true });
      setContactos((prev) =>
        prev.map((cc) =>
          cc.cliente_id === contacto.cliente_id
            ? { ...cc, es_principal: cc.id === contacto.id }
            : cc
        )
      );
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    await supabase
      .from("cliente_contactos")
      .update({ es_principal: false })
      .eq("cliente_id", contacto.cliente_id);

    const { error } = await supabase
      .from("cliente_contactos")
      .update({ es_principal: true })
      .eq("id", contacto.id);

    if (!error) {
      setContactos((prev) =>
        prev.map((cc) =>
          cc.cliente_id === contacto.cliente_id
            ? { ...cc, es_principal: cc.id === contacto.id }
            : cc
        )
      );
      router.refresh();
    }
  }

  async function handleDeleteContacto(contactoId: string) {
    if (isDemoMode) {
      deleteDemoClienteContacto(contactoId);
      setContactos((prev) => prev.filter((cc) => cc.id !== contactoId));
      return;
    }

    const supabase = tryCreateBrowserClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("cliente_contactos")
      .delete()
      .eq("id", contactoId);
    if (!error) {
      setContactos((prev) => prev.filter((cc) => cc.id !== contactoId));
      router.refresh();
    }
  }

  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Clientes"
      subtitle="CRM especializado: empresas y personas, documentos fiscales, contactos e historial de obras"
    >
      <div className="space-y-5">
        {/* KPIs superiores */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total clientes
            </span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Activos
            </span>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.activos}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
              Prospectos
            </span>
            <p className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
              {stats.prospectos}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Obras vinculadas
            </span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.obrasVinculadas}
            </p>
          </div>
        </div>

        {/* Barra de filtros y creación */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar razón social, RUC/DNI, correo..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <select
                value={clasificacionFiltro}
                onChange={(e) =>
                  setClasificacionFiltro(
                    e.target.value as ClasificacionCliente | "todos"
                  )
                }
                aria-label="Filtrar por clasificación"
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todas las clasificaciones</option>
                {(
                  Object.keys(
                    CLASIFICACION_CLIENTE_META
                  ) as ClasificacionCliente[]
                ).map((k) => (
                  <option key={k} value={k}>
                    {CLASIFICACION_CLIENTE_META[k].label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              Nuevo cliente
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100 dark:border-slate-800">
            {(["todos", "activo", "prospecto", "inactivo"] as const).map(
              (est) => {
                const active = estadoFiltro === est;
                const count =
                  est === "todos"
                    ? clientes.length
                    : clientes.filter((c) => c.estado === est).length;
                return (
                  <button
                    key={est}
                    type="button"
                    onClick={() => setEstadoFiltro(est)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                      active
                        ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {est === "todos"
                      ? `Todos (${count})`
                      : `${ESTADO_CLIENTE_META[est].label} (${count})`}
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Listado de clientes */}
        {filtrados.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <Briefcase className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No hay clientes registrados con los filtros actuales.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Registrar primer cliente
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtrados.map((cliente) => {
              const estMeta = ESTADO_CLIENTE_META[cliente.estado];
              const clasMeta = CLASIFICACION_CLIENTE_META[cliente.clasificacion];
              const obras = getObrasCliente(cliente);
              const contactosCli = getContactosCliente(cliente.id);
              const principal = contactosCli[0] ?? null;

              return (
                <div
                  key={cliente.id}
                  onClick={() => setSelectedClienteId(cliente.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedClienteId(cliente.id);
                    }
                  }}
                  className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {cliente.tipo_documento}: {cliente.numero_documento}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                            {clasMeta.label}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate">
                          {cliente.razon_social}
                        </h3>
                        {cliente.nombre_comercial && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {cliente.nombre_comercial}
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${estMeta.badgeClass}`}
                      >
                        {estMeta.label}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {principal ? (
                        <p className="inline-flex items-center gap-1.5 truncate w-full">
                          <User className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                          <span className="truncate">
                            <strong>{principal.nombre}</strong>
                            {principal.cargo ? ` · ${principal.cargo}` : ""}
                          </span>
                        </p>
                      ) : cliente.email ? (
                        <p className="inline-flex items-center gap-1.5 truncate w-full">
                          <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{cliente.email}</span>
                        </p>
                      ) : null}

                      {cliente.telefono && (
                        <p className="inline-flex items-center gap-1.5 truncate w-full text-slate-500 dark:text-slate-400">
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>{cliente.telefono}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Building2 className="h-3.5 w-3.5" />
                      {obras.length} {obras.length === 1 ? "obra" : "obras"} ·{" "}
                      {contactosCli.length}{" "}
                      {contactosCli.length === 1 ? "contacto" : "contactos"}
                    </span>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                      Ver ficha →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Drawer de detalle de cliente */}
      {selectedCliente && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-slate-950/55 backdrop-blur-[1px]"
          onClick={() => setSelectedClienteId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[500px] max-h-[90vh] md:max-h-full bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-none md:rounded-l-2xl shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {selectedCliente.tipo_documento}:{" "}
                    {selectedCliente.numero_documento}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      ESTADO_CLIENTE_META[selectedCliente.estado].badgeClass
                    }`}
                  >
                    {ESTADO_CLIENTE_META[selectedCliente.estado].label}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 truncate">
                  {selectedCliente.razon_social}
                </h2>
                {selectedCliente.nombre_comercial && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedCliente.nombre_comercial} ·{" "}
                    {
                      CLASIFICACION_CLIENTE_META[selectedCliente.clasificacion]
                        .label
                    }
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedClienteId(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Acciones */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedCliente)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar cliente
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(selectedCliente)}
                  className="h-10 px-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>

              {/* Datos generales */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">Tipo / Origen</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 capitalize mt-0.5 block">
                    {selectedCliente.tipo_persona} ·{" "}
                    {selectedCliente.origen ?? "directo"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">Teléfono</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {selectedCliente.telefono || "—"}
                  </span>
                </div>
                <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-slate-400 block">Correo corporativo</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {selectedCliente.email || "—"}
                  </span>
                </div>
                {selectedCliente.direccion && (
                  <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      Dirección
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-100 mt-0.5 block">
                      {selectedCliente.direccion}
                    </span>
                  </div>
                )}
                {selectedCliente.notas && (
                  <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 block">Notas</span>
                    <span className="text-slate-700 dark:text-slate-200 mt-0.5 block">
                      {selectedCliente.notas}
                    </span>
                  </div>
                )}
              </div>

              {/* Contactos del cliente */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <UserPlus className="h-3.5 w-3.5 text-sky-500" />
                  Contactos ({getContactosCliente(selectedCliente.id).length})
                </h3>

                <div className="space-y-2">
                  {getContactosCliente(selectedCliente.id).map((cc) => (
                    <div
                      key={cc.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {cc.nombre}
                          </span>
                          {cc.es_principal && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                              <Star className="h-2.5 w-2.5 fill-current" />
                              Principal
                            </span>
                          )}
                        </div>
                        {cc.cargo && (
                          <p className="text-slate-500 dark:text-slate-400">
                            {cc.cargo}
                          </p>
                        )}
                        <p className="text-slate-600 dark:text-slate-300">
                          {[cc.telefono, cc.email].filter(Boolean).join(" · ") ||
                            "Sin datos de contacto"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!cc.es_principal && (
                          <button
                            type="button"
                            onClick={() => handleSetContactoPrincipal(cc)}
                            title="Marcar como contacto principal"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-white dark:hover:bg-slate-700"
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteContacto(cc.id)}
                          title="Eliminar contacto"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Agregar contacto rápido */}
                <form
                  onSubmit={handleAddContacto}
                  className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2"
                >
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Agregar contacto
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={nuevoContactoNombre}
                      onChange={(e) => setNuevoContactoNombre(e.target.value)}
                      placeholder="Nombre *"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={nuevoContactoCargo}
                      onChange={(e) => setNuevoContactoCargo(e.target.value)}
                      placeholder="Cargo (ej. Residente)"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={nuevoContactoTel}
                      onChange={(e) => setNuevoContactoTel(e.target.value)}
                      placeholder="Teléfono"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="email"
                      value={nuevoContactoEmail}
                      onChange={(e) => setNuevoContactoEmail(e.target.value)}
                      placeholder="Correo"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nuevoContactoPrincipal}
                        onChange={(e) =>
                          setNuevoContactoPrincipal(e.target.checked)
                        }
                        className="rounded border-slate-300"
                      />
                      Contacto principal
                    </label>
                    <button
                      type="submit"
                      disabled={savingContacto}
                      className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {savingContacto && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Agregar
                    </button>
                  </div>
                </form>
              </div>

              {/* Historial de obras relacionadas */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                  Obras relacionadas ({getObrasCliente(selectedCliente).length})
                </h3>

                {getObrasCliente(selectedCliente).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Este cliente aún no tiene obras vinculadas.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {getObrasCliente(selectedCliente).map((obra) => {
                      const elemsObra = elementosList.filter(
                        (el) => el.proyecto_id === obra.id
                      );
                      const res = calcularResumenAvance(elemsObra);
                      return (
                        <Link
                          key={obra.id}
                          href={`/obras/${obra.id}`}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-sky-400 flex items-center justify-between gap-2 text-xs transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] font-bold text-slate-500">
                              {obra.codigo}
                            </span>
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {obra.nombre}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {res.total} elementos · {res.avancePonderadoPct}%
                              ponderado
                            </p>
                          </div>
                          <ArrowUpRight className="h-4 w-4 text-sky-500 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Cliente */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingCliente ? "Editar cliente" : "Nuevo cliente"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Registro fiscal y comercial en cartera
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveCliente}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de persona *
                  </label>
                  <select
                    value={tipoPersona}
                    onChange={(e) => {
                      const val = e.target.value as TipoPersonaCliente;
                      setTipoPersona(val);
                      if (val === "empresa" && tipoDocumento === "DNI") {
                        setTipoDocumento("RUC");
                      } else if (val === "persona" && tipoDocumento === "RUC") {
                        setTipoDocumento("DNI");
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="empresa">Empresa (Persona Jurídica)</option>
                    <option value="persona">Persona Natural</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Estado *
                  </label>
                  <select
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as EstadoCliente)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="activo">Activo</option>
                    <option value="prospecto">Prospecto</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de documento *
                  </label>
                  <select
                    value={tipoDocumento}
                    onChange={(e) =>
                      setTipoDocumento(e.target.value as TipoDocumentoCliente)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="RUC">RUC</option>
                    <option value="DNI">DNI</option>
                    <option value="CE">CE (Carné de Extranjería)</option>
                    <option value="PASAPORTE">Pasaporte</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Número de documento *
                  </label>
                  <input
                    type="text"
                    required
                    value={numeroDocumento}
                    onChange={(e) => setNumeroDocumento(e.target.value)}
                    placeholder={
                      tipoDocumento === "RUC" ? "20541289731" : "43891024"
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Razón social / Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    placeholder="Inmobiliaria Mirador S.A."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre comercial
                  </label>
                  <input
                    type="text"
                    value={nombreComercial}
                    onChange={(e) => setNombreComercial(e.target.value)}
                    placeholder="Opcional"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Clasificación *
                  </label>
                  <select
                    value={clasificacion}
                    onChange={(e) =>
                      setClasificacion(e.target.value as ClasificacionCliente)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {(
                      Object.keys(
                        CLASIFICACION_CLIENTE_META
                      ) as ClasificacionCliente[]
                    ).map((k) => (
                      <option key={k} value={k}>
                        {CLASIFICACION_CLIENTE_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Origen
                  </label>
                  <input
                    type="text"
                    list="clientes-origenes"
                    value={origen}
                    onChange={(e) => setOrigen(e.target.value)}
                    placeholder="directo, referido, licitación..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="clientes-origenes">
                    {ORIGENES_SUGERIDOS.map((o) => (
                      <option key={o} value={o} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="+51 1 422-8900"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Correo
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="proyectos@empresa.pe"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Dirección fiscal / oficina
                  </label>
                  <input
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Av. Pardo y Aliaga 640, San Isidro"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Notas comerciales / técnicas
                  </label>
                  <textarea
                    rows={2}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Condiciones de facturación, requerimientos de obra..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {editingCliente ? "Guardar cambios" : "Registrar cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminación */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => !saving && setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Eliminar cliente
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  ¿Confirmas eliminar a{" "}
                  <strong>{confirmDelete.razon_social}</strong>? Las obras
                  vinculadas conservarán su nombre de cliente en texto sin
                  perderse.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDelete(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmDeleteCliente}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
