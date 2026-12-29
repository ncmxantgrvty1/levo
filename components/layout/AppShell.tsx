"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  Building2,
  Check,
  ClipboardList,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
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
  headerAction?: React.ReactNode;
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
  headerAction,
  onResetDemo,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [demoResetDone, setDemoResetDone] = useState(false);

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
    if (!isDemoMode) return;
    resetDemoData();
    onResetDemo?.();
    setDemoResetDone(true);
    setMobileDrawerOpen(false);
    router.refresh();
    window.setTimeout(() => {
      setDemoResetDone(false);
    }, 2000);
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

        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          {/* Grupo 1: Operaciones */}
          <div className="space-y-0.5">
            <p
              className={`text-[11px] font-medium leading-normal overflow-visible text-slate-500 dark:text-slate-400 px-2.5 mt-1 mb-2 ${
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
                  className={`flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg text-sm font-medium leading-normal transition-colors ${
                    sidebarCollapsed ? "md:justify-center md:px-0" : ""
                  } ${
                    item.active
                      ? "bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span
                    className={`leading-normal overflow-visible ${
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
                className={`text-[11px] font-medium leading-normal overflow-visible text-slate-500 dark:text-slate-400 px-2.5 mt-5 mb-2 ${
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
                    className={`flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg text-sm font-medium leading-normal transition-colors ${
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
                        className={`leading-normal overflow-visible ${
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
          {isDemoMode && !userEmail && (
            <button
              type="button"
              onClick={handleResetDemo}
              title="Restablecer demo"
              aria-label="Restablecer demo"
              className={`w-full flex items-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors border ${
                sidebarCollapsed ? "md:justify-center md:px-0" : "justify-start"
              } ${
                demoResetDone
                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                  : "text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {demoResetDone ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className={sidebarCollapsed ? "md:hidden" : ""}>
                {demoResetDone ? "Demo restablecido" : "Restablecer demo"}
              </span>
            </button>
          )}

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

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 pb-8 transition-[padding] duration-200 ${
          sidebarCollapsed ? "md:pl-[68px]" : "md:pl-64"
        }`}
      >
        {/* Top bar minimalista: toggle sidebar / hamburguesa, tema y píldora DEMO */}
        <header className="sticky top-0 z-30 h-14 flex items-center justify-between px-4 md:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xs">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Abrir menú de navegación"
              className="md:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
              aria-label={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
              className="hidden md:inline-flex items-center justify-center p-1.5 -ml-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            {isDemoMode && (
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                DEMO
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-5 md:px-6 lg:px-8 md:py-6 max-w-7xl w-full mx-auto">
          {(title || subtitle || headerAction) && (
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="min-w-0">
                {title && (
                  <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-slate-900 dark:text-white">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {subtitle}
                  </p>
                )}
              </div>
              {headerAction && (
                <div className="shrink-0">{headerAction}</div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
