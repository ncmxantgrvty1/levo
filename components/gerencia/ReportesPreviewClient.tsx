"use client";

import React, { useEffect, useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { ComingSoonModule } from "@/components/layout/ComingSoonModule";
import { DEMO_UPDATED_EVENT, loadDemoState } from "@/lib/demo/demo-store";
import type {
  Elemento,
  HistorialElemento,
  PerfilUsuario,
  Plano,
  Proyecto,
} from "@/lib/types/levo";
import { exportReporteGerencialPdf } from "@/lib/utils/pdf-report";

interface ReportesPreviewClientProps {
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function ReportesPreviewClient({
  proyectos,
  planos,
  elementos,
  historial,
  isDemoMode,
  userEmail,
  perfil,
}: ReportesPreviewClientProps) {
  const [proyectosList, setProyectosList] = useState<Proyecto[]>(proyectos);
  const [planosList, setPlanosList] = useState<Plano[]>(planos);
  const [elementosList, setElementosList] = useState<Elemento[]>(elementos);
  const [historialList, setHistorialList] =
    useState<HistorialElemento[]>(historial);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!isDemoMode) return;

    const sync = () => {
      const state = loadDemoState();
      setProyectosList(state.proyectos);
      setPlanosList(state.planos);
      setElementosList(state.elementos);
      setHistorialList(state.historial);
    };

    sync();
    window.addEventListener(DEMO_UPDATED_EVENT, sync);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, sync);
  }, [isDemoMode]);

  function handleExportPdf() {
    setExporting(true);
    try {
      exportReporteGerencialPdf({
        empresaNombre: perfil?.empresa?.nombre ?? null,
        isDemoMode,
        proyectos: proyectosList,
        planos: planosList,
        elementos: elementosList,
        historial: historialList,
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <ComingSoonModule
      title="Reportes"
      subtitle="Centro de inteligencia gerencial, productividad y cumplimiento"
      olaLabel="Ola 3"
      description="Próximamente contará con tableros analíticos comparativos por obra, nivel, departamento y cuadrilla, junto con exportación en CSV. Mientras tanto, ya puedes descargar el Reporte Gerencial completo en PDF."
      capabilities={[
        "Avance comparativo por obra, nivel y departamento",
        "Productividad por cuadrilla y tasa de observaciones",
        "Cumplimiento de hitos vs. curva planificada",
        "Exportación avanzada a PDF y CSV para Excel",
      ]}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      extraAction={
        proyectosList.length > 0 ? (
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="h-9 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            Exportar Reporte Gerencial (PDF)
          </button>
        ) : null
      }
    />
  );
}
