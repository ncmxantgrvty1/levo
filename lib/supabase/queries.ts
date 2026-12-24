import {
  MOCK_ELEMENTOS,
  MOCK_HISTORIAL,
  MOCK_PLANOS,
  MOCK_PROYECTOS,
} from "@/lib/data/mock-data";
import { tryCreateServerClient } from "@/lib/supabase/server";
import type { Elemento, HistorialElemento, Plano, Proyecto } from "@/lib/types/levo";

export interface DashboardDataResult {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
}

export interface ObraDetailResult {
  proyecto: Proyecto | null;
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  isDemoMode: boolean;
  userEmail: string | null;
}

export interface ActividadesDataResult {
  proyectos: Proyecto[];
  elementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
}

export async function fetchDashboardData(): Promise<DashboardDataResult> {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
    return {
      proyectos: MOCK_PROYECTOS,
      elementos: MOCK_ELEMENTOS,
      isDemoMode: true,
      userEmail: null,
    };
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const [{ data: proyectosData, error: pErr }, { data: elementosData, error: eErr }] =
      await Promise.all([
        supabase.from("proyectos").select("*").order("created_at", { ascending: false }),
        supabase.from("elementos").select("*").order("codigo", { ascending: true }),
      ]);

    if (pErr || eErr || !proyectosData || proyectosData.length === 0) {
      return {
        proyectos: MOCK_PROYECTOS,
        elementos: MOCK_ELEMENTOS,
        isDemoMode: true,
        userEmail: user?.email ?? null,
      };
    }

    return {
      proyectos: proyectosData as Proyecto[],
      elementos: (elementosData ?? []) as Elemento[],
      isDemoMode: false,
      userEmail: user?.email ?? null,
    };
  } catch {
    return {
      proyectos: MOCK_PROYECTOS,
      elementos: MOCK_ELEMENTOS,
      isDemoMode: true,
      userEmail: null,
    };
  }
}

export async function fetchObraDetail(proyectoId: string): Promise<ObraDetailResult> {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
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
    };
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: proyectoData, error: pErr } = await supabase
      .from("proyectos")
      .select("*")
      .eq("id", proyectoId)
      .maybeSingle();

    if (pErr || !proyectoData) {
      const fallbackProyecto = MOCK_PROYECTOS.find((p) => p.id === proyectoId) ?? null;
      if (fallbackProyecto) {
        const planos = MOCK_PLANOS.filter((pl) => pl.proyecto_id === fallbackProyecto.id);
        const elementos = MOCK_ELEMENTOS.filter((el) => el.proyecto_id === fallbackProyecto.id);
        const ids = new Set(elementos.map((e) => e.id));
        return {
          proyecto: fallbackProyecto,
          planos,
          elementos,
          historial: MOCK_HISTORIAL.filter((h) => ids.has(h.elemento_id)),
          isDemoMode: true,
          userEmail: user?.email ?? null,
        };
      }
      return {
        proyecto: null,
        planos: [],
        elementos: [],
        historial: [],
        isDemoMode: false,
        userEmail: user?.email ?? null,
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
      userEmail: user?.email ?? null,
    };
  } catch {
    return {
      proyecto: MOCK_PROYECTOS[0] ?? null,
      planos: MOCK_PLANOS,
      elementos: MOCK_ELEMENTOS,
      historial: MOCK_HISTORIAL,
      isDemoMode: true,
      userEmail: null,
    };
  }
}

export async function fetchActividadesData(): Promise<ActividadesDataResult> {
  return fetchDashboardData();
}
