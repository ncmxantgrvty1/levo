import Link from "next/link";
import { ObraDetalleClient } from "@/components/planos/ObraDetalleClient";
import { fetchObraDetail } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

interface ObraPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ elemento?: string; tab?: string; plano?: string }>;
}

export default async function ObraDetallePage({
  params,
  searchParams,
}: ObraPageProps) {
  const { id } = await params;
  const { elemento, tab, plano } = await searchParams;
  const data = await fetchObraDetail(id);

  if (!data.proyecto) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Obra no encontrada
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          El proyecto solicitado no existe o no tienes permisos para visualizarlo.
        </p>
        <Link
          href="/obras"
          className="mt-4 px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold"
        >
          Volver a Obras
        </Link>
      </div>
    );
  }

  return (
    <ObraDetalleClient
      requestedProyectoId={id}
      proyecto={data.proyecto}
      planos={data.planos}
      initialPlanosVersiones={data.planosVersiones}
      initialElementos={data.elementos}
      initialHistorial={data.historial}
      initialIncidencias={data.incidencias}
      clientes={data.clientes}
      personal={data.personal}
      asignaciones={data.asignaciones}
      initialSelectedElementoId={elemento ?? null}
      initialTab={tab ?? null}
      initialPlanoId={plano ?? null}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
