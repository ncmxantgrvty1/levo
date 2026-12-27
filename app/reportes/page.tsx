import { ReportesClient } from "@/components/gerencia/ReportesClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ReportesPage() {
  const data = await fetchDashboardData();

  return (
    <ReportesClient
      proyectos={data.proyectos}
      planos={data.planos}
      elementos={data.elementos}
      historial={data.historial}
      personal={data.personal}
      asignaciones={data.asignaciones}
      incidencias={data.incidencias}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
