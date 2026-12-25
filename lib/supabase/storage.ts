import type { SupabaseClient } from "@supabase/supabase-js";
import type { TipoArchivoPlano } from "@/lib/types/levo";

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|bmp)$/i;

/** Determina si el archivo seleccionado corresponde a una imagen soportada para planos. */
export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_EXT_REGEX.test(file.name);
}

/** Mapea un File al valor permitido por `public.planos.archivo_tipo` ('imagen' | 'pdf'). */
export function detectPlanoArchivoTipo(file: File): TipoArchivoPlano {
  return isImageFile(file) ? "imagen" : "pdf";
}

/**
 * Sube un archivo de plano (PDF o imagen) al bucket público `planos-pdf`
 * bajo la ruta `${proyectoId}/${planoId}/${Date.now()}-${file.name}` y retorna su URL pública.
 */
export async function uploadPlanoArchivo(
  supabase: SupabaseClient,
  params: {
    proyectoId: string;
    planoId: string;
    file: File;
  }
): Promise<{ publicUrl: string; archivoTipo: TipoArchivoPlano }> {
  const { proyectoId, planoId, file } = params;
  const safeFileName = file.name.replace(/[/\\]/g, "_").trim() || "plano";
  const filePath = `${proyectoId}/${planoId}/${Date.now()}-${safeFileName}`;

  const { error: uploadError } = await supabase.storage
    .from("planos-pdf")
    .upload(filePath, file, {
      upsert: true,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw new Error(
      `Error al subir archivo al bucket planos-pdf: ${uploadError.message}`
    );
  }

  const { data: publicData } = supabase.storage
    .from("planos-pdf")
    .getPublicUrl(filePath);

  if (!publicData?.publicUrl) {
    throw new Error("No se pudo obtener la URL pública del plano subido.");
  }

  return {
    publicUrl: publicData.publicUrl,
    archivoTipo: detectPlanoArchivoTipo(file),
  };
}
