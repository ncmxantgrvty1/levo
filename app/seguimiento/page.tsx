import { SeguimientoClient } from "@/components/gerencia/SeguimientoClient";
import { fetchDashboardData } from "@/lib/supabase/queries";
import type { EstadoElemento } from "@/lib/types/levo";

export const dynamic = "force-dynamic";

interface SeguimientoPageProps {
  searchParams: Promise<{ estado?: string }>;
}

function parseInitialFilter(
  raw?: string
): "todos" | "retrasos" | EstadoElemento {
  if (
    raw === "retrasos" ||
    raw === "pendiente" ||
    raw === "en_sitio" ||
    raw === "en_proceso" ||
    raw === "instalado" ||
    raw === "observado"
  ) {
    return raw;
  }
  return "todos";
}

export default async function SeguimientoPage({
  searchParams,
}: SeguimientoPageProps) {
  const [{ estado }, data] = await Promise.all([
    searchParams,
    fetchDashboardData(),
  ]);

  return (
    <SeguimientoClient
      initialProyectos={data.proyectos}
      initialPlanos={data.planos}
      initialElementos={data.elementos}
      initialHistorial={data.historial}
      initialPersonal={data.personal}
      initialAsignaciones={data.asignaciones}
      initialIncidencias={data.incidencias}
      initialFilter={parseInitialFilter(estado)}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
