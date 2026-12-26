import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const MODEL_NAME =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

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
      const buffer = Buffer.from(await file.arrayBuffer());
      contents.push({
        inlineData: {
          data: buffer.toString("base64"),
          mimeType: file.type || "image/jpeg",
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
