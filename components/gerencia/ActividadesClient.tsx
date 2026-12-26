"use client";

import React from "react";
import { SeguimientoClient } from "@/components/gerencia/SeguimientoClient";
import type {
  AsignacionPersonal,
  Elemento,
  HistorialElemento,
  PerfilUsuario,
  Personal,
  Proyecto,
} from "@/lib/types/levo";

interface ActividadesClientProps {
  initialProyectos: Proyecto[];
  initialElementos: Elemento[];
  initialHistorial?: HistorialElemento[];
  initialPersonal?: Personal[];
  initialAsignaciones?: AsignacionPersonal[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
}

export function ActividadesClient({
  initialProyectos,
  initialElementos,
  initialHistorial = [],
  initialPersonal = [],
  initialAsignaciones = [],
  isDemoMode,
  userEmail,
  perfil,
}: ActividadesClientProps) {
  return (
    <SeguimientoClient
      initialProyectos={initialProyectos}
      initialElementos={initialElementos}
      initialHistorial={initialHistorial}
      initialPersonal={initialPersonal}
      initialAsignaciones={initialAsignaciones}
      initialFilter="todos"
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title="Actividades y Retrasos"
      subtitle="Seguimiento operativo, bloqueos de frente y reposiciones en obra"
    />
  );
}
