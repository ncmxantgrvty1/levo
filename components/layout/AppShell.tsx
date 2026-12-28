"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import {
  canAccessModule,
  getRolLabel,
  normalizeRol,
  type LevoModuleKey,
} from "@/lib/auth/roles";
import { resetDemoData } from "@/lib/demo/demo-store";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import type { PerfilUsuario } from "@/lib/types/levo";

interface AppShellProps {
  children: React.ReactNode;
  activeProyectoId?: string;
  userEmail?: string | null;
  perfil?: PerfilUsuario | null;
  isDemoMode?: boolean;
  title?: string;
  subtitle?: string;
  onResetDemo?: () => void;
}

interface NavItem {
  key: LevoModuleKey;
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  group: "operaciones" | "gestion";
  soon?: boolean;
}

export function AppShell({
  children,
  userEmail,
  perfil,
  isDemoMode = false,
  title,
  subtitle,
  onResetDemo,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [accesoModalOpen, setAccesoModalOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const rol = useMemo(
    () => normalizeRol(perfil?.rol, isDemoMode),
    [perfil?.rol, isDemoMode]
  );

  const allNavItems = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [
      {
        key: "inicio",
        href: "/dashboard",
        label: "Inicio",
        shortLabel: "Inicio",
        icon: LayoutDashboard,
        active: pathname === "/dashboard" || pathname === "/",
        group: "operaciones",
      },
      {
        key: "obras",
        href: "/obras",
        label: "Obras",
        shortLabel: "Obras",
        icon: Building2,
        active: pathname === "/obras" || pathname.startsWith("/obras/"),
        group: "operaciones",
      },
      {
        key: "planos",
        href: "/planos",
        label: "Planos",
        shortLabel: "Planos",
        icon: MapPin,
        active: pathname.startsWith("/planos"),
        group: "operaciones",
      },
      {
        key: "seguimiento",
        href: "/seguimiento",
        label: "Seguimiento",
        shortLabel: "Seguim.",
        icon: ClipboardList,
        active:
          pathname.startsWith("/seguimiento") ||
          pathname.startsWith("/actividades"),
        group: "operaciones",
      },
      {
        key: "clientes",
        href: "/clientes",
        label: "Clientes",
        shortLabel: "Clientes",
        icon: Briefcase,
        active: pathname.startsWith("/clientes"),
        group: "gestion",
      },
      {
        key: "equipo",
        href: "/equipo",
        label: "Equipo",
        shortLabel: "Equipo",
        icon: Users,
        active: pathname.startsWith("/equipo"),
        group: "gestion",
      },
      {
        key: "reportes",
        href: "/reportes",
        label: "Reportes",
        shortLabel: "Reportes",
        icon: BarChart3,
        active: pathname.startsWith("/reportes"),
        group: "gestion",
      },
      {
        key: "administracion",
        href: "/administracion",
        label: "Administración",
        shortLabel: "Admin",
        icon: Settings,
        active: pathname.startsWith("/administracion"),
        group: "gestion",
      },
    ];

    return items.filter((item) => canAccessModule(rol, item.key));
  }, [pathname, rol]);

  const operacionesItems = useMemo(
    () => allNavItems.filter((item) => item.group === "operaciones"),
    [allNavItems]
  );

  const gestionItems = useMemo(
    () => allNavItems.filter((item) => item.group === "gestion"),
    [allNavItems]
  );

  async function handleSignOut() {
    const supabase = tryCreateBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  function handleResetDemo() {
    resetDemoData();
    onResetDemo?.();
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Backdrop del Drawer móvil */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar unificado: colapsable en desktop + drawer deslizable en móvil */}
      <aside
        aria-label="Navegación principal"
        className={`fixed inset-y-0 left-0 z-50 md:z-30 flex flex-col bg-slate-900 dark:bg-slate-900/95 text-slate-100 border-r border-slate-800 transition-all duration-200 ${
          mobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 w-72 ${
          sidebarCollapsed ? "md:w-[68px]" : "md:w-64"
        }`}
      >
        <div
          className={`flex items-center h-16 border-b border-slate-800 shrink-0 ${
            sidebarCollapsed
              ? "md:justify-center md:px-2 justify-between px-4"
              : "justify-between px-4"
          }`}
        >
          <Link
            href="/dashboard"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex items-center gap-3 min-w-0"
            title={sidebarCollapsed ? "Levo — Inicio" : undefined}
          >
            <div className="h-9 w-9 rounded-lg bg-slate-950 border border-slate-700/80 overflow-hidden shrink-0">
              <Image
                src="/images/levo-isotipo.png"
                alt="Levo"
                width={36}
                height={36}
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <div className={sidebarCollapsed ? "md:hidden" : ""}>
              <span className="text-lg font-bold tracking-tight text-white">
                Levo
              </span>
              <p className="text-[11px] text-slate-400 leading-none">
                Vidrio &amp; Aluminio
              </p>
            </div>
          </Link>

          {/* Botón colapsar/expandir en escritorio */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            title={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
            aria-label={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
            className={`hidden md:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ${
              sidebarCollapsed ? "md:hidden" : ""
            }`}
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>

          {/* Botón cerrar en móvil */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Cerrar menú"
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Botón expandir cuando está colapsado en escritorio */}
        {sidebarCollapsed && (
          <div className="hidden md:flex justify-center py-2 border-b border-slate-800/80">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir menú"
              aria-label="Expandir menú"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-4">
          {/* Grupo 1: Operaciones */}
          <div className="space-y-1">
            <p
              className={`px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 ${
                sidebarCollapsed ? "md:hidden" : ""
              }`}
            >
              Operaciones
            </p>
            {operacionesItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    sidebarCollapsed ? "md:justify-center md:px-0" : ""
                  } ${
                    item.active
                      ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span
                    className={`truncate ${
                      sidebarCollapsed ? "md:hidden" : ""
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Separador sutil */}
          {gestionItems.length > 0 && (
            <div className="h-px bg-slate-800/80 mx-1" />
          )}

          {/* Grupo 2: Gestión y Análisis */}
          {gestionItems.length > 0 && (
            <div className="space-y-1">
              <p
                className={`px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 ${
                  sidebarCollapsed ? "md:hidden" : ""
                }`}
              >
                Gestión y Análisis
              </p>
              {gestionItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      sidebarCollapsed ? "md:justify-center md:px-0" : ""
                    } ${
                      item.active
                        ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                        : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span
                        className={`truncate ${
                          sidebarCollapsed ? "md:hidden" : ""
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {item.soon && !sidebarCollapsed && (
                      <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                        Pronto
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-2.5 border-t border-slate-800 space-y-2 shrink-0">
          <div className={sidebarCollapsed ? "md:flex md:justify-center" : ""}>
            <ThemeToggle compact={sidebarCollapsed} />
          </div>

          {isDemoMode && (
            <div
              className={`px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs ${
                sidebarCollapsed ? "md:hidden" : ""
              }`}
            >
              Sandbox local activo. Tus cambios se guardan solo en este navegador.
            </div>
          )}

          <div
            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-800/60 ${
              sidebarCollapsed ? "md:justify-center md:px-1.5" : "justify-between"
            }`}
          >
            <div
              className={`min-w-0 flex-1 ${
                sidebarCollapsed ? "md:hidden" : ""
              }`}
            >
              {perfil?.empresa?.nombre && (
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-xs font-bold text-white truncate">
                    {perfil.empresa.nombre}
                  </span>
                  {(perfil.empresa.plan || perfil.rol) && (
                    <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 shrink-0">
                      {perfil.empresa.plan || getRolLabel(rol)}
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs font-medium text-slate-300 truncate">
                {userEmail ?? "Visitante (Demo)"}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {perfil?.nombre_completo
                  ? `${perfil.nombre_completo} · ${getRolLabel(rol)}`
                  : userEmail
                  ? `Sesión Supabase · ${getRolLabel(rol)}`
                  : "Almacenamiento local"}
              </p>
            </div>
            {userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                title="Cerrar sesión"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileDrawerOpen(false)}
                title="Iniciar sesión"
                className="p-2 rounded-lg text-sky-400 hover:text-sky-300 hover:bg-slate-700 transition-colors shrink-0"
              >
                <LogIn className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Top Header Mobile / Tablet */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 px-3 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Abrir menú de navegación"
            className="p-2 -ml-1 rounded-lg text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-slate-950 border border-slate-700/80 overflow-hidden shrink-0">
              <Image
                src="/images/levo-isotipo.png"
                alt="Levo"
                width={28}
                height={28}
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-bold text-sm tracking-tight">Levo</span>
              {title && (
                <p className="text-[11px] text-slate-300 truncate max-w-[160px]">
                  {title}
                </p>
              )}
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isDemoMode && (
            <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Demo
            </span>
          )}
          <ThemeToggle compact />
          <Link
            href="/login"
            className="touch-target flex items-center justify-center rounded-lg px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Building2 className="h-4 w-4 mr-1 text-sky-400" />
            {userEmail ? "Cuenta" : "Acceder"}
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 pb-8 transition-[padding] duration-200 ${
          sidebarCollapsed ? "md:pl-[68px]" : "md:pl-64"
        }`}
      >
        {isDemoMode && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2.5 md:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-950 dark:text-amber-200">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                <span>
                  Modo Demo Interactivo — Tus cambios se guardan solo en este
                  navegador
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-100/70 dark:hover:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reiniciar demo
                </button>
                <button
                  type="button"
                  onClick={() => setAccesoModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Solicitar acceso
                </button>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Iniciar sesión
                </Link>
              </div>
            </div>
          </div>
        )}

        {(title || subtitle) && (
          <div className="hidden md:block bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-4">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
              <div className="min-w-0">
                {title && (
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
              {perfil?.empresa?.nombre && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                    {perfil.empresa.nombre} · {getRolLabel(rol)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-4 md:px-6 lg:px-8 md:py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Modal de acceso bajo invitación */}
      {accesoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setAccesoModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Acceso bajo invitación
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Uso con base de datos real en Supabase
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccesoModalOpen(false)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Las cuentas para obras reales de <strong>levo</strong> se habilitan
              únicamente bajo invitación desde administración. Puedes seguir
              probando todas las funciones en el Modo Demo local o solicitar tu
              credencial al equipo técnico.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <a
                href="mailto:soporte@levo.pe?subject=Solicitud%20de%20acceso%20a%20levo"
                className="flex-1 h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Mail className="h-4 w-4" />
                Solicitar por correo
              </a>
              <Link
                href="/login"
                onClick={() => setAccesoModalOpen(false)}
                className="flex-1 h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                Ir a Iniciar sesión
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
