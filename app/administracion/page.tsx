import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AdministracionClient } from "@/components/gerencia/AdministracionClient";
import { AppShell } from "@/components/layout/AppShell";
import { getRolLabel, isAdminRole, normalizeRol } from "@/lib/auth/roles";
import { fetchAdministracionData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function AdministracionPage() {
  const data = await fetchAdministracionData();
  const rol = normalizeRol(data.perfil?.rol, data.isDemoMode);

  if (!isAdminRole(rol)) {
    return (
      <AppShell
        isDemoMode={data.isDemoMode}
        userEmail={data.userEmail}
        perfil={data.perfil}
        title="Administración"
        subtitle="Acceso restringido por rol"
      >
        <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Acceso exclusivo para Administración
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Tu rol actual (<strong>{getRolLabel(rol)}</strong>) no tiene
            permisos para administrar usuarios, roles o facturación de la
            empresa.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold"
          >
            Volver al Inicio
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AdministracionClient
      initialEmpresa={data.empresa}
      initialUsuarios={data.usuarios}
      counts={data.counts}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
