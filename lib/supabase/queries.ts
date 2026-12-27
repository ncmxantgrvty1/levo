import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MOCK_ASIGNACIONES_PERSONAL,
  MOCK_CLIENTES,
  MOCK_CLIENTE_CONTACTOS,
  MOCK_ELEMENTOS,
  MOCK_EMPRESA_DEMO,
  MOCK_HISTORIAL,
  MOCK_INCIDENCIAS,
  MOCK_PERSONAL,
  MOCK_PLANOS,
  MOCK_PLANOS_VERSIONES,
  MOCK_PROYECTOS,
  MOCK_USUARIOS_DEMO,
} from "@/lib/data/mock-data";
import { tryCreateServerClient } from "@/lib/supabase/server";
import type {
  AsignacionPersonal,
  Cliente,
  ClienteContacto,
  Elemento,
  EmpresaInfo,
  EmpresaUsuarioPerfil,
  HistorialElemento,
  Incidencia,
  PerfilDisponible,
  PerfilUsuario,
  Personal,
  Plano,
  PlanoVersion,
  Proyecto,
} from "@/lib/types/levo";

export interface DashboardDataResult {
  proyectos: Proyecto[];
  planos: Plano[];
  planosVersiones: PlanoVersion[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes: Cliente[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  incidencias: Incidencia[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface ObraDetailResult {
  proyecto: Proyecto | null;
  planos: Plano[];
  planosVersiones: PlanoVersion[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes: Cliente[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  incidencias: Incidencia[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface AdministracionDataResult {
  empresa: EmpresaInfo | null;
  usuarios: EmpresaUsuarioPerfil[];
  counts: {
    obras: number;
    obrasActivas: number;
    elementos: number;
    planos: number;
    incidenciasAbiertas: number;
  };
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface ActividadesDataResult {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface ClientesDataResult {
  clientes: Cliente[];
  contactos: ClienteContacto[];
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface EquipoDataResult {
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  perfilesDisponibles: PerfilDisponible[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

async function fetchUserPerfil(
  supabase: SupabaseClient,
  userId: string
): Promise<PerfilUsuario | null> {
  try {
    let { data: perfil, error } = await supabase
      .from("perfiles")
      .select(
        "id, nombre_completo, rol, empresas ( id, nombre, plan, ruc, direccion, telefono, email_contacto )"
      )
      .eq("id", userId)
      .single();

    if (error) {
      const fallbackRes = await supabase
        .from("perfiles")
        .select(
          "id, nombre_completo, rol, empresas ( id, nombre, plan, direccion, telefono, email_contacto )"
        )
        .eq("id", userId)
        .single();
      perfil = fallbackRes.data as typeof perfil;
      error = fallbackRes.error;
    }

    if (error || !perfil) {
      return null;
    }

    const row = perfil as {
      id?: string;
      nombre_completo?: string | null;
      rol?: string | null;
      empresas?:
        | {
            id?: string;
            nombre?: string | null;
            plan?: string | null;
            ruc?: string | null;
            direccion?: string | null;
            telefono?: string | null;
            email_contacto?: string | null;
          }
        | Array<{
            id?: string;
            nombre?: string | null;
            plan?: string | null;
            ruc?: string | null;
            direccion?: string | null;
            telefono?: string | null;
            email_contacto?: string | null;
          }>
        | null;
    };

    const rawEmpresa = Array.isArray(row.empresas)
      ? row.empresas[0]
      : row.empresas;

    return {
      id: row.id ?? userId,
      nombre_completo: row.nombre_completo ?? null,
      rol: row.rol ?? null,
      empresa:
        rawEmpresa && rawEmpresa.id && rawEmpresa.nombre
          ? {
              id: rawEmpresa.id,
              nombre: rawEmpresa.nombre,
              plan: rawEmpresa.plan ?? null,
              ruc: rawEmpresa.ruc ?? null,
              direccion: rawEmpresa.direccion ?? null,
              telefono: rawEmpresa.telefono ?? null,
              email_contacto: rawEmpresa.email_contacto ?? null,
            }
          : null,
    };
  } catch {
    return null;
  }
}

function getDemoDashboardFallback(): DashboardDataResult {
  return {
    proyectos: MOCK_PROYECTOS,
    planos: MOCK_PLANOS,
    planosVersiones: MOCK_PLANOS_VERSIONES,
    elementos: MOCK_ELEMENTOS,
    historial: MOCK_HISTORIAL,
    clientes: MOCK_CLIENTES,
    personal: MOCK_PERSONAL,
    asignaciones: MOCK_ASIGNACIONES_PERSONAL,
    incidencias: MOCK_INCIDENCIAS,
    isDemoMode: true,
    userEmail: null,
    perfil: null,
  };
}

function getDemoObraFallback(proyectoId: string): ObraDetailResult {
  const proyecto =
    MOCK_PROYECTOS.find((p) => p.id === proyectoId) ?? MOCK_PROYECTOS[0] ?? null;
  const targetId = proyecto?.id ?? proyectoId;
  const planos = MOCK_PLANOS.filter((pl) => pl.proyecto_id === targetId);
  const planoIds = new Set(planos.map((pl) => pl.id));
  const planosVersiones = MOCK_PLANOS_VERSIONES.filter((pv) =>
    planoIds.has(pv.plano_id)
  );
  const elementos = MOCK_ELEMENTOS.filter((el) => el.proyecto_id === targetId);
  const elementIds = new Set(elementos.map((el) => el.id));
  const historial = MOCK_HISTORIAL.filter((h) => elementIds.has(h.elemento_id));
  const asignaciones = MOCK_ASIGNACIONES_PERSONAL.filter(
    (a) => a.proyecto_id === targetId
  );
  const incidencias = MOCK_INCIDENCIAS.filter(
    (inc) => inc.proyecto_id === targetId
  );

  return {
    proyecto,
    planos,
    planosVersiones,
    elementos,
    historial,
    clientes: MOCK_CLIENTES,
    personal: MOCK_PERSONAL,
    asignaciones,
    incidencias,
    isDemoMode: true,
    userEmail: null,
    perfil: null,
  };
}

export async function fetchDashboardData(): Promise<DashboardDataResult> {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
    return getDemoDashboardFallback();
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Sin sesión autenticada, operar en modo sandbox local sin consultar ni escribir en Supabase
    if (!user) {
      return getDemoDashboardFallback();
    }

    const [
      { data: proyectosData, error: pErr },
      { data: planosData, error: plErr },
      { data: versionesData, error: pvErr },
      { data: elementosData, error: eErr },
      { data: histData, error: hErr },
      { data: clientesData, error: cErr },
      { data: personalData, error: perErr },
      { data: asignacionesData, error: asigErr },
      { data: incidenciasData, error: incErr },
      perfil,
    ] = await Promise.all([
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("planos").select("*").order("piso", { ascending: true }),
      supabase
        .from("planos_versiones")
        .select("*")
        .order("version", { ascending: false }),
      supabase.from("elementos").select("*").order("codigo", { ascending: true }),
      supabase
        .from("historial_elementos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(2000),
      supabase
        .from("clientes")
        .select("*")
        .order("razon_social", { ascending: true }),
      supabase
        .from("personal")
        .select("*")
        .order("nombre_completo", { ascending: true }),
      supabase
        .from("asignaciones_personal")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("incidencias")
        .select("*")
        .order("created_at", { ascending: false }),
      fetchUserPerfil(supabase, user.id),
    ]);

    if (pErr) {
      return {
        proyectos: MOCK_PROYECTOS,
        planos: MOCK_PLANOS,
        planosVersiones: MOCK_PLANOS_VERSIONES,
        elementos: MOCK_ELEMENTOS,
        historial: MOCK_HISTORIAL,
        clientes: MOCK_CLIENTES,
        personal: MOCK_PERSONAL,
        asignaciones: MOCK_ASIGNACIONES_PERSONAL,
        incidencias: MOCK_INCIDENCIAS,
        isDemoMode: true,
        userEmail: user.email ?? null,
        perfil,
      };
    }

    const proyectos = (proyectosData ?? []) as Proyecto[];
    const planos = plErr ? [] : ((planosData ?? []) as Plano[]);
    const planosVersiones = pvErr
      ? []
      : ((versionesData ?? []) as PlanoVersion[]);
    const elementos = eErr ? [] : ((elementosData ?? []) as Elemento[]);
    const historial = hErr ? [] : ((histData ?? []) as HistorialElemento[]);
    const clientes = cErr ? [] : ((clientesData ?? []) as Cliente[]);
    const personal = perErr ? [] : ((personalData ?? []) as Personal[]);
    const asignaciones = asigErr
      ? []
      : ((asignacionesData ?? []) as AsignacionPersonal[]);
    const incidencias = incErr ? [] : ((incidenciasData ?? []) as Incidencia[]);

    return {
      proyectos,
      planos,
      planosVersiones,
      elementos,
      historial,
      clientes,
      personal,
      asignaciones,
      incidencias,
      isDemoMode: false,
      userEmail: user.email ?? null,
      perfil,
    };
  } catch {
    return getDemoDashboardFallback();
  }
}

export async function fetchObraDetail(
  proyectoId: string
): Promise<ObraDetailResult> {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
    return getDemoObraFallback(proyectoId);
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Sin sesión autenticada, operar en modo sandbox local sin consultar ni escribir en Supabase
    if (!user) {
      return getDemoObraFallback(proyectoId);
    }

    const [{ data: proyectoData, error: pErr }, perfil] = await Promise.all([
      supabase
        .from("proyectos")
        .select("*")
        .eq("id", proyectoId)
        .maybeSingle(),
      fetchUserPerfil(supabase, user.id),
    ]);

    if (pErr) {
      return getDemoObraFallback(proyectoId);
    }

    if (!proyectoData) {
      return {
        proyecto: null,
        planos: [],
        planosVersiones: [],
        elementos: [],
        historial: [],
        clientes: [],
        personal: [],
        asignaciones: [],
        incidencias: [],
        isDemoMode: false,
        userEmail: user.email ?? null,
        perfil,
      };
    }

    const [
      { data: planosData },
      { data: elementosData },
      { data: clientesData, error: cErr },
      { data: personalData, error: perErr },
      { data: asignacionesData, error: asigErr },
      { data: incidenciasData, error: incErr },
    ] = await Promise.all([
      supabase
        .from("planos")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("piso", { ascending: true }),
      supabase
        .from("elementos")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("codigo", { ascending: true }),
      supabase
        .from("clientes")
        .select("*")
        .order("razon_social", { ascending: true }),
      supabase
        .from("personal")
        .select("*")
        .order("nombre_completo", { ascending: true }),
      supabase
        .from("asignaciones_personal")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("created_at", { ascending: false }),
      supabase
        .from("incidencias")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("created_at", { ascending: false }),
    ]);

    const planos = (planosData ?? []) as Plano[];
    const planoIds = planos.map((pl) => pl.id);
    let planosVersiones: PlanoVersion[] = [];
    if (planoIds.length > 0) {
      const { data: versData, error: versErr } = await supabase
        .from("planos_versiones")
        .select("*")
        .in("plano_id", planoIds)
        .order("version", { ascending: false });
      if (!versErr) {
        planosVersiones = (versData ?? []) as PlanoVersion[];
      }
    }

    const elementos = (elementosData ?? []) as Elemento[];
    const elementIds = elementos.map((e) => e.id);

    let historial: HistorialElemento[] = [];
    if (elementIds.length > 0) {
      const { data: histData } = await supabase
        .from("historial_elementos")
        .select("*")
        .in("elemento_id", elementIds)
        .order("created_at", { ascending: false })
        .limit(1000);

      historial = (histData ?? []) as HistorialElemento[];
    }

    return {
      proyecto: proyectoData as Proyecto,
      planos,
      planosVersiones,
      elementos,
      historial,
      clientes: cErr ? [] : ((clientesData ?? []) as Cliente[]),
      personal: perErr ? [] : ((personalData ?? []) as Personal[]),
      asignaciones: asigErr
        ? []
        : ((asignacionesData ?? []) as AsignacionPersonal[]),
      incidencias: incErr ? [] : ((incidenciasData ?? []) as Incidencia[]),
      isDemoMode: false,
      userEmail: user.email ?? null,
      perfil,
    };
  } catch {
    return getDemoObraFallback(proyectoId);
  }
}

export async function fetchActividadesData(): Promise<ActividadesDataResult> {
  return fetchDashboardData();
}

export async function fetchClientesData(): Promise<ClientesDataResult> {
  const demoFallback: ClientesDataResult = {
    clientes: MOCK_CLIENTES,
    contactos: MOCK_CLIENTE_CONTACTOS,
    proyectos: MOCK_PROYECTOS,
    elementos: MOCK_ELEMENTOS,
    isDemoMode: true,
    userEmail: null,
    perfil: null,
  };

  const supabase = await tryCreateServerClient();
  if (!supabase) return demoFallback;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return demoFallback;

    const [
      { data: clientesData, error: cErr },
      { data: contactosData, error: ccErr },
      { data: proyectosData, error: pErr },
      { data: elementosData, error: eErr },
      perfil,
    ] = await Promise.all([
      supabase
        .from("clientes")
        .select("*")
        .order("razon_social", { ascending: true }),
      supabase
        .from("cliente_contactos")
        .select("*")
        .order("es_principal", { ascending: false }),
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("elementos").select("*"),
      fetchUserPerfil(supabase, user.id),
    ]);

    return {
      clientes: cErr ? [] : ((clientesData ?? []) as Cliente[]),
      contactos: ccErr ? [] : ((contactosData ?? []) as ClienteContacto[]),
      proyectos: pErr ? [] : ((proyectosData ?? []) as Proyecto[]),
      elementos: eErr ? [] : ((elementosData ?? []) as Elemento[]),
      isDemoMode: false,
      userEmail: user.email ?? null,
      perfil,
    };
  } catch {
    return demoFallback;
  }
}

export async function fetchAdministracionData(): Promise<AdministracionDataResult> {
  const demoFallback: AdministracionDataResult = {
    empresa: MOCK_EMPRESA_DEMO,
    usuarios: MOCK_USUARIOS_DEMO,
    counts: {
      obras: MOCK_PROYECTOS.length,
      obrasActivas: MOCK_PROYECTOS.filter((p) => p.estado === "en_ejecucion")
        .length,
      elementos: MOCK_ELEMENTOS.length,
      planos: MOCK_PLANOS.length,
      incidenciasAbiertas: MOCK_INCIDENCIAS.filter(
        (i) => i.estado === "abierta" || i.estado === "en_gestion"
      ).length,
    },
    isDemoMode: true,
    userEmail: null,
    perfil: null,
  };

  const supabase = await tryCreateServerClient();
  if (!supabase) return demoFallback;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return demoFallback;

    const perfil = await fetchUserPerfil(supabase, user.id);

    const [
      { data: perfilesData },
      { data: proyectosData },
      { count: elementosCount },
      { count: planosCount },
      { count: incidenciasAbiertasCount },
    ] = await Promise.all([
      supabase
        .from("perfiles")
        .select("id, nombre_completo, rol, created_at")
        .order("created_at", { ascending: true }),
      supabase.from("proyectos").select("id, estado"),
      supabase.from("elementos").select("id", { count: "exact", head: true }),
      supabase.from("planos").select("id", { count: "exact", head: true }),
      supabase
        .from("incidencias")
        .select("id", { count: "exact", head: true })
        .in("estado", ["abierta", "en_gestion"]),
    ]);

    const proyectosRows = (proyectosData ?? []) as Array<{
      id: string;
      estado: string;
    }>;

    return {
      empresa: perfil?.empresa ?? null,
      usuarios: (perfilesData ?? []) as EmpresaUsuarioPerfil[],
      counts: {
        obras: proyectosRows.length,
        obrasActivas: proyectosRows.filter((p) => p.estado === "en_ejecucion")
          .length,
        elementos: elementosCount ?? 0,
        planos: planosCount ?? 0,
        incidenciasAbiertas: incidenciasAbiertasCount ?? 0,
      },
      isDemoMode: false,
      userEmail: user.email ?? null,
      perfil,
    };
  } catch {
    return demoFallback;
  }
}

export async function fetchEquipoData(): Promise<EquipoDataResult> {
  const demoFallback: EquipoDataResult = {
    personal: MOCK_PERSONAL,
    asignaciones: MOCK_ASIGNACIONES_PERSONAL,
    proyectos: MOCK_PROYECTOS,
    planos: MOCK_PLANOS,
    elementos: MOCK_ELEMENTOS,
    perfilesDisponibles: [],
    isDemoMode: true,
    userEmail: null,
    perfil: null,
  };

  const supabase = await tryCreateServerClient();
  if (!supabase) return demoFallback;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return demoFallback;

    const [
      { data: personalData, error: perErr },
      { data: asignacionesData, error: asigErr },
      { data: proyectosData, error: pErr },
      { data: planosData, error: plErr },
      { data: elementosData, error: eErr },
      { data: perfilesData, error: pfErr },
      perfil,
    ] = await Promise.all([
      supabase
        .from("personal")
        .select("*")
        .order("nombre_completo", { ascending: true }),
      supabase
        .from("asignaciones_personal")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("planos").select("*").order("piso", { ascending: true }),
      supabase.from("elementos").select("*"),
      supabase
        .from("perfiles")
        .select("id, nombre_completo, rol")
        .order("nombre_completo", { ascending: true }),
      fetchUserPerfil(supabase, user.id),
    ]);

    return {
      personal: perErr ? [] : ((personalData ?? []) as Personal[]),
      asignaciones: asigErr
        ? []
        : ((asignacionesData ?? []) as AsignacionPersonal[]),
      proyectos: pErr ? [] : ((proyectosData ?? []) as Proyecto[]),
      planos: plErr ? [] : ((planosData ?? []) as Plano[]),
      elementos: eErr ? [] : ((elementosData ?? []) as Elemento[]),
      perfilesDisponibles: pfErr
        ? []
        : ((perfilesData ?? []) as PerfilDisponible[]),
      isDemoMode: false,
      userEmail: user.email ?? null,
      perfil,
    };
  } catch {
    return demoFallback;
  }
}
