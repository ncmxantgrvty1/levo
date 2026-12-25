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
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr) {
      console.warn("[fetchDashboardData] auth getUser warning:", authErr.message);
    }

    const [
      { data: proyectosData, error: pErr },
      { data: elementosData, error: eErr },
    ] = await Promise.all([
      supabase
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("elementos").select("*").order("codigo", { ascending: true }),
    ]);

    if (pErr) {
      console.error("[fetchDashboardData] proyectos error:", pErr);
      return {
        proyectos: MOCK_PROYECTOS,
        elementos: MOCK_ELEMENTOS,
        isDemoMode: true,
        userEmail: user?.email ?? null,
      };
    }

    if (eErr) {
      console.error("[fetchDashboardData] elementos error:", eErr);
    }

    const proyectos = (proyectosData ?? []) as Proyecto[];
    const elementos = (elementosData ?? []) as Elemento[];

    if (proyectos.length === 0) {
      return {
        proyectos: [],
        elementos,
        isDemoMode: false,
        userEmail: user?.email ?? null,
      };
    }

    return {
      proyectos,
      elementos,
      isDemoMode: false,
      userEmail: user?.email ?? null,
    };
  } catch (err) {
    console.error("[fetchDashboardData] unexpected error:", err);
    return {
      proyectos: MOCK_PROYECTOS,
      elementos: MOCK_ELEMENTOS,
      isDemoMode: true,
      userEmail: null,
    };
  }
}

export async function fetchObraDetail(
  proyectoId: string
): Promise<ObraDetailResult> {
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
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr) {
      console.warn("[fetchObraDetail] auth getUser warning:", authErr.message);
    }

    const { data: proyectoData, error: pErr } = await supabase
      .from("proyectos")
      .select("*")
      .eq("id", proyectoId)
      .maybeSingle();

    if (pErr) {
      console.error("[fetchObraDetail] proyecto error:", pErr);
      const fallbackProyecto =
        MOCK_PROYECTOS.find((p) => p.id === proyectoId) ?? null;
      if (fallbackProyecto) {
        const planos = MOCK_PLANOS.filter(
          (pl) => pl.proyecto_id === fallbackProyecto.id
        );
        const elementos = MOCK_ELEMENTOS.filter(
          (el) => el.proyecto_id === fallbackProyecto.id
        );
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
        isDemoMode: true,
        userEmail: user?.email ?? null,
      };
    }

    if (!proyectoData) {
      return {
        proyecto: null,
        planos: [],
        elementos: [],
        historial: [],
        isDemoMode: false,
        userEmail: user?.email ?? null,
      };
    }

    const [
      { data: planosData, error: plErr },
      { data: elementosData, error: elErr },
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
    ]);

    if (plErr) {
      console.error("[fetchObraDetail] planos error:", plErr);
    }
    if (elErr) {
      console.error("[fetchObraDetail] elementos error:", elErr);
    }

    const elementos = (elementosData ?? []) as Elemento[];
    const elementIds = elementos.map((e) => e.id);

    let historial: HistorialElemento[] = [];
    if (elementIds.length > 0) {
      const { data: histData, error: hErr } = await supabase
        .from("historial_elementos")
        .select("*")
        .in("elemento_id", elementIds)
        .order("created_at", { ascending: false })
        .limit(100);

      if (hErr) {
        console.error("[fetchObraDetail] historial error:", hErr);
      } else {
        historial = (histData ?? []) as HistorialElemento[];
      }
    }

    return {
      proyecto: proyectoData as Proyecto,
      planos: (planosData ?? []) as Plano[],
      elementos,
      historial,
      isDemoMode: false,
      userEmail: user?.email ?? null,
    };
  } catch (err) {
    console.error("[fetchObraDetail] unexpected error:", err);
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
