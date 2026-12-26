import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MOCK_ELEMENTOS,
  MOCK_HISTORIAL,
  MOCK_PLANOS,
  MOCK_PROYECTOS,
} from "@/lib/data/mock-data";
import { tryCreateServerClient } from "@/lib/supabase/server";
import type {
  Elemento,
  HistorialElemento,
  PerfilUsuario,
  Plano,
  Proyecto,
} from "@/lib/types/levo";

export interface DashboardDataResult {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil: PerfilUsuario | null;
}

export interface ObraDetailResult {
  proyecto: Proyecto | null;
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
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

  return {
    proyecto,
    planos,
    elementos,
    historial,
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
      fetchUserPerfil(supabase, user.id),
    ]);

    if (pErr) {
      return {
        proyectos: MOCK_PROYECTOS,
        planos: MOCK_PLANOS,
        elementos: MOCK_ELEMENTOS,
        historial: MOCK_HISTORIAL,
        isDemoMode: true,
        userEmail: user.email ?? null,
        perfil,
      };
    }

    const proyectos = (proyectosData ?? []) as Proyecto[];
    const planos = plErr ? [] : ((planosData ?? []) as Plano[]);
    const elementos = eErr ? [] : ((elementosData ?? []) as Elemento[]);
    const historial = hErr ? [] : ((histData ?? []) as HistorialElemento[]);

    return {
      proyectos,
      planos,
      elementos,
      historial,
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
        isDemoMode: false,
        userEmail: user.email ?? null,
        perfil,
      };
    }

    const [{ data: planosData }, { data: elementosData }] = await Promise.all([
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
