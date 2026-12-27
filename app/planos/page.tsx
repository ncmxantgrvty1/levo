import { PlanosHubClient } from "@/components/planos/PlanosHubClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function PlanosPage() {
  const data = await fetchDashboardData();

  return (
    <PlanosHubClient
      proyectos={data.proyectos}
      planos={data.planos}
      planosVersiones={data.planosVersiones}
      elementos={data.elementos}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
