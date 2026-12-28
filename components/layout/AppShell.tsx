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
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Backdrop del Drawer móvil */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar unificado: colapsable en desktop + drawer deslizable en móvil */}
      <aside
        aria-label="Navegación principal"
        className={`fixed inset-y-0 left-0 z-50 md:z-30 flex flex-col bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 ${
          mobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 w-72 ${
          sidebarCollapsed ? "md:w-[68px]" : "md:w-64"
        }`}
      >
        <div
          className={`flex items-center h-14 border-b border-slate-200 dark:border-slate-800 shrink-0 ${
            sidebarCollapsed
              ? "md:justify-center md:px-2 justify-between px-4"
              : "justify-between px-4"
          }`}
        >
          <Link
            href="/dashboard"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
            title={sidebarCollapsed ? "Levo — Inicio" : undefined}
          >
            <div className="h-8 w-8 rounded-lg bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
              <Image
                src="/images/levo-isotipo.png"
                alt="Levo"
                width={32}
                height={32}
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? "md:hidden" : ""}`}>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Levo
                </span>
                {isDemoMode && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 leading-none">
                    DEMO
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none mt-1">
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
            className={`hidden md:inline-flex p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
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
            className="md:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Botón expandir cuando está colapsado en escritorio */}
        {sidebarCollapsed && (
          <div className="hidden md:flex justify-center py-2 border-b border-slate-200 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir menú"
              aria-label="Expandir menú"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          {/* Grupo 1: Operaciones */}
          <div className="space-y-0.5">
            <p
              className={`text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2.5 mb-1 mt-1 ${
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
                  className={`flex items-center gap-2.5 h-8 px-2.5 rounded-lg text-sm font-medium leading-none transition-colors ${
                    sidebarCollapsed ? "md:justify-center md:px-0" : ""
                  } ${
                    item.active
                      ? "bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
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
            <div className="h-px bg-slate-200 dark:bg-slate-800 mx-1 my-3" />
          )}

          {/* Grupo 2: Gestión y Análisis */}
          {gestionItems.length > 0 && (
            <div className="space-y-0.5">
              <p
                className={`text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2.5 mb-1 mt-4 ${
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
                    className={`flex items-center justify-between gap-2 h-8 px-2.5 rounded-lg text-sm font-medium leading-none transition-colors ${
                      sidebarCollapsed ? "md:justify-center md:px-0" : ""
                    } ${
                      item.active
                        ? "bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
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
                      <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                        Pronto
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className={sidebarCollapsed ? "md:flex md:justify-center" : ""}>
            <ThemeToggle compact={sidebarCollapsed} />
          </div>

          <div
            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 ${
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
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {perfil.empresa.nombre}
                  </span>
                  {(perfil.empresa.plan || perfil.rol) && (
                    <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 shrink-0">
                      {perfil.empresa.plan || getRolLabel(rol)}
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                {userEmail ?? "Visitante (Demo)"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileDrawerOpen(false)}
                title="Iniciar sesión"
                className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogIn className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Top Header Mobile / Tablet */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xs text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 px-3 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Abrir menú de navegación"
            className="p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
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
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                  {title}
                </p>
              )}
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isDemoMode && (
            <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              DEMO
            </span>
          )}
          <ThemeToggle compact />
          <Link
            href="/login"
            className="touch-target flex items-center justify-center rounded-lg px-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Building2 className="h-4 w-4 mr-1 text-sky-600 dark:text-sky-400" />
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
              <div className="flex items-center gap-2 shrink-0">
                {isDemoMode && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    DEMO
                  </span>
                )}
                {perfil?.empresa?.nombre && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                    {perfil.empresa.nombre} · {getRolLabel(rol)}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-4 md:px-6 lg:px-8 md:py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
