import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ComingSoonModule } from "@/components/layout/ComingSoonModule";
import { getRolLabel, isAdminRole, normalizeRol } from "@/lib/auth/roles";
import { fetchDashboardData } from "@/lib/supabase/queries";

export const dynamic = "force-dynamic";

export default async function AdministracionPage() {
  const data = await fetchDashboardData();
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
    <ComingSoonModule
      title="Administración"
      subtitle="Configuración empresarial, usuarios, roles e invitaciones"
      olaLabel="Ola 3"
      description={
        data.perfil?.empresa?.nombre
          ? `Gestiona la configuración de ${data.perfil.empresa.nombre}${
              data.perfil.empresa.plan
                ? ` (Plan ${data.perfil.empresa.plan})`
                : ""
            }, invitaciones de equipo, roles de acceso y parámetros de suscripción.`
          : "Gestiona los datos de tu empresa, invitaciones de usuarios, matriz de permisos por rol, seguridad y suscripción multiempresa."
      }
      capabilities={[
        "Datos generales y branding de la empresa",
        "Gestión de usuarios activos y asignación de roles",
        "Invitaciones seguras por correo (solo administradores)",
        "Control de plan, límites y facturación",
      ]}
      isDemoMode={data.isDemoMode}
      userEmail={data.userEmail}
      perfil={data.perfil}
    />
  );
}
