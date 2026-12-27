import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plano, PlanoVersion } from "@/lib/types/levo";

/**
 * Archiva la URL anterior de un plano en `public.planos_versiones` antes de reemplazarla.
 * No modifica elementos ni sus coordenadas.
 */
export async function archivePreviousPlanoVersion(
  supabase: SupabaseClient,
  params: {
    plano: Plano;
    nombreArchivo?: string | null;
    motivoCambio?: string | null;
  }
): Promise<PlanoVersion | null> {
  const { plano, nombreArchivo, motivoCambio } = params;
  if (!plano.archivo_url) return null;

  const [{ data: existing }, { data: authData }] = await Promise.all([
    supabase
      .from("planos_versiones")
      .select("version")
      .eq("plano_id", plano.id)
      .order("version", { ascending: false })
      .limit(1),
    supabase.auth.getUser(),
  ]);

  const maxVersion =
    existing && existing.length > 0 ? Number(existing[0].version) || 0 : 0;
  const nextVersion = maxVersion + 1;

  const { data, error } = await supabase
    .from("planos_versiones")
    .insert({
      plano_id: plano.id,
      version: nextVersion,
      archivo_url: plano.archivo_url,
      nombre_archivo: nombreArchivo?.trim() || `${plano.piso} · ${plano.nombre}`,
      motivo_cambio: motivoCambio?.trim() || null,
      created_by: authData.user?.id ?? null,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ||
        "No se pudo guardar la versión anterior en planos_versiones."
    );
  }

  return data as PlanoVersion;
}
