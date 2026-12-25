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

/** Sanitiza un nombre de archivo para usarlo de forma segura en Supabase Storage. */
export function sanitizeStorageFileName(fileName: string): string {
  const normalized = fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const cleaned = normalized
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "plano";
}

/** Lee las dimensiones naturales en píxeles si el archivo es una imagen en navegador. */
export async function readImageDimensions(
  file: File
): Promise<{ width: number | null; height: number | null }> {
  if (!isImageFile(file) || typeof window === "undefined") {
    return { width: null, height: null };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims = {
        width: img.naturalWidth || null,
        height: img.naturalHeight || null,
      };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: null, height: null });
    };
    img.src = objectUrl;
  });
}

/** Genera un plano esquemático SVG como respaldo cuando un nivel se crea sin archivo inicial. */
export function createPlaceholderPlanoUrl(piso: string, nombre: string): string {
  const safePiso = piso.replace(/[<>&"]/g, "");
  const safeNombre = nombre.replace(/[<>&"]/g, "");
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" fill="none">
  <rect width="1200" height="760" fill="#f8fafc"/>
  <g stroke="#e2e8f0" stroke-width="1">
    <path d="M0 100 H1200 M0 200 H1200 M0 300 H1200 M0 400 H1200 M0 500 H1200 M0 600 H1200 M0 700 H1200"/>
    <path d="M100 0 V760 M200 0 V760 M300 0 V760 M400 0 V760 M500 0 V760 M600 0 V760 M700 0 V760 M800 0 V760 M900 0 V760 M1000 0 V760 M1100 0 V760"/>
  </g>
  <rect x="80" y="80" width="1040" height="600" fill="#ffffff" stroke="#cbd5e1" stroke-width="3" stroke-dasharray="10 8"/>
  <text x="600" y="345" text-anchor="middle" fill="#0f172a" font-family="sans-serif" font-size="28" font-weight="700">${safePiso || "NIVEL"}</text>
  <text x="600" y="385" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="18">${safeNombre || "Plano pendiente de carga"}</text>
  <text x="600" y="425" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="14">Puedes ubicar elementos ahora o subir el archivo PDF/imagen cuando esté disponible</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Sube un archivo de plano (PDF o imagen) al bucket público `planos-pdf`
 * bajo la ruta `${proyectoId}/${planoId}/${Date.now()}-${safeName}` y retorna su URL pública y metadatos.
 */
export async function uploadPlanoArchivo(
  supabase: SupabaseClient,
  params: {
    proyectoId: string;
    planoId: string;
    file: File;
  }
): Promise<{
  publicUrl: string;
  archivoTipo: TipoArchivoPlano;
  anchoPx: number | null;
  altoPx: number | null;
}> {
  const { proyectoId, planoId, file } = params;
  const safeFileName = sanitizeStorageFileName(file.name);
  const filePath = `${proyectoId}/${planoId}/${Date.now()}-${safeFileName}`;

  const [dims, uploadResult] = await Promise.all([
    readImageDimensions(file),
    supabase.storage.from("planos-pdf").upload(filePath, file, {
      upsert: true,
      contentType: file.type || undefined,
    }),
  ]);

  if (uploadResult.error) {
    throw new Error(
      `Error al subir archivo al bucket planos-pdf: ${uploadResult.error.message}`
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
    anchoPx: dims.width,
    altoPx: dims.height,
  };
}
