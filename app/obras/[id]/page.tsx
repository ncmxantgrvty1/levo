import Link from "next/link";
import { ObraDetalleClient } from "@/components/planos/ObraDetalleClient";
import { fetchObraDetail } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

interface ObraPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ elemento?: string }>;
}

export default async function ObraDetallePage({
  params,
  searchParams,
}: ObraPageProps) {
  const { id } = await params;
  const { elemento } = await searchParams;
  const data = await fetchObraDetail(id);

  if (!data.proyecto) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">Obra no encontrada</h1>
        <p className="text-sm text-slate-500 mt-1">
          El proyecto solicitado no existe o no tienes permisos para visualizarlo.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
        >
          Volver al panel gerencial
        </Link>
      </div>
    );
  }

  return (
    <ObraDetalleClient
      requestedProyectoId={id}
      proyecto={data.proyecto}
      planos={data.planos}
      initialElementos={data.elementos}
      initialHistorial={data.historial}
      initialSelectedElementoId={elemento ?? null}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      empresaNombre={data.empresaNombre}
      empresaPlan={data.empresaPlan}
    />
  );
}
