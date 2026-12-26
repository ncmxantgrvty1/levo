import { DashboardClient } from "@/components/gerencia/DashboardClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await fetchDashboardData();

  return (
    <DashboardClient
      proyectos={data.proyectos}
      planos={data.planos}
      elementos={data.elementos}
      historial={data.historial}
      clientes={data.clientes}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
