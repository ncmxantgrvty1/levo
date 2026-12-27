import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { tryCreateServerClient } from "@/lib/supabase/server";

const MODEL_NAME =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hora
const AUTH_LIMIT_PER_HOUR = 40;
const DEMO_LIMIT_PER_HOUR = 5;

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

function checkRateLimit(
  key: string,
  limit: number
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();

  if (rateLimitStore.size > 1000) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) {
        rateLimitStore.delete(k);
      }
    }
  }

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return {
      allowed: true,
      retryAfterSec: Math.ceil(RATE_WINDOW_MS / 1000),
      remaining: Math.max(0, limit - 1),
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    remaining: Math.max(0, limit - existing.count),
  };
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function isSameOriginRequest(req: NextRequest): boolean {
  const expectedHost = (
    req.headers.get("x-forwarded-host") ??
    req.headers.get("host") ??
    req.nextUrl.host
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();

  if (!expectedHost) return false;

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return false;
}

function normalizeMimeType(rawMime: string): string {
  const lower = rawMime.trim().toLowerCase();
  if (lower === "image/jpg") return "image/jpeg";
  return lower;
}

interface ElementoSugerido {
  codigo: string;
  tipo: string;
  piso: string;
  zona: string;
  departamento?: string | null;
  ancho_mm?: number | null;
  alto_mm?: number | null;
  descripcion?: string;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? "");

  if (raw.includes("404") || raw.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: `El modelo "${MODEL_NAME}" no está disponible en este proyecto de Gemini. Verifica GEMINI_MODEL en tus variables de entorno.`,
    };
  }

  if (raw.includes("401") || raw.includes("403") || raw.includes("API_KEY")) {
    return {
      status: 401,
      message:
        "La clave GEMINI_API_KEY no es válida o no tiene permisos para este endpoint.",
    };
  }

  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Se alcanzó el límite temporal de solicitudes a Gemini. Intenta nuevamente en unos momentos.",
    };
  }

  return {
    status: 500,
    message:
      "No se pudo analizar el plano con Gemini. Intenta nuevamente o revisa el formato del archivo.",
  };
}

