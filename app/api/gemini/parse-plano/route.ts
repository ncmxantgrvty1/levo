import { NextResponse } from "next/server";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type {
  GeminiElementoSugerido,
  ParsePlanoResponse,
  TipoElemento,
} from "@/lib/types/levo";

export const runtime = "nodejs";

const DEFAULT_MODEL = "gemini-2.5-flash";

const ELEMENTOS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    resumen: {
      type: Type.STRING,
      description:
        "Breve resumen de los elementos de vidrio y aluminio identificados.",
    },
    elementos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          codigo: {
            type: Type.STRING,
            description: "Código identificador del vano o elemento (ej. V-101, M-202, MC-01).",
          },
          tipo: {
            type: Type.STRING,
            description:
              "Debe ser exactamente uno de: ventana, mampara, puerta, muro_cortina.",
          },
          piso: {
            type: Type.STRING,
            description: "Nivel o piso (ej. Piso 01, Piso 02, Azotea).",
          },
          zona: {
            type: Type.STRING,
            description: "Frente, eje o zona (ej. Norte, Sur, Hall Este).",
          },
          dimensiones: {
            type: Type.STRING,
            description: "Ancho x alto con unidad (ej. 2400 x 1500 mm).",
          },
          especificacion: {
            type: Type.STRING,
            description: "Serie de aluminio, tipo de cristal o notas técnicas.",
          },
        },
        required: ["codigo", "tipo", "piso", "zona", "dimensiones"],
      },
    },
  },
  required: ["resumen", "elementos"],
};

const VALID_TIPOS = new Set<TipoElemento>([
  "ventana",
  "mampara",
  "puerta",
  "muro_cortina",
]);

function normalizeTipo(raw: unknown): TipoElemento {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (VALID_TIPOS.has(val as TipoElemento)) {
    return val as TipoElemento;
  }
  if (val.includes("muro") || val.includes("cortina") || val.includes("fachada")) {
    return "muro_cortina";
  }
  if (val.includes("mampara") || val.includes("corrediza")) {
    return "mampara";
  }
  if (val.includes("puerta")) {
    return "puerta";
  }
  return "ventana";
}

function sanitizeElementos(rawList: unknown): GeminiElementoSugerido[] {
  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((item, idx): GeminiElementoSugerido | null => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const codigo = String(obj.codigo ?? `EL-${idx + 1}`).trim();
      if (!codigo) return null;

      return {
        codigo,
        tipo: normalizeTipo(obj.tipo),
        piso: String(obj.piso ?? "Piso 01").trim() || "Piso 01",
        zona: String(obj.zona ?? "General").trim() || "General",
        dimensiones:
          String(obj.dimensiones ?? "Por definir").trim() || "Por definir",
        especificacion: obj.especificacion
          ? String(obj.especificacion).trim()
          : undefined,
      };
    })
    .filter((item): item is GeminiElementoSugerido => item !== null);
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Falta GEMINI_API_KEY en las variables de entorno del servidor.",
      },
      { status: 500 }
    );
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let texto = "";
    let filePart: { inlineData: { data: string; mimeType: string } } | null =
      null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawText = formData.get("texto");
      if (typeof rawText === "string") {
        texto = rawText;
      }

      const file = formData.get("file");
      if (file instanceof File && file.size > 0) {
        const maxBytes = 15 * 1024 * 1024;
        if (file.size > maxBytes) {
          return NextResponse.json(
            { error: "El archivo supera el límite de 15 MB." },
            { status: 400 }
          );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        filePart = {
          inlineData: {
            data: buffer.toString("base64"),
            mimeType: file.type || "application/pdf",
          },
        };
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as {
        texto?: string;
      };
      if (typeof body.texto === "string") {
        texto = body.texto;
      }
    }

    if (!texto.trim() && !filePart) {
      return NextResponse.json(
        {
          error:
            "Debes enviar texto del cuadro de vanos o un archivo (PDF/imagen) del plano.",
        },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = [
      "Eres un especialista en ingeniería y metrados de carpintería de vidrio y aluminio en obra.",
      "Analiza el archivo o texto adjunto (plano arquitectónico, elevación o cuadro de vanos).",
      "Extrae todos los elementos de vidrio y aluminio identificables y devuelve únicamente JSON válido según el esquema.",
      "Reglas:",
      "- `tipo` debe ser exactamente: ventana, mampara, puerta o muro_cortina.",
      "- Normaliza `piso` (ej. 'Piso 02') y `zona` (ej. 'Norte', 'Hall Este').",
      "- Conserva las dimensiones con unidad si existen (ej. '2400 x 1500 mm').",
      texto.trim() ? `\nTexto proporcionado:\n${texto.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const contents = filePart ? [prompt, filePart] : [prompt];

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: ELEMENTOS_RESPONSE_SCHEMA,
      },
    });

    const rawJsonText = response.text ?? "{}";
    const parsed = JSON.parse(rawJsonText) as {
      resumen?: string;
      elementos?: unknown;
    };

    const elementos = sanitizeElementos(parsed.elementos);
    const payload: ParsePlanoResponse = {
      elementos,
      resumen:
        typeof parsed.resumen === "string" && parsed.resumen.trim()
          ? parsed.resumen.trim()
          : `Se identificaron ${elementos.length} elementos.`,
      modelo: DEFAULT_MODEL,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Error inesperado al procesar el plano con Gemini.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
