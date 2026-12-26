"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { TablaRetrasos } from "@/components/gerencia/TablaRetrasos";
import {
  DEMO_UPDATED_EVENT,
  loadDemoState,
} from "@/lib/demo/demo-store";
import type { Elemento, Proyecto } from "@/lib/types/levo";

interface ActividadesClientProps {
  initialProyectos: Proyecto[];
  initialElementos: Elemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  empresaNombre?: string | null;
  empresaPlan?: string | null;
}

export function ActividadesClient({
  initialProyectos,
  initialElementos,
  isDemoMode,
  userEmail,
  empresaNombre,
  empresaPlan,
}: ActividadesClientProps) {
  const [proyectos, setProyectos] = useState<Proyecto[]>(initialProyectos);
  const [elementos, setElementos] = useState<Elemento[]>(initialElementos);

  useEffect(() => {
    if (!isDemoMode) return;

    const syncFromDemo = () => {
      const state = loadDemoState();
      setProyectos(state.proyectos);
      setElementos(state.elementos);
    };

    syncFromDemo();
    window.addEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
    return () => window.removeEventListener(DEMO_UPDATED_EVENT, syncFromDemo);
  }, [isDemoMode]);

  return (
    <AppShell
      activeProyectoId={proyectos[0]?.id}
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      empresaNombre={empresaNombre}
      empresaPlan={empresaPlan}
      title="Actividades y Retrasos"
      subtitle="Seguimiento operativo, bloqueos de frente y reposiciones en obra"
    >
      <TablaRetrasos
        elementos={elementos}
        proyectos={proyectos}
        initialFilter="todos"
      />
    </AppShell>
  );
}
