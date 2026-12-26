import { ActividadesClient } from "@/components/gerencia/ActividadesClient";
import { fetchActividadesData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ActividadesPage() {
  const data = await fetchActividadesData();

  return (
    <ActividadesClient
      initialProyectos={data.proyectos}
      initialElementos={data.elementos}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      empresaNombre={data.empresaNombre}
      empresaPlan={data.empresaPlan}
    />
  );
}