function extractJsonFromText(text: string): { elementos: ElementoSugerido[] } {
  const trimmed = text.trim();
  if (!trimmed) return { elementos: [] };

  // Elimina posibles bloques ```json ... ``` que devuelva el modelo
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      return { elementos: parsed };
    }
    if (parsed && Array.isArray(parsed.elementos)) {
      return { elementos: parsed.elementos };
    }
    return { elementos: [] };
  } catch {
    // Intenta rescatar el primer objeto JSON válido dentro del texto
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && Array.isArray(parsed.elementos)) {
          return { elementos: parsed.elementos };
        }
      } catch {
        return { elementos: [] };
      }
    }
    return { elementos: [] };
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Autenticación opcional (sesión real vs. Modo Demo) y rate limiting
    let userId: string | null = null;
    let empresaId: string | null = null;

    const supabase = await tryCreateServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        userId = user.id;
        const { data: perfil, error: perfilErr } = await supabase
          .from("perfiles")
          .select("empresa_id, rol")
          .eq("id", user.id)
          .maybeSingle();

        if (perfilErr || !perfil?.empresa_id) {
          return NextResponse.json(
            { error: "Tu perfil no tiene una empresa asociada para usar IA." },
            { status: 403 }
          );
        }

        empresaId = String(perfil.empresa_id);
      }
    }

    if (userId && empresaId) {
      const rl = checkRateLimit(`empresa:${empresaId}`, AUTH_LIMIT_PER_HOUR);
      if (!rl.allowed) {
        return NextResponse.json(
          {
            error: `Límite de análisis con IA alcanzado para tu empresa (${AUTH_LIMIT_PER_HOUR} por hora). Intenta nuevamente más tarde.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(rl.retryAfterSec) },
          }
        );
      }
    } else {
      // Modo Demo: exigir mismo origen y aplicar límite estricto por IP
      if (!isSameOriginRequest(req)) {
        return NextResponse.json(
          { error: "Origen no autorizado para solicitudes en Modo Demo." },
          { status: 403 }
        );
      }

      const ip = getClientIp(req);
      const rl = checkRateLimit(`demo:${ip}`, DEMO_LIMIT_PER_HOUR);
      if (!rl.allowed) {
        return NextResponse.json(
          {
            error: `Límite de Modo Demo alcanzado (${DEMO_LIMIT_PER_HOUR} análisis por hora). Inicia sesión para obtener mayor cuota.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(rl.retryAfterSec) },
          }
        );
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar GEMINI_API_KEY en el servidor." },
        { status: 500 }
      );
    }

    const contentType = req.headers.get("content-type") ?? "";
    let texto = "";
    let cuadroTexto = "";
    let file: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      texto = String(
        formData.get("texto") ??
          formData.get("text") ??
          formData.get("notas") ??
          ""
      ).trim();

      const rawCuadro = formData.get("cuadro");
      if (typeof rawCuadro === "string" && rawCuadro.trim()) {
        cuadroTexto = rawCuadro.trim();
      }

      const candidate =
        formData.get("archivo") ??
        formData.get("file") ??
        formData.get("plano");

      if (
        candidate &&
        typeof candidate === "object" &&
        "arrayBuffer" in candidate &&
        (candidate as File).size > 0
      ) {
        file = candidate as File;
      }
    } else {
      const body = await req.json().catch(() => ({}));
      texto = String(body?.texto ?? body?.text ?? body?.notas ?? "").trim();
      if (Array.isArray(body?.cuadro) && body.cuadro.length > 0) {
        cuadroTexto = JSON.stringify(body.cuadro);
      }
    }

    if (!texto && !cuadroTexto && !file) {
      return NextResponse.json(
        {
          error:
            "Debes adjuntar un plano (PDF/imagen), filas en el cuadro de vanos o notas.",
        },
        { status: 400 }
      );
    }

    const contents: Array<
      string | { inlineData: { data: string; mimeType: string } }
    > = [];

    if (file) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          {
            error:
              "El archivo supera el tamaño máximo permitido de 10 MB.",
          },
          { status: 413 }
        );
      }

      const mimeType = normalizeMimeType(file.type || "");
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            error:
              "Formato de archivo no permitido. Usa PDF, PNG, JPEG o WEBP.",
          },
          { status: 415 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      contents.push({
        inlineData: {
          data: buffer.toString("base64"),
          mimeType,
        },
      });
    }

    const prompt = [
      "Eres un asistente técnico experto en carpintería de vidrio y aluminio en obra.",
      "Analiza el plano y/o el texto del cuadro de vanos proporcionado.",
      "Extrae todos los elementos (ventanas, mamparas, puertas, muros cortina, etc.) que identifiques.",
      "Responde ÚNICAMENTE con un objeto JSON válido (sin markdown, sin explicaciones adicionales) con esta estructura exacta:",
      '{"elementos":[{"codigo":"V-402","tipo":"Ventana Proyectante","piso":"Piso 04","zona":"Fachada Norte","departamento":"Dpto. 401","ancho_mm":2400,"alto_mm":1500,"descripcion":"Serie 42 DVH"}]}',
      "Si el departamento o ambiente (ej. Dpto. 201, Áreas Comunes, Fachada) no aparece, coloca null. Si algún dato numérico no aparece, coloca null. Si no encuentras elementos, responde {\"elementos\":[]}.",
      cuadroTexto
        ? `Cuadro de vanos estructurado (JSON):\n${cuadroTexto}`
        : "",
      texto ? `Notas generales del plano / texto adicional:\n${texto}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    contents.push(prompt);

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents,
    });

    const rawText = response.text ?? "";
    const { elementos } = extractJsonFromText(rawText);

    return NextResponse.json({
      model: MODEL_NAME,
      elementos,
      rawText,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message, model: MODEL_NAME },
      { status: formatted.status }
    );
  }
}
