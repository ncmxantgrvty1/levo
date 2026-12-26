import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  sortPlanosPorPiso,
  type Elemento,
  type HistorialElemento,
  type Plano,
  type Proyecto,
} from "@/lib/types/levo";
import {
  calcularProyeccionObra,
  calcularResumenAvance,
  type ProyeccionObra,
} from "@/lib/utils/avance";

export interface GenerarReportePdfInput {
  empresaNombre?: string | null;
  isDemoMode: boolean;
  proyectos: Proyecto[];
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY?: number };
};

function formatDateShort(iso?: string | null): string {
  if (!iso) return "Por definir";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDesviacion(proyeccion: ProyeccionObra): string {
  if (proyeccion.estadoCronograma === "completada") {
    if (proyeccion.diasDesviacion > 0) {
      return `Completada (+${proyeccion.diasDesviacion}d)`;
    }
    return "Completada";
  }
  if (proyeccion.estadoCronograma === "retraso") {
    return `+${proyeccion.diasDesviacion} d retraso`;
  }
  if (proyeccion.estadoCronograma === "en_plazo") {
    const holgura = Math.abs(proyeccion.diasDesviacion);
    return holgura > 0 ? `-${holgura} d holgura` : "En plazo";
  }
  return "Sin datos";
}

function getLastY(doc: JsPdfWithAutoTable, fallback: number): number {
  return doc.lastAutoTable?.finalY ?? fallback;
}

export function exportReporteGerencialPdf(input: GenerarReportePdfInput): void {
  const {
    empresaNombre,
    isDemoMode,
    proyectos,
    planos,
    elementos,
    historial,
  } = input;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const now = new Date();
  const emisionStr = now.toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const orgLabel = isDemoMode
    ? empresaNombre?.trim() || "Levo - Modo Demo"
    : empresaNombre?.trim() || "Levo";

  // 1. Encabezado corporativo
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 30, "F");

  doc.setTextColor(56, 189, 248); // sky-400
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(orgLabel.toUpperCase(), marginX, 10);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("Reporte Gerencial de Obras", marginX, 19);

  doc.setTextColor(203, 213, 225); // slate-300
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Emitido: ${emisionStr}`, pageWidth - marginX, 19, {
    align: "right",
  });
  doc.text(
    "Avance ponderado (Instalado 100% | Observado 75% | En proceso 40% | Pendiente 0%)",
    marginX,
    25.5
  );

  // Preparar métricas por obra
  const resumenGlobal = calcularResumenAvance(elementos);
  const analisisPorObra = proyectos.map((proyecto) => {
    const elemsObra = elementos.filter((e) => e.proyecto_id === proyecto.id);
    const elemIds = new Set(elemsObra.map((e) => e.id));
    const histObra = historial.filter((h) => elemIds.has(h.elemento_id));
    const planosObra = sortPlanosPorPiso(
      planos.filter((pl) => pl.proyecto_id === proyecto.id)
    );
    const resumen = calcularResumenAvance(elemsObra);
    const proyeccion = calcularProyeccionObra(
      proyecto,
      elemsObra,
      histObra,
      now
    );

    return {
      proyecto,
      planosObra,
      elemsObra,
      resumen,
      proyeccion,
    };
  });

  const obrasConRetraso = analisisPorObra.filter(
    (a) => a.proyeccion.estadoCronograma === "retraso"
  ).length;
  const promedioObrasPct =
    analisisPorObra.length > 0
      ? Math.round(
          analisisPorObra.reduce(
            (acc, a) => acc + a.resumen.avancePonderadoExact,
            0
          ) / analisisPorObra.length
        )
      : 0;

  let cursorY = 37;

  // 2. Resumen Ejecutivo Global
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("1. Resumen Ejecutivo Global", marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: "grid",
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    head: [
      [
        "Obras activas",
        "Total elementos",
        "Avance ponderado",
        "Instalados",
        "En proceso",
        "Observados",
        "Pendientes",
        "Obras c/ retraso",
      ],
    ],
    body: [
      [
        String(proyectos.length),
        String(resumenGlobal.total),
        `${resumenGlobal.avancePonderadoPct}% (prom. ${promedioObrasPct}%)`,
        String(resumenGlobal.instalados),
        String(resumenGlobal.enProcesoTotal),
        String(resumenGlobal.observados),
        String(resumenGlobal.pendientes),
        `${obrasConRetraso} de ${proyectos.length}`,
      ],
    ],
    columnStyles: {
      0: { halign: "center" },
      1: { halign: "center" },
      2: { halign: "center", fontStyle: "bold" },
      3: { halign: "center" },
      4: { halign: "center" },
      5: { halign: "center" },
      6: { halign: "center" },
      7: {
        halign: "center",
        fontStyle: "bold",
        textColor: obrasConRetraso > 0 ? [190, 18, 60] : [4, 120, 87],
      },
    },
  });

  cursorY = getLastY(doc, cursorY + 20) + 8;

  // 3. Tabla Consolidada por Obra
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("2. Consolidado de Obras", marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: "striped",
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.8,
    },
    head: [
      [
        "Código",
        "Obra y Ubicación",
        "Inicio",
        "Entrega",
        "Proyectada",
        "Desviación",
        "Avance",
        "I / P / O / Pend",
      ],
    ],
    body: analisisPorObra.map(({ proyecto, resumen, proyeccion }) => [
      proyecto.codigo,
      `${proyecto.nombre}\n${proyecto.ubicacion}`,
      formatDateShort(proyeccion.fechaInicioIso),
      formatDateShort(proyeccion.fechaEntregaIso),
      formatDateShort(proyeccion.fechaProyectadaIso),
      formatDesviacion(proyeccion),
      `${resumen.avancePonderadoPct}%`,
      `${resumen.instalados} / ${resumen.enProcesoTotal} / ${resumen.observados} / ${resumen.pendientes}`,
    ]),
    columnStyles: {
      0: { cellWidth: 22, fontStyle: "bold" },
      1: { cellWidth: 50 },
      2: { cellWidth: 19, halign: "center" },
      3: { cellWidth: 19, halign: "center" },
      4: { cellWidth: 20, halign: "center" },
      5: { cellWidth: 22, halign: "center", fontStyle: "bold" },
      6: { cellWidth: 14, halign: "center", fontStyle: "bold" },
      7: { cellWidth: 24, halign: "center" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 5) {
        const item = analisisPorObra[data.row.index];
        if (!item) return;
        if (item.proyeccion.estadoCronograma === "retraso") {
          data.cell.styles.textColor = [190, 18, 60];
        } else if (
          item.proyeccion.estadoCronograma === "en_plazo" ||
          item.proyeccion.estadoCronograma === "completada"
        ) {
          data.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
  });

  cursorY = getLastY(doc, cursorY + 30) + 9;

  // 4. Detalle por Obra y Desglose por Niveles / Pisos
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  if (cursorY > pageHeight - 40) {
    doc.addPage();
    cursorY = 18;
  }
  doc.text("3. Detalle por Obra y Niveles / Pisos", marginX, cursorY);
  cursorY += 5;

  analisisPorObra.forEach(({ proyecto, planosObra, elemsObra, resumen, proyeccion }) => {
    if (cursorY > pageHeight - 55) {
      doc.addPage();
      cursorY = 18;
    }

    // Cabecera de obra
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(marginX, cursorY, pageWidth - marginX * 2, 18, 2, 2, "FD");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`${proyecto.codigo} - ${proyecto.nombre}`, marginX + 3, cursorY + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `${proyecto.ubicacion} | Cliente: ${proyecto.cliente}`,
      marginX + 3,
      cursorY + 10.5
    );
    doc.text(
      `Inicio: ${formatDateShort(proyeccion.fechaInicioIso)} | Entrega: ${formatDateShort(proyeccion.fechaEntregaIso)} | Proyectada: ${formatDateShort(proyeccion.fechaProyectadaIso)} (${formatDesviacion(proyeccion)})`,
      marginX + 3,
      cursorY + 15.2
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(2, 132, 199);
    doc.text(
      `${resumen.avancePonderadoPct}%`,
      pageWidth - marginX - 3,
      cursorY + 7.5,
      { align: "right" }
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `${resumen.total} elem.`,
      pageWidth - marginX - 3,
      cursorY + 13,
      { align: "right" }
    );

    cursorY += 20;

    // Agrupar niveles usando los planos ordenados + pisos adicionales sin plano
    const nivelesRows: Array<{
      piso: string;
      nombre: string;
      items: Elemento[];
    }> = [];

    const assignedIds = new Set<string>();
    for (const pl of planosObra) {
      const items = elemsObra.filter((e) =>
        e.plano_id ? e.plano_id === pl.id : e.piso === pl.piso
      );
      items.forEach((i) => assignedIds.add(i.id));
      nivelesRows.push({
        piso: pl.piso,
        nombre: pl.nombre,
        items,
      });
    }

    const orphanByPiso = new Map<string, Elemento[]>();
    for (const el of elemsObra) {
      if (assignedIds.has(el.id)) continue;
      const key = el.piso || "Sin nivel";
      const list = orphanByPiso.get(key) ?? [];
      list.push(el);
      orphanByPiso.set(key, list);
    }
    for (const [piso, items] of orphanByPiso.entries()) {
      nivelesRows.push({
        piso,
        nombre: "Elementos sin plano asignado",
        items,
      });
    }

    const tableBody =
      nivelesRows.length > 0
        ? nivelesRows.map((lvl) => {
            const r = calcularResumenAvance(lvl.items);
            return [
              lvl.piso,
              lvl.nombre,
              String(r.total),
              `${r.avancePonderadoPct}%`,
              String(r.instalados),
              String(r.enProcesoTotal),
              String(r.observados),
              String(r.pendientes),
            ];
          })
        : [["-", "Sin niveles registrados", "0", "0%", "0", "0", "0", "0"]];

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      theme: "grid",
      styles: {
        fontSize: 7.8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      head: [
        [
          "Nivel / Piso",
          "Descripción de Planta",
          "Total",
          "Avance Pond.",
          "Instalados",
          "En proceso",
          "Observados",
          "Pendientes",
        ],
      ],
      body: tableBody,
      foot: [
        [
          "TOTAL OBRA",
          `${resumen.instalados} inst. · ${resumen.enProcesoTotal} proc. · ${resumen.observados} obs. · ${resumen.pendientes} pend.`,
          String(resumen.total),
          `${resumen.avancePonderadoPct}%`,
          String(resumen.instalados),
          String(resumen.enProcesoTotal),
          String(resumen.observados),
          String(resumen.pendientes),
        ],
      ],
      columnStyles: {
        0: { cellWidth: 26, fontStyle: "bold" },
        1: { cellWidth: 64 },
        2: { cellWidth: 14, halign: "center" },
        3: { cellWidth: 20, halign: "center", fontStyle: "bold" },
        4: { cellWidth: 16, halign: "center" },
        5: { cellWidth: 16, halign: "center" },
        6: { cellWidth: 16, halign: "center" },
        7: { cellWidth: 16, halign: "center" },
      },
    });

    cursorY = getLastY(doc, cursorY + 25) + 8;
  });

  // Pie de página con numeración
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "Levo | Control de Carpintería de Vidrio y Aluminio en Obra",
      marginX,
      pageHeight - 8
    );
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: "right" }
    );
  }

  const dateSlug = now.toISOString().slice(0, 10);
  doc.save(`levo-reporte-gerencial-${dateSlug}.pdf`);
}
