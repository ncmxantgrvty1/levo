import { ComingSoonModule } from "@/components/layout/ComingSoonModule";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const data = await fetchDashboardData();

  return (
    <ComingSoonModule
      title="Clientes"
      subtitle="CRM especializado en constructoras, inmobiliarias y clientes directos"
      olaLabel="Ola 2"
      description="Centraliza empresas y personas naturales con datos fiscales (RUC, DNI o CE), contactos principales y secundarios, clasificación comercial y trazabilidad automática de todas las obras ejecutadas."
      capabilities={[
        "Empresas y personas con RUC, DNI o CE",
        "Contactos principales y secundarios por obra",
        "Clasificación (Constructora, Inmobiliaria, Particular)",
        "Historial de obras y avance acumulado por cliente",
      ]}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
