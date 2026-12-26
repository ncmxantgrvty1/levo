"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type { PerfilUsuario } from "@/lib/types/levo";

interface ComingSoonModuleProps {
  title: string;
  subtitle: string;
  olaLabel: string;
  description: string;
  capabilities: string[];
  isDemoMode: boolean;
  userEmail: string | null;
  perfil?: PerfilUsuario | null;
  extraAction?: React.ReactNode;
}

export function ComingSoonModule({
  title,
  subtitle,
  olaLabel,
  description,
  capabilities,
  isDemoMode,
  userEmail,
  perfil,
  extraAction,
}: ComingSoonModuleProps) {
  return (
    <AppShell
      isDemoMode={isDemoMode}
      userEmail={userEmail}
      perfil={perfil}
      title={title}
      subtitle={subtitle}
    >
      <div className="max-w-3xl mx-auto">
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-semibold">
              <Clock className="h-3.5 w-3.5" />
              Próximamente · {olaLabel}
            </span>

            {extraAction}
          </div>

          <div className="space-y-2">
            <div className="inline-flex h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 items-center justify-center text-sky-600 dark:text-sky-400">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Módulo {title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {description}
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Capacidades planificadas
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Link
              href="/dashboard"
              className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              Ir al Inicio Ejecutivo
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/obras"
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              Explorar Obras
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
