"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ClipboardList,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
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

export function AppShell({
  children,
  activeProyectoId = "11111111-1111-4111-8111-111111111101",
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

  const navItems = [
    {
      href: "/dashboard",
      label: "Gerencia",
      shortLabel: "Gerencia",
      icon: LayoutDashboard,
      active: pathname === "/dashboard" || pathname === "/",
    },
    {
      href: `/obras/${activeProyectoId}`,
      label: "Planos en obra",
      shortLabel: "Planos",
      icon: MapPin,
      active: pathname.startsWith("/obras/"),
    },
    {
      href: "/actividades",
      label: "Actividades y retrasos",
      shortLabel: "Actividades",
      icon: ClipboardList,
      active: pathname.startsWith("/actividades"),
    },
  ];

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
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-slate-900 dark:bg-slate-900/95 text-slate-100 border-r border-slate-800 z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800">
          <div className="h-9 w-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">levo</span>
            <p className="text-[11px] text-slate-400 leading-none">
              Vidrio &amp; Aluminio
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  item.active
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <ThemeToggle />

          {isDemoMode && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
              Sandbox local activo. Tus cambios se guardan solo en este navegador.
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-800/60">
            <div className="min-w-0 flex-1">
              {perfil?.empresa?.nombre && (
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-xs font-bold text-white truncate">
                    {perfil.empresa.nombre}
                  </span>
                  {(perfil.empresa.plan || perfil.rol) && (
                    <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 shrink-0">
                      {perfil.empresa.plan || perfil.rol}
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs font-medium text-slate-300 truncate">
                {userEmail ?? "Visitante (Demo)"}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {perfil?.nombre_completo
                  ? `${perfil.nombre_completo}${perfil.rol && perfil.empresa?.plan ? ` · ${perfil.rol}` : ""}`
                  : userEmail
                  ? "Sesión Supabase"
                  : "Almacenamiento local"}
              </p>
            </div>
            {userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                title="Cerrar sesión"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href="/login"
                title="Iniciar sesión"
                className="p-2 rounded-lg text-sky-400 hover:text-sky-300 hover:bg-slate-700 transition-colors"
              >
                <LogIn className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Top Header Mobile / Tablet */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 px-4 h-14 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
            <Layers className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="font-bold text-base tracking-tight">levo</span>
            {title && (
              <p className="text-[11px] text-slate-300 truncate max-w-[190px]">
                {title}
              </p>
            )}
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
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
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 pb-20 md:pb-8">
        {isDemoMode && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2.5 md:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-950 dark:text-amber-200">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                <span>
                  Modo Demo Interactivo — Tus cambios se guardan solo en este navegador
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
              <div>
                {title && (
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-4 md:px-6 lg:px-8 md:py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Bottom Navigation Mobile / Tablet (uso con una mano en obra) */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-lg flex items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-semibold transition-colors ${
                item.active
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Icon className={`h-5 w-5 ${item.active ? "stroke-[2.4]" : ""}`} />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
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
