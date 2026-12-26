import { DashboardClient } from "@/components/gerencia/DashboardClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await fetchDashboardData();

  return (
    <DashboardClient
      proyectos={data.proyectos}
      elementos={data.elementos}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      empresaNombre={data.empresaNombre}
      empresaPlan={data.empresaPlan}
    />
  );
}
