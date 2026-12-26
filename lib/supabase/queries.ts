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
  Plano,
  Proyecto,
} from "@/lib/types/levo";

export interface DashboardDataResult {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  empresaNombre: string | null;
  empresaPlan: string | null;
}

export interface ObraDetailResult {
  proyecto: Proyecto | null;
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  empresaNombre: string | null;
  empresaPlan: string | null;
}

export interface ActividadesDataResult {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  empresaNombre: string | null;
  empresaPlan: string | null;
}

async function fetchUserEmpresaInfo(
  supabase: SupabaseClient,
  userId: string
): Promise<{ empresaNombre: string | null; empresaPlan: string | null }> {
  try {
    const { data, error } = await supabase
      .from("perfiles")
      .select("empresas(nombre, plan)")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data) {
      return { empresaNombre: null, empresaPlan: null };
    }

    const rawEmpresas = (
      data as {
        empresas?:
          | { nombre?: string | null; plan?: string | null }
          | Array<{ nombre?: string | null; plan?: string | null }>
          | null;
      }
    ).empresas;

    const empresa = Array.isArray(rawEmpresas) ? rawEmpresas[0] : rawEmpresas;
    return {
      empresaNombre: empresa?.nombre ?? null,
      empresaPlan: empresa?.plan ?? null,
    };
  } catch {
    return { empresaNombre: null, empresaPlan: null };
  }
}

function getDemoDashboardFallback(): DashboardDataResult {
  return {
    proyectos: MOCK_PROYECTOS,
    elementos: MOCK_ELEMENTOS,
    isDemoMode: true,
    userEmail: null,
    empresaNombre: null,
    empresaPlan: null,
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
    empresaNombre: null,
    empresaPlan: null,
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
      { data: elementosData, error: eErr },
      empresaInfo,
    ] = await Promise.all([
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("elementos").select("*").order("codigo", { ascending: true }),
      fetchUserEmpresaInfo(supabase, user.id),
    ]);

    if (pErr) {
      return {
        proyectos: MOCK_PROYECTOS,
        elementos: MOCK_ELEMENTOS,
        isDemoMode: true,
        userEmail: user.email ?? null,
        empresaNombre: empresaInfo.empresaNombre,
        empresaPlan: empresaInfo.empresaPlan,
      };
    }

    const proyectos = (proyectosData ?? []) as Proyecto[];
    const elementos = eErr ? [] : ((elementosData ?? []) as Elemento[]);

    return {
      proyectos,
      elementos,
      isDemoMode: false,
      userEmail: user.email ?? null,
      empresaNombre: empresaInfo.empresaNombre,
      empresaPlan: empresaInfo.empresaPlan,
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

    const [{ data: proyectoData, error: pErr }, empresaInfo] =
      await Promise.all([
        supabase
          .from("proyectos")
          .select("*")
          .eq("id", proyectoId)
          .maybeSingle(),
        fetchUserEmpresaInfo(supabase, user.id),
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
        empresaNombre: empresaInfo.empresaNombre,
        empresaPlan: empresaInfo.empresaPlan,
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
        .limit(100);

      historial = (histData ?? []) as HistorialElemento[];
    }

    return {
      proyecto: proyectoData as Proyecto,
      planos: (planosData ?? []) as Plano[],
      elementos,
      historial,
      isDemoMode: false,
      userEmail: user.email ?? null,
      empresaNombre: empresaInfo.empresaNombre,
      empresaPlan: empresaInfo.empresaPlan,
    };
  } catch {
    return getDemoObraFallback(proyectoId);
  }
}

export async function fetchActividadesData(): Promise<ActividadesDataResult> {
  return fetchDashboardData();
}
