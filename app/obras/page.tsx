import { ObrasPortfolioClient } from "@/components/gerencia/ObrasPortfolioClient";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

interface ObrasPageProps {
  searchParams: Promise<{ estado?: string; filtro?: string }>;
}

export default async function ObrasPage({ searchParams }: ObrasPageProps) {
  const [{ estado, filtro }, data] = await Promise.all([
    searchParams,
    fetchDashboardData(),
  ]);

  return (
    <ObrasPortfolioClient
      proyectos={data.proyectos}
      planos={data.planos}
      elementos={data.elementos}
      historial={data.historial}
      clientes={data.clientes}
      initialEstado={estado}
      initialFiltro={filtro}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
