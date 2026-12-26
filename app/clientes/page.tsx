import { ClientesClient } from "@/components/gerencia/ClientesClient";
import { fetchClientesData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const data = await fetchClientesData();

  return (
    <ClientesClient
      initialClientes={data.clientes}
      initialContactos={data.contactos}
      proyectos={data.proyectos}
      elementos={data.elementos}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
