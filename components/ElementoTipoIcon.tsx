"use client";

import React from "react";

interface ElementoTipoIconProps {
  tipo: string;
  className?: string;
}

function normalizeTipoKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");
}

export function ElementoTipoIcon({
  tipo,
  className = "w-4 h-4 shrink-0",
}: ElementoTipoIconProps) {
  const key = normalizeTipoKey(tipo || "");
  const sharedProps: React.SVGProps<SVGSVGElement> = {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 48 48",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  if (key === "puerta") {
    return (
      <svg {...sharedProps}>
        <path d="M10 42V8a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2v34" />
        <line x1="6" y1="42" x2="42" y2="42" />
        <rect x="14" y="10" width="20" height="32" />
        <rect x="18" y="14" width="12" height="10" />
        <rect x="18" y="28" width="12" height="10" />
        <circle cx="30" cy="26" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (key === "ventana") {
    return (
      <svg {...sharedProps}>
        <rect x="8" y="8" width="32" height="28" rx="1" />
        <path d="M5 36h38v4H5z" />
        <line x1="24" y1="8" x2="24" y2="36" />
        <line x1="8" y1="22" x2="40" y2="22" />
        <line x1="12" y1="12" x2="16" y2="16" />
        <line x1="28" y1="26" x2="32" y2="30" />
      </svg>
    );
  }

  if (key === "mampara") {
    return (
      <svg {...sharedProps}>
        <rect x="4" y="6" width="40" height="36" rx="1" />
        <line x1="24" y1="6" x2="24" y2="42" />
        <line x1="4" y1="39" x2="44" y2="39" />
        <line x1="28" y1="21" x2="28" y2="27" />
        <path d="M32 24h8" />
        <path d="M37 21l3 3-3 3" />
        <line x1="9" y1="16" x2="17" y2="10" />
        <line x1="9" y1="22" x2="19" y2="14" />
      </svg>
    );
  }

  if (key === "baranda") {
    return (
      <svg {...sharedProps}>
        <rect x="4" y="14" width="40" height="3" rx="1.5" />
        <line x1="4" y1="38" x2="44" y2="38" />
        <line x1="8" y1="17" x2="8" y2="38" />
        <line x1="24" y1="17" x2="24" y2="38" />
        <line x1="40" y1="17" x2="40" y2="38" />
        <line x1="16" y1="17" x2="16" y2="38" />
        <line x1="32" y1="17" x2="32" y2="38" />
        <line x1="8" y1="33" x2="40" y2="33" />
      </svg>
    );
  }

  if (key === "muro_cortina") {
    return (
      <svg {...sharedProps}>
        <rect x="6" y="4" width="36" height="40" rx="1" />
        <line x1="18" y1="4" x2="18" y2="44" />
        <line x1="30" y1="4" x2="30" y2="44" />
        <line x1="6" y1="14" x2="42" y2="14" />
        <line x1="6" y1="24" x2="42" y2="24" />
        <line x1="6" y1="34" x2="42" y2="34" />
        <line x1="9" y1="11" x2="15" y2="7" />
        <line x1="21" y1="21" x2="27" y2="17" />
        <line x1="33" y1="31" x2="39" y2="27" />
        <line x1="9" y1="41" x2="15" y2="37" />
      </svg>
    );
  }

  // Fallback genérico
  return (
    <svg {...sharedProps}>
      <rect x="8" y="8" width="32" height="32" rx="3" />
      <line x1="16" y1="16" x2="32" y2="16" />
      <line x1="16" y1="24" x2="32" y2="24" />
      <line x1="16" y1="32" x2="26" y2="32" />
    </svg>
  );
}
