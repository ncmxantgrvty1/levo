"use client";

import React from "react";
import { SeguimientoClient } from "@/components/gerencia/SeguimientoClient";
import type {
  Elemento,
  HistorialElemento,
  PerfilUsuario,
  Proyecto,
} from "@/lib/types/levo";

interface ActividadesClientProps {
  initialProyectos: Proyecto[];
  initialElementos: Elemento[];
  initialHistorial?: HistorialElemento[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function ActividadesClient({
  initialProyectos,
  initialElementos,
  initialHistorial = [],
  isDemoMode,
  userEmail,
  perfil,
}: ActividadesClientProps) {
  return (
    <SeguimientoClient
      initialProyectos={initialProyectos}
      initialElementos={initialElementos}
      initialHistorial={initialHistorial}
      initialFilter="todos"
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Actividades y Retrasos"
      subtitle="Seguimiento operativo, bloqueos de frente y reposiciones en obra"
    />
  );
}
