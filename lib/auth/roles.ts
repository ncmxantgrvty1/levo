export type LevoRol =
  | "propietario"
  | "administrador"
  | "gerencia"
  | "supervisor";

export type LevoModuleKey =
  | "inicio"
  | "obras"
  | "planos"
  | "seguimiento"
  | "clientes"
  | "equipo"
  | "reportes"
  | "administracion";

/**
 * Normaliza el rol almacenado en `public.perfiles.rol`.
 * En Modo Demo (sin usuario autenticado) habilita vista completa de exploración.
 */
export function normalizeRol(
  rawRol?: string | null,
  isDemoMode = false
): LevoRol {
  if (!rawRol && isDemoMode) {
    return "propietario";
  }

  const val = String(rawRol ?? "")
    .trim()
    .toLowerCase();

  if (
    val.includes("prop") ||
    val.includes("owner") ||
    val.includes("dueño") ||
    val.includes("dueno")
  ) {
    return "propietario";
  }
  if (val.includes("admin")) {
    return "administrador";
  }
  if (
    val.includes("sup") ||
    val.includes("residente") ||
    val.includes("campo") ||
    val.includes("instal") ||
    val.includes("oper")
  ) {
    return "supervisor";
  }
  if (val.includes("geren") || val.includes("direc") || val.includes("jefe")) {
    return "gerencia";
  }

  // Respaldo seguro para perfiles autenticados sin rol explícito asignado aún
  return "gerencia";
}

export function getRolLabel(rol: LevoRol): string {
  switch (rol) {
    case "propietario":
      return "Propietario";
    case "administrador":
      return "Administrador";
    case "gerencia":
      return "Gerencia";
    case "supervisor":
      return "Supervisor";
  }
}

export function canAccessModule(
  rol: LevoRol,
  moduleKey: LevoModuleKey
): boolean {
  if (rol === "propietario" || rol === "administrador") {
    return true;
  }

  if (rol === "gerencia") {
    return moduleKey !== "administracion";
  }

  // Supervisor / Responsable en campo
  return (
    moduleKey === "inicio" ||
    moduleKey === "obras" ||
    moduleKey === "planos" ||
    moduleKey === "seguimiento" ||
    moduleKey === "equipo"
  );
}

export function isAdminRole(rol: LevoRol): boolean {
  return rol === "propietario" || rol === "administrador";
}
