import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MOCK_ELEMENTOS,
  MOCK_HISTORIAL,
  MOCK_PLANOS,
  MOCK_PROYECTOS,
} from "@/lib/data/mock-data";
import {
  tryCreateAdminClient,
  tryCreateServerClient,
} from "@/lib/supabase/server";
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

/**
 * Obtiene el cliente Supabase apropiado para lecturas en Server Components.
 * Si no hay sesión autenticada (cookies), usa el cliente admin del servidor cuando
 * SUPABASE_SERVICE_ROLE_KEY está configurada para evitar que RLS (TO authenticated)
 * devuelva listas vacías y dispare falsamente el modo demo.
 */
async function getServerReadContext(): Promise<{
  client: SupabaseClient | null;
  userEmail: string | null;
}> {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
    return {
      client: tryCreateAdminClient(),
      userEmail: null,
    };
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      return {
        client: supabase,
        userEmail: user.email ?? null,
      };
    }

    return {
      client: tryCreateAdminClient() ?? supabase,
      userEmail: null,
    };
  } catch {
    return {
      client: tryCreateAdminClient() ?? supabase,
      userEmail: null,
    };
  }
}

export async function fetchDashboardData(): Promise<DashboardDataResult> {
  const { client, userEmail } = await getServerReadContext();
  if (!client) {
    return {
      proyectos: MOCK_PROYECTOS,
      elementos: MOCK_ELEMENTOS,
      isDemoMode: true,
      userEmail: null,
    };
  }

  try {
    const [
      { data: proyectosData, error: pErr },
      { data: elementosData, error: eErr },
    ] = await Promise.all([
      client
        .from("proyectos")
        .select("*")
        .order("created_at", { ascending: false }),
      client.from("elementos").select("*").order("codigo", { ascending: true }),
    ]);

    if (pErr) {
      console.error(
        "[levo] Error consultando proyectos en Supabase:",
        pErr.message
      );
      return {
        proyectos: MOCK_PROYECTOS,
        elementos: MOCK_ELEMENTOS,
        isDemoMode: true,
        userEmail,
      };
    }

    if (eErr) {
      console.error(
        "[levo] Error consultando elementos en Supabase:",
        eErr.message
      );
    }

    return {
      proyectos: (proyectosData ?? []) as Proyecto[],
      elementos: eErr ? [] : ((elementosData ?? []) as Elemento[]),
      isDemoMode: false,
      userEmail,
    };
  } catch (err) {
    console.error("[levo] Error inesperado en fetchDashboardData:", err);
    return {
      proyectos: MOCK_PROYECTOS,
      elementos: MOCK_ELEMENTOS,
      isDemoMode: true,
      userEmail,
    };
  }
}

export async function fetchObraDetail(
  proyectoId: string
): Promise<ObraDetailResult> {
  const { client, userEmail } = await getServerReadContext();
  if (!client) {
    const proyecto =
      MOCK_PROYECTOS.find((p) => p.id === proyectoId) ??
      MOCK_PROYECTOS[0] ??
      null;
    const targetId = proyecto?.id ?? proyectoId;
    const planos = MOCK_PLANOS.filter((pl) => pl.proyecto_id === targetId);
    const elementos = MOCK_ELEMENTOS.filter(
      (el) => el.proyecto_id === targetId
    );
    const elementIds = new Set(elementos.map((el) => el.id));
    const historial = MOCK_HISTORIAL.filter((h) =>
      elementIds.has(h.elemento_id)
    );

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
    const { data: proyectoData, error: pErr } = await client
      .from("proyectos")
      .select("*")
      .eq("id", proyectoId)
      .maybeSingle();

    if (pErr) {
      console.error(
        "[levo] Error consultando obra en Supabase:",
        pErr.message
      );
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
          userEmail,
        };
      }
      return {
        proyecto: null,
        planos: [],
        elementos: [],
        historial: [],
        isDemoMode: true,
        userEmail,
      };
    }

    if (!proyectoData) {
      return {
        proyecto: null,
        planos: [],
        elementos: [],
        historial: [],
        isDemoMode: false,
        userEmail,
      };
    }

    const [{ data: planosData }, { data: elementosData }] = await Promise.all([
      client
        .from("planos")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("piso", { ascending: true }),
      client
        .from("elementos")
        .select("*")
        .eq("proyecto_id", proyectoId)
        .order("codigo", { ascending: true }),
    ]);

    const elementos = (elementosData ?? []) as Elemento[];
    const elementIds = elementos.map((e) => e.id);

    let historial: HistorialElemento[] = [];
    if (elementIds.length > 0) {
      const { data: histData } = await client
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
      userEmail,
    };
  } catch (err) {
    console.error("[levo] Error inesperado en fetchObraDetail:", err);
    return {
      proyecto: MOCK_PROYECTOS[0] ?? null,
      planos: MOCK_PLANOS,
      elementos: MOCK_ELEMENTOS,
      historial: MOCK_HISTORIAL,
      isDemoMode: true,
      userEmail,
    };
  }
}

export async function fetchActividadesData(): Promise<ActividadesDataResult> {
  return fetchDashboardData();
}
