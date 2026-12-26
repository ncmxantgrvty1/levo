import { ActividadesClient } from "@/components/gerencia/ActividadesClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ActividadesPage() {
  const data = await fetchDashboardData();

  return (
    <ActividadesClient
      initialProyectos={data.proyectos}
      initialElementos={data.elementos}
      initialHistorial={data.historial}
      initialPersonal={data.personal}
      initialAsignaciones={data.asignaciones}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
