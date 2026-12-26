import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MOCK_ASIGNACIONES_PERSONAL,
  MOCK_CLIENTES,
  MOCK_CLIENTE_CONTACTOS,
  MOCK_ELEMENTOS,
  MOCK_HISTORIAL,
  MOCK_PERSONAL,
  MOCK_PLANOS,
  MOCK_PROYECTOS,
} from "@/lib/data/mock-data";
import { tryCreateServerClient } from "@/lib/supabase/server";
import type {
  AsignacionPersonal,
  Cliente,
  ClienteContacto,
  Elemento,
  HistorialElemento,
  PerfilDisponible,
  PerfilUsuario,
  Personal,
  Plano,
  Proyecto,
} from "@/lib/types/levo";

export interface DashboardDataResult {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes: Cliente[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface ObraDetailResult {
  proyecto: Proyecto | null;
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  clientes: Cliente[];
  personal: Personal[];
  asignaciones: AsignacionPersonal[];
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
    const { data: perfil, error } = await supabase
      .from("perfiles")
      .select("nombre_completo, rol, empresas ( id, nombre, plan )")
      .eq("id", userId)
      .single();

    if (error || !perfil) {
      return null;
    }

    const row = perfil as {
      nombre_completo?: string | null;
      rol?: string | null;
      empresas?:
        | { id?: string; nombre?: string | null; plan?: string | null }
        | Array<{ id?: string; nombre?: string | null; plan?: string | null }>
        | null;
    };

    const rawEmpresa = Array.isArray(row.empresas)
      ? row.empresas[0]
      : row.empresas;

    return {
      nombre_completo: row.nombre_completo ?? null,
      rol: row.rol ?? null,
      empresa:
        rawEmpresa && rawEmpresa.id && rawEmpresa.nombre
          ? {
              id: rawEmpresa.id,
              nombre: rawEmpresa.nombre,
              plan: rawEmpresa.plan ?? null,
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
    elementos: MOCK_ELEMENTOS,
    historial: MOCK_HISTORIAL,
    clientes: MOCK_CLIENTES,
    personal: MOCK_PERSONAL,
    asignaciones: MOCK_ASIGNACIONES_PERSONAL,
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
  const elementos = MOCK_ELEMENTOS.filter((el) => el.proyecto_id === targetId);
  const elementIds = new Set(elementos.map((el) => el.id));
  const historial = MOCK_HISTORIAL.filter((h) => elementIds.has(h.elemento_id));
  const asignaciones = MOCK_ASIGNACIONES_PERSONAL.filter(
    (a) => a.proyecto_id === targetId
  );

  return {
    proyecto,
    planos,
    elementos,
    historial,
    clientes: MOCK_CLIENTES,
    personal: MOCK_PERSONAL,
    asignaciones,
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
      { data: elementosData, error: eErr },
      { data: histData, error: hErr },
      { data: clientesData, error: cErr },
      { data: personalData, error: perErr },
      { data: asignacionesData, error: asigErr },
      perfil,
    ] = await Promise.all([
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("planos").select("*").order("piso", { ascending: true }),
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
      fetchUserPerfil(supabase, user.id),
    ]);

    if (pErr) {
      return {
        proyectos: MOCK_PROYECTOS,
        planos: MOCK_PLANOS,
        elementos: MOCK_ELEMENTOS,
        historial: MOCK_HISTORIAL,
        clientes: MOCK_CLIENTES,
        personal: MOCK_PERSONAL,
        asignaciones: MOCK_ASIGNACIONES_PERSONAL,
        isDemoMode: true,
        userEmail: user.email ?? null,
        perfil,
      };
    }

    const proyectos = (proyectosData ?? []) as Proyecto[];
    const planos = plErr ? [] : ((planosData ?? []) as Plano[]);
    const elementos = eErr ? [] : ((elementosData ?? []) as Elemento[]);
    const historial = hErr ? [] : ((histData ?? []) as HistorialElemento[]);
    const clientes = cErr ? [] : ((clientesData ?? []) as Cliente[]);
    const personal = perErr ? [] : ((personalData ?? []) as Personal[]);
    const asignaciones = asigErr
      ? []
      : ((asignacionesData ?? []) as AsignacionPersonal[]);

    return {
      proyectos,
      planos,
      elementos,
      historial,
      clientes,
      personal,
      asignaciones,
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
        elementos: [],
        historial: [],
        clientes: [],
        personal: [],
        asignaciones: [],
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
    ]);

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
      planos: (planosData ?? []) as Plano[],
      elementos,
      historial,
      clientes: cErr ? [] : ((clientesData ?? []) as Cliente[]),
      personal: perErr ? [] : ((personalData ?? []) as Personal[]),
      asignaciones: asigErr
        ? []
        : ((asignacionesData ?? []) as AsignacionPersonal[]),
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
