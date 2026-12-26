import { EquipoClient } from "@/components/gerencia/EquipoClient";
import { fetchEquipoData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function EquipoPage() {
  const data = await fetchEquipoData();

  return (
    <EquipoClient
      initialPersonal={data.personal}
      initialAsignaciones={data.asignaciones}
      proyectos={data.proyectos}
      planos={data.planos}
      elementos={data.elementos}
      perfilesDisponibles={data.perfilesDisponibles}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
