import { ComingSoonModule } from "@/components/layout/ComingSoonModule";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function EquipoPage() {
  const data = await fetchDashboardData();

  return (
    <ComingSoonModule
      title="Equipo"
      subtitle="Gestión de personal interno, cuadrillas y servicios externos"
      olaLabel="Ola 2"
      description="Administra el registro laboral de tu equipo técnico, producción e instaladores separado de las cuentas de usuario en LEVO, con asignaciones por obra/nivel e historial de participación."
      capabilities={[
        "Personal interno y cuadrillas externas",
        "Áreas: Gerencia, Ingeniería, Producción e Instalación",
        "Asignación de responsables por obra y nivel",
        "Vínculo opcional con cuentas de usuario LEVO",
      ]}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
