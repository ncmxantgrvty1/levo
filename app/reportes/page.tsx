import { ReportesPreviewClient } from "@/components/gerencia/ReportesPreviewClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ReportesPage() {
  const data = await fetchDashboardData();

  return (
    <ReportesPreviewClient
      proyectos={data.proyectos}
      planos={data.planos}
      elementos={data.elementos}
      historial={data.historial}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
