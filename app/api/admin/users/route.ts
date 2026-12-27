import { NextRequest, NextResponse } from "next/server";
import { isAdminRole, normalizeRol } from "@/lib/auth/roles";
import {
  tryCreateAdminClient,
  tryCreateServerClient,
} from "@/lib/supabase/server";

const ALLOWED_ROLES = new Set([
  "propietario",
  "administrador",
  "gerencia",
  "supervisor",
]);

async function requireAdminSession() {
  const supabase = await tryCreateServerClient();
  if (!supabase) {
    return {
      error: NextResponse.json(
        { error: "Supabase no está configurado en el servidor." },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Sesión no autenticada." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilErr } = await supabase
    .from("perfiles")
    .select("id, empresa_id, rol")
    .eq("id", user.id)
    .maybeSingle();

  if (perfilErr || !perfil) {
    return {
      error: NextResponse.json(
        { error: "No se encontró el perfil del usuario." },
        { status: 403 }
      ),
    };
  }

  const rol = normalizeRol(perfil.rol as string | null, false);
  if (!isAdminRole(rol) || !perfil.empresa_id) {
    return {
      error: NextResponse.json(
        {
          error:
            "Permisos insuficientes. Solo administradores o propietarios pueden gestionar usuarios.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    user,
    empresaId: String(perfil.empresa_id),
    rol,
  };
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;

  const adminClient = tryCreateAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor para crear o invitar usuarios.",
      },
      { status: 503 }
    );
  }

  let body: {
    email?: string;
    nombre_completo?: string;
    rol?: string;
    password?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const nombre = body.nombre_completo?.trim() ?? "";
  const rol = body.rol?.trim().toLowerCase() ?? "gerencia";
  const password = body.password?.trim() ?? "";

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Ingresa un correo electrónico válido." },
      { status: 400 }
    );
  }
  if (!nombre) {
    return NextResponse.json(
      { error: "El nombre completo es obligatorio." },
      { status: 400 }
    );
  }
  if (!ALLOWED_ROLES.has(rol)) {
    return NextResponse.json(
      { error: "Rol no permitido." },
      { status: 400 }
    );
  }
  if (password && password.length < 6) {
    return NextResponse.json(
      { error: "La contraseña temporal debe tener al menos 6 caracteres." },
      { status: 400 }
    );
  }

  try {
    let createdUserId: string | null = null;
    let createdAt = new Date().toISOString();

    if (password) {
      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nombre_completo: nombre },
      });
      if (error || !data.user) {
        return NextResponse.json(
          {
            error:
              error?.message ?? "No se pudo crear el usuario en Supabase Auth.",
          },
          { status: 400 }
        );
      }
      createdUserId = data.user.id;
      createdAt = data.user.created_at ?? createdAt;
    } else {
      const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
        email,
        {
          data: { nombre_completo: nombre },
        }
      );
      if (error || !data.user) {
        return NextResponse.json(
          {
            error:
              error?.message ??
              "No se pudo enviar la invitación al correo indicado.",
          },
          { status: 400 }
        );
      }
      createdUserId = data.user.id;
      createdAt = data.user.created_at ?? createdAt;
    }

    const { error: upsertErr } = await adminClient.from("perfiles").upsert(
      {
        id: createdUserId,
        empresa_id: auth.empresaId,
        nombre_completo: nombre,
        rol,
      },
      { onConflict: "id" }
    );

    if (upsertErr) {
      return NextResponse.json(
        {
          error: `Usuario creado en Auth, pero falló al guardar perfil: ${upsertErr.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        usuario: {
          id: createdUserId,
          nombre_completo: nombre,
          email,
          rol,
          created_at: createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error inesperado al registrar usuario.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;

  const adminClient = tryCreateAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor para actualizar roles.",
      },
      { status: 503 }
    );
  }

  let body: { userId?: string; rol?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  const targetUserId = body.userId?.trim() ?? "";
  const nuevoRol = body.rol?.trim().toLowerCase() ?? "";

  if (!targetUserId) {
    return NextResponse.json(
      { error: "userId es obligatorio." },
      { status: 400 }
    );
  }
  if (!ALLOWED_ROLES.has(nuevoRol)) {
    return NextResponse.json(
      { error: "Rol no permitido." },
      { status: 400 }
    );
  }

  const { data, error } = await adminClient
    .from("perfiles")
    .update({ rol: nuevoRol })
    .eq("id", targetUserId)
    .eq("empresa_id", auth.empresaId)
    .select("id, nombre_completo, rol, created_at")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      {
        error:
          error?.message ??
          "No se encontró el usuario en tu empresa o no se pudo actualizar.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({ usuario: data });
}
