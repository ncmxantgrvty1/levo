import { AppShell } from "@/components/layout/AppShell";
import { TablaRetrasos } from "@/components/gerencia/TablaRetrasos";
import { fetchActividadesData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ActividadesPage() {
  const data = await fetchActividadesData();

  return (
    <AppShell
      activeProyectoId={data.proyectos[0]?.id}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      title="Actividades y Retrasos"
      subtitle="Seguimiento operativo, bloqueos de frente y reposiciones en obra"
    >
      <TablaRetrasos
        elementos={data.elementos}
        proyectos={data.proyectos}
        initialFilter="todos"
      />
    </AppShell>
  );
}
