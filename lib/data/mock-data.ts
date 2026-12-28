import type {
  AsignacionPersonal,
  Cliente,
  ClienteContacto,
  Elemento,
  EmpresaInfo,
  EmpresaUsuarioPerfil,
  EstadoElemento,
  HistorialElemento,
  Incidencia,
  Personal,
  Plano,
  PlanoVersion,
  Proyecto,
  TipoElemento,
} from "@/lib/types/levo";

/**
 * SVG inline como plano arquitectónico esquemático para demostración inicial en obra.
 * Permite probar el posicionamiento de marcadores y zoom sin depender de archivos externos.
 */
function buildPlanoSvg(titulo: string, subtitulo: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" fill="none">
  <rect width="1200" height="760" fill="#f8fafc"/>
  <g stroke="#e2e8f0" stroke-width="1">
    <path d="M0 100 H1200 M0 200 H1200 M0 300 H1200 M0 400 H1200 M0 500 H1200 M0 600 H1200 M0 700 H1200"/>
    <path d="M100 0 V760 M200 0 V760 M300 0 V760 M400 0 V760 M500 0 V760 M600 0 V760 M700 0 V760 M800 0 V760 M900 0 V760 M1000 0 V760 M1100 0 V760"/>
  </g>
  <rect x="80" y="90" width="1040" height="580" fill="#ffffff" stroke="#0f172a" stroke-width="4"/>
  <g stroke="#94a3b8" stroke-dasharray="8 8" stroke-width="1.5">
    <line x1="160" y1="50" x2="160" y2="710"/>
    <line x1="420" y1="50" x2="420" y2="710"/>
    <line x1="720" y1="50" x2="720" y2="710"/>
    <line x1="1020" y1="50" x2="1020" y2="710"/>
    <line x1="40" y1="220" x2="1160" y2="220"/>
    <line x1="40" y1="520" x2="1160" y2="520"/>
  </g>
  <g fill="#475569" font-family="sans-serif" font-size="14" font-weight="bold">
    <circle cx="160" cy="40" r="14" fill="#e2e8f0"/><text x="155" y="45">A</text>
    <circle cx="420" cy="40" r="14" fill="#e2e8f0"/><text x="415" y="45">B</text>
    <circle cx="720" cy="40" r="14" fill="#e2e8f0"/><text x="715" y="45">C</text>
    <circle cx="1020" cy="40" r="14" fill="#e2e8f0"/><text x="1015" y="45">D</text>
    <circle cx="30" cy="220" r="14" fill="#e2e8f0"/><text x="26" y="225">1</text>
    <circle cx="30" cy="520" r="14" fill="#e2e8f0"/><text x="26" y="525">2</text>
  </g>
  <rect x="420" y="220" width="300" height="300" fill="#f1f5f9" stroke="#334155" stroke-width="3"/>
  <text x="515" y="375" fill="#475569" font-family="sans-serif" font-size="18" font-weight="600">NÚCLEO / HALL</text>
  <line x1="80" y1="370" x2="420" y2="370" stroke="#334155" stroke-width="3"/>
  <line x1="720" y1="370" x2="1120" y2="370" stroke="#334155" stroke-width="3"/>
  <text x="140" y="140" fill="#0284c7" font-family="sans-serif" font-size="16" font-weight="700">FACHADA NORTE</text>
  <text x="140" y="640" fill="#0284c7" font-family="sans-serif" font-size="16" font-weight="700">FACHADA SUR</text>
  <text x="860" y="290" fill="#0f172a" font-family="sans-serif" font-size="15" font-weight="600">ZONA ESTE</text>
  <text x="140" y="290" fill="#0f172a" font-family="sans-serif" font-size="15" font-weight="600">ZONA OESTE</text>
  <rect x="80" y="86" width="1040" height="8" fill="#0ea5e9" opacity="0.45"/>
  <rect x="80" y="666" width="1040" height="8" fill="#0ea5e9" opacity="0.45"/>
  <rect x="810" y="575" width="300" height="85" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="825" y="600" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="700">${titulo}</text>
  <text x="825" y="622" fill="#475569" font-family="sans-serif" font-size="12">${subtitulo}</text>
  <text x="825" y="644" fill="#64748b" font-family="sans-serif" font-size="11">ESC. 1:100 · VIDRIO Y ALUMINIO</text>
</svg>
`)}`;
}

export const MOCK_CLIENTES: Cliente[] = [
  {
    id: "55555555-5555-4555-8555-555555555501",
    tipo_persona: "empresa",
    razon_social: "Inmobiliaria Mirador S.A.",
    nombre_comercial: "Grupo Mirador",
    tipo_documento: "RUC",
    numero_documento: "20541289731",
    clasificacion: "inmobiliaria",
    origen: "referido",
    estado: "activo",
    direccion: "Av. Pardo y Aliaga 640, San Isidro, Lima",
    telefono: "+51 1 422-8900",
    email: "proyectos@mirador.pe",
    notas: "Cliente recurrente para torres corporativas con muro cortina y DVH.",
    created_at: "2026-08-10T10:00:00Z",
    updated_at: "2026-12-10T16:00:00Z",
  },
  {
    id: "55555555-5555-4555-8555-555555555502",
    tipo_persona: "empresa",
    razon_social: "Constructora Andina SAC",
    nombre_comercial: "Andina Edificaciones",
    tipo_documento: "RUC",
    numero_documento: "20601948275",
    clasificacion: "constructora",
    origen: "licitacion",
    estado: "activo",
    direccion: "Calle Los Álamos 215, La Molina, Lima",
    telefono: "+51 1 348-1120",
    email: "obras@andina.pe",
    notas: "Solicita liberación semanal por piso y actas fotográficas.",
    created_at: "2026-09-01T09:00:00Z",
    updated_at: "2026-12-14T11:30:00Z",
  },
  {
    id: "55555555-5555-4555-8555-555555555503",
    tipo_persona: "empresa",
    razon_social: "Grupo Pacífico Inversiones",
    nombre_comercial: "Pacífico Real Estate",
    tipo_documento: "RUC",
    numero_documento: "20519874320",
    clasificacion: "corporativo",
    origen: "directo",
    estado: "activo",
    direccion: "Av. Javier Prado Este 2840, San Borja, Lima",
    telefono: "+51 1 225-6700",
    email: "ingenieria@grupopacifico.pe",
    notas: "Proyecto emblemático de oficinas en San Borja.",
    created_at: "2026-09-05T14:00:00Z",
    updated_at: "2026-12-18T15:20:00Z",
  },
  {
    id: "55555555-5555-4555-8555-555555555504",
    tipo_persona: "persona",
    razon_social: "Arq. Valeria Salgado Montes",
    nombre_comercial: "Estudio VSM",
    tipo_documento: "DNI",
    numero_documento: "43891024",
    clasificacion: "arquitectura",
    origen: "web",
    estado: "prospecto",
    direccion: "Calle Berlín 340, Miraflores, Lima",
    telefono: "+51 998 412 309",
    email: "valeria@vsm-arq.pe",
    notas: "Cotización en curso para residencia unifamiliar en Casuarinas.",
    created_at: "2026-12-01T12:00:00Z",
    updated_at: "2026-12-20T10:00:00Z",
  },
];

export const MOCK_CLIENTE_CONTACTOS: ClienteContacto[] = [
  {
    id: "66666666-6666-4666-8666-666666666601",
    cliente_id: "55555555-5555-4555-8555-555555555501",
    nombre: "Ing. Rodrigo Benavides",
    cargo: "Gerente de Proyectos",
    telefono: "+51 987 654 321",
    email: "rbenavides@mirador.pe",
    es_principal: true,
    created_at: "2026-08-10T10:05:00Z",
  },
  {
    id: "66666666-6666-4666-8666-666666666602",
    cliente_id: "55555555-5555-4555-8555-555555555501",
    nombre: "Carla Huamán",
    cargo: "Coordinadora de Compras",
    telefono: "+51 986 112 233",
    email: "compras@mirador.pe",
    es_principal: false,
    created_at: "2026-08-12T09:00:00Z",
  },
  {
    id: "66666666-6666-4666-8666-666666666603",
    cliente_id: "55555555-5555-4555-8555-555555555502",
    nombre: "Arq. Fernando Lozada",
    cargo: "Residente de Obra",
    telefono: "+51 994 221 890",
    email: "flozada@andina.pe",
    es_principal: true,
    created_at: "2026-09-01T09:15:00Z",
  },
  {
    id: "66666666-6666-4666-8666-666666666604",
    cliente_id: "55555555-5555-4555-8555-555555555503",
    nombre: "Ing. Patricia Delgado",
    cargo: "Jefa de Supervisión",
    telefono: "+51 991 334 556",
    email: "pdelgado@grupopacifico.pe",
    es_principal: true,
    created_at: "2026-09-05T14:15:00Z",
  },
];

export const MOCK_PROYECTOS: Proyecto[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    codigo: "OBR-2026-01",
    nombre: "Torre Mirador Corporativo",
    ubicacion: "Av. Pardo y Aliaga 640, San Isidro",
    cliente: "Inmobiliaria Mirador S.A.",
    cliente_id: "55555555-5555-4555-8555-555555555501",
    imagen_url: "/images/obra-mirador.png",
    estado: "en_ejecucion",
    fecha_inicio: "2026-10-01",
    fecha_entrega_estimada: "2027-02-25",
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-12-24T16:30:00Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    codigo: "OBR-2026-02",
    nombre: "Residencial Bosques del Golf",
    ubicacion: "Calle Los Álamos 215, La Molina",
    cliente: "Constructora Andina SAC",
    cliente_id: "55555555-5555-4555-8555-555555555502",
    imagen_url: "/images/obra-bosques.png",
    estado: "en_ejecucion",
    fecha_inicio: "2026-10-15",
    fecha_entrega_estimada: "2027-02-20",
    created_at: "2026-10-15T09:00:00Z",
    updated_at: "2026-12-24T15:10:00Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    codigo: "OBR-2026-03",
    nombre: "Centro Empresarial Pacífico",
    ubicacion: "Av. Javier Prado Este 2840, San Borja",
    cliente: "Grupo Pacífico Inversiones",
    cliente_id: "55555555-5555-4555-8555-555555555503",
    imagen_url: "/images/obra-pacifico.png",
    estado: "en_ejecucion",
    fecha_inicio: "2026-09-20",
    fecha_entrega_estimada: "2027-01-25",
    created_at: "2026-09-20T09:00:00Z",
    updated_at: "2026-12-24T17:45:00Z",
  },
];

interface ProyectoSeedConfig {
  proyecto: Proyecto;
  niveles: Array<{
    key: string;
    piso: string;
    nombre: string;
    departamentos: string[];
  }>;
  elementosPorDepto: number;
  /** Perfil de avance (instalados, observados, en_proceso, en_sitio) */
  estadoWeights: EstadoElemento[];
}

const SEED_CONFIGS: ProyectoSeedConfig[] = [
  {
    proyecto: MOCK_PROYECTOS[0],
    niveles: [
      {
        key: "S1",
        piso: "Sótano 01",
        nombre: "Planta Sótano 01 - Accesos y Ductos",
        departamentos: ["Lobby Subterráneo", "Áreas Comunes", "Sala Técnica"],
      },
      {
        key: "01",
        piso: "Piso 01",
        nombre: "Planta Piso 01 - Hall y Locales",
        departamentos: ["Local 101", "Local 102", "Áreas Comunes", "Fachada"],
      },
      {
        key: "02",
        piso: "Piso 02",
        nombre: "Planta Piso 02 - Oficinas Tipo",
        departamentos: ["Oficina 201", "Oficina 202", "Oficina 203", "Fachada"],
      },
      {
        key: "03",
        piso: "Piso 03",
        nombre: "Planta Piso 03 - Oficinas Ejecutivas",
        departamentos: ["Oficina 301", "Oficina 302", "Áreas Comunes", "Fachada"],
      },
      {
        key: "AZ",
        piso: "Azotea",
        nombre: "Planta Azotea - Rooftop y Barandas",
        departamentos: ["Terraza Norte", "Terraza Sur", "Áreas Comunes"],
      },
    ],
    elementosPorDepto: 6,
    // ~54% avance ponderado -> ligeramente por debajo del plan (~60%)
    estadoWeights: [
      "instalado",
      "instalado",
      "instalado",
      "observado",
      "en_proceso",
      "en_sitio",
      "en_proceso",
      "pendiente",
      "pendiente",
      "instalado",
    ],
  },
  {
    proyecto: MOCK_PROYECTOS[1],
    niveles: [
      {
        key: "01",
        piso: "Piso 01",
        nombre: "Planta Piso 01 - Lobby y Jardines",
        departamentos: ["Dpto. 101", "Dpto. 102", "Áreas Comunes", "Fachada"],
      },
      {
        key: "02",
        piso: "Piso 02",
        nombre: "Planta Piso 02 - Departamentos",
        departamentos: ["Dpto. 201", "Dpto. 202", "Dpto. 203", "Áreas Comunes"],
      },
      {
        key: "03",
        piso: "Piso 03",
        nombre: "Planta Piso 03 - Departamentos",
        departamentos: ["Dpto. 301", "Dpto. 302", "Dpto. 303", "Fachada"],
      },
      {
        key: "04",
        piso: "Piso 04",
        nombre: "Planta Piso 04 - Dúplex y Terrazas",
        departamentos: ["Dpto. 401", "Dpto. 402", "Terraza Común"],
      },
    ],
    elementosPorDepto: 7,
    // ~68% avance ponderado -> adelantada respecto al plan (~55%)
    estadoWeights: [
      "instalado",
      "instalado",
      "instalado",
      "instalado",
      "instalado",
      "en_proceso",
      "en_sitio",
      "observado",
      "en_proceso",
      "pendiente",
    ],
  },
  {
    proyecto: MOCK_PROYECTOS[2],
    niveles: [
      {
        key: "S1",
        piso: "Sótano 01",
        nombre: "Planta Sótano 01 - Recepción Vehicular",
        departamentos: ["Hall Ascensores", "Control Acceso", "Áreas Comunes"],
      },
      {
        key: "01",
        piso: "Piso 01",
        nombre: "Planta Piso 01 - Gran Lobby Corporativo",
        departamentos: ["Hall Principal", "Local A", "Local B", "Fachada"],
      },
      {
        key: "02",
        piso: "Piso 02",
        nombre: "Planta Piso 02 - Plantas Libres",
        departamentos: ["Módulo 201", "Módulo 202", "Áreas Comunes", "Fachada"],
      },
      {
        key: "03",
        piso: "Piso 03",
        nombre: "Planta Piso 03 - Directorio y Salas",
        departamentos: ["Módulo 301", "Módulo 302", "Sala Directorio", "Fachada"],
      },
      {
        key: "04",
        piso: "Piso 04",
        nombre: "Planta Piso 04 - Gerencias",
        departamentos: ["Módulo 401", "Módulo 402", "Áreas Comunes", "Fachada"],
      },
      {
        key: "AZ",
        piso: "Azotea",
        nombre: "Planta Azotea - Mirador y Cerramientos",
        departamentos: ["Mirador Este", "Mirador Oeste", "Áreas Comunes"],
      },
    ],
    elementosPorDepto: 6,
    // ~42% avance ponderado con fecha cercana (25 ene 2027) -> retraso proyectado claro
    estadoWeights: [
      "instalado",
      "instalado",
      "observado",
      "en_proceso",
      "en_sitio",
      "pendiente",
      "pendiente",
      "pendiente",
      "en_proceso",
      "observado",
    ],
  },
];

const TIPOS_ROTACION: TipoElemento[] = [
  "ventana",
  "mampara",
  "puerta",
  "muro_cortina",
  "baranda",
  "ventana",
  "mampara",
];

const ZONAS_ROTACION = ["Norte", "Sur", "Este", "Oeste"];

const RESPONSABLES_ROTACION = [
  "Cuadrilla Alpha (L. Mendoza)",
  "Cuadrilla Beta (C. Paredes)",
  "Cuadrilla Fachada (R. Quispe)",
  "Cuadrilla Acabados (M. Torres)",
];

const ESPECIFICACIONES_POR_TIPO: Record<TipoElemento, string[]> = {
  ventana: [
    "Serie 42 Proyectante · DVH 6+12+6",
    "Serie 25 Corrediza · Templado 8mm",
    "Serie 3831 Oscilobatiente · Acústico",
  ],
  mampara: [
    "Corrediza Serie 80 · Templado 10mm Incoloro",
    "Mampara Acústica · Laminado 5+5",
    "Sistema Elevable · DVH Bajo Emisivo",
  ],
  puerta: [
    "Puerta Batiente Heavy Duty · Cierrapuerta aéreo",
    "Puerta Templada 10mm · Freno hidráulico",
    "Puerta Cortafuego Acristalada EI-60",
  ],
  muro_cortina: [
    "Sistema Stick · Cristal Laminado Reflectivo",
    "Muro Cortina Modular · Vidrio Bajo Emisivo",
    "Fachada Flotante · Arañas Acero Inox",
  ],
  baranda: [
    "Baranda Cristal Templado Laminado 10+10mm · Perfil U",
    "Baranda Acero Inox + Templado 12mm",
    "Antepecho Vidriado · Botones Acero 316",
  ],
};

const DIMENSIONES_POR_TIPO: Record<TipoElemento, string[]> = {
  ventana: ["2400 x 1500 mm", "1800 x 1400 mm", "2100 x 1600 mm"],
  mampara: ["3200 x 2400 mm", "3600 x 2500 mm", "4200 x 2600 mm"],
  puerta: ["1100 x 2400 mm", "1000 x 2350 mm", "1800 x 2450 mm"],
  muro_cortina: ["4800 x 3200 mm", "5200 x 3200 mm", "6000 x 3400 mm"],
  baranda: ["3000 x 1050 mm", "4500 x 1050 mm", "2600 x 1100 mm"],
};

const MOTIVOS_RETRASO = [
  "Vano fuera de plomo / nivel",
  "Frente de obra bloqueado por otro gremio",
  "Vidrio observado o roto en transporte",
  "Falta de perfil / accesorio de aluminio",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function makeUuid(prefix: string, a: number, b: number): string {
  const partA = String(a).padStart(4, "0");
  const partB = String(b).padStart(12, "0");
  return `${prefix}-0000-4000-8000-${partA}${partB.slice(4)}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function buildSeedData(): {
  planos: Plano[];
  elementos: Elemento[];
  historial: HistorialElemento[];
} {
  const planos: Plano[] = [];
  const elementos: Elemento[] = [];
  const historial: HistorialElemento[] = [];

  let planoSeq = 1;
  let elemSeq = 1;
  let histSeq = 1;

  SEED_CONFIGS.forEach((cfg, pIdx) => {
    const proyecto = cfg.proyecto;
    const inicioIso = proyecto.fecha_inicio ?? "2026-10-01";
    const spanDays = 80; // Desde inicio (~oct) hasta ~dic 24

    cfg.niveles.forEach((nivel, nIdx) => {
      const planoId = makeUuid("22222222", pIdx + 1, planoSeq++);
      const plano: Plano = {
        id: planoId,
        proyecto_id: proyecto.id,
        nombre: nivel.nombre,
        piso: nivel.piso,
        zona: "General",
        archivo_url: buildPlanoSvg(
          `${proyecto.codigo} · ${nivel.piso}`,
          proyecto.nombre.toUpperCase()
        ),
        archivo_tipo: "imagen",
        ancho_px: 1200,
        alto_px: 760,
        created_at: `${inicioIso}T09:00:00Z`,
        updated_at: "2026-12-20T12:00:00Z",
      };
      planos.push(plano);

      // Menor avance en niveles superiores para realismo constructivo
      const levelProgressBias = nIdx;

      nivel.departamentos.forEach((depto, dIdx) => {
        for (let i = 0; i < cfg.elementosPorDepto; i++) {
          const globalSeed = elemSeq + levelProgressBias + dIdx + i;
          const tipo =
            TIPOS_ROTACION[(i + dIdx + nIdx) % TIPOS_ROTACION.length];
          const tipoPrefix =
            tipo === "ventana"
              ? "V"
              : tipo === "mampara"
              ? "M"
              : tipo === "puerta"
              ? "P"
              : tipo === "muro_cortina"
              ? "MC"
              : "B";

          const codigo = `${tipoPrefix}-${nivel.key}-${pad2(dIdx + 1)}${i + 1}`;
          const estado =
            cfg.estadoWeights[(globalSeed + nIdx * 2) % cfg.estadoWeights.length];
          const zona = ZONAS_ROTACION[(dIdx + i) % ZONAS_ROTACION.length];
          const specs = ESPECIFICACIONES_POR_TIPO[tipo];
          const dims = DIMENSIONES_POR_TIPO[tipo];

          // Distribución ordenada en 4 sectores del plano según departamento
          const sectorCol = dIdx % 2;
          const sectorRow = Math.floor(dIdx / 2) % 2;
          const posX = Number(
            (14 + sectorCol * 46 + (i % 3) * 12 + (nIdx % 2) * 2).toFixed(2)
          );
          const posY = Number(
            (14 + sectorRow * 44 + Math.floor(i / 3) * 16).toFixed(2)
          );

          // Fechas coherentes distribuidas entre inicio de obra y 2026-12-24
          const dayOffset = Math.min(
            spanDays,
            Math.max(4, Math.round(((nIdx * 12 + dIdx * 5 + i * 3) % spanDays)))
          );
          const eventTimestamp = addDaysIso(inicioIso, dayOffset);
          const eventDate = eventTimestamp.slice(0, 10);

          const isObservado = estado === "observado";
          const diasRetraso = isObservado
            ? 3 + ((elemSeq + i) % 6)
            : estado === "pendiente" && nIdx === 0 && i % 3 === 0
            ? 2
            : 0;
          const motivoRetraso =
            isObservado || diasRetraso > 0
              ? MOTIVOS_RETRASO[(elemSeq + dIdx) % MOTIVOS_RETRASO.length]
              : null;

          const elementoId = makeUuid("33333333", pIdx + 1, elemSeq++);
          const elemento: Elemento = {
            id: elementoId,
            proyecto_id: proyecto.id,
            plano_id: planoId,
            codigo,
            tipo,
            piso: nivel.piso,
            zona,
            departamento: depto,
            dimensiones: dims[(i + dIdx) % dims.length],
            especificacion: specs[(i + nIdx) % specs.length],
            estado,
            pos_x: Math.min(92, posX),
            pos_y: Math.min(90, posY),
            responsable:
              RESPONSABLES_ROTACION[(dIdx + i) % RESPONSABLES_ROTACION.length],
            fecha_programada: addDaysIso(inicioIso, dayOffset + 5).slice(0, 10),
            fecha_instalacion: estado === "instalado" ? eventDate : null,
            motivo_retraso: motivoRetraso,
            dias_retraso: diasRetraso,
            evidencia_url: null,
            observaciones:
              estado === "instalado"
                ? "Sellado y liberado con supervisión"
                : isObservado
                ? "Requiere levantamiento de observación en frente"
                : estado === "en_proceso"
                ? "Montaje de perfiles y cristal en curso"
                : estado === "en_sitio"
                ? "Material acopiado en nivel correspondiente"
                : "Programado para despacho desde planta",
            created_at: `${inicioIso}T08:00:00Z`,
            updated_at: eventTimestamp,
          };
          elementos.push(elemento);

          // Generar historial cronológico coherente para curvas reales
          if (estado !== "pendiente") {
            const step1Day = Math.max(2, Math.floor(dayOffset * 0.45));
            const step1Ts = addDaysIso(inicioIso, step1Day);
            historial.push({
              id: makeUuid("44444444", pIdx + 1, histSeq++),
              elemento_id: elementoId,
              estado_anterior: "pendiente",
              estado_nuevo: "en_sitio",
              comentario: `Recepción en ${nivel.piso} (${depto})`,
              motivo_retraso: null,
              evidencia_url: null,
              usuario_email: "logistica@levo.pe",
              created_at: step1Ts,
            });

            if (estado !== "en_sitio") {
              const step2Day = Math.max(step1Day + 2, Math.floor(dayOffset * 0.75));
              const step2Ts = addDaysIso(inicioIso, step2Day);
              historial.push({
                id: makeUuid("44444444", pIdx + 1, histSeq++),
                elemento_id: elementoId,
                estado_anterior: "en_sitio",
                estado_nuevo: "en_proceso",
                comentario: "Inicio de instalación en frente",
                motivo_retraso: null,
                evidencia_url: null,
                usuario_email: "supervisor@levo.pe",
                created_at: step2Ts,
              });
            }

            if (estado === "instalado" || estado === "observado") {
              historial.push({
                id: makeUuid("44444444", pIdx + 1, histSeq++),
                elemento_id: elementoId,
                estado_anterior: "en_proceso",
                estado_nuevo: estado,
                comentario:
                  estado === "instalado"
                    ? "Liberado conforme con prueba de sellado"
                    : `Observación registrada: ${motivoRetraso}`,
                motivo_retraso: motivoRetraso,
                evidencia_url: null,
                usuario_email: "calidad@levo.pe",
                created_at: eventTimestamp,
              });
            }
          }
        }
      });
    });
  });

  return { planos, elementos, historial };
}

const GENERATED = buildSeedData();

export const MOCK_PLANOS: Plano[] = GENERATED.planos;
export const MOCK_ELEMENTOS: Elemento[] = GENERATED.elementos;
export const MOCK_HISTORIAL: HistorialElemento[] = GENERATED.historial;

export const MOCK_PERSONAL: Personal[] = [
  {
    id: "77777777-7777-4777-8777-777777777701",
    perfil_id: null,
    nombre_completo: "Luis Mendoza",
    documento: "41239874",
    vinculo: "interno",
    area: "instalacion",
    cuadrilla: "Cuadrilla Alpha (L. Mendoza)",
    especialidad: "Maestro instalador · Ventanas y mamparas",
    telefono: "+51 981 200 111",
    activo: true,
    created_at: "2026-08-01T08:00:00Z",
    updated_at: "2026-12-10T08:00:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777702",
    perfil_id: null,
    nombre_completo: "Carlos Paredes",
    documento: "42981233",
    vinculo: "interno",
    area: "instalacion",
    cuadrilla: "Cuadrilla Beta (C. Paredes)",
    especialidad: "Instalador · Puertas templadas y herrajes",
    telefono: "+51 982 300 222",
    activo: true,
    created_at: "2026-08-05T08:00:00Z",
    updated_at: "2026-12-10T08:00:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777703",
    perfil_id: null,
    nombre_completo: "Roberto Quispe",
    documento: "40561299",
    vinculo: "externo",
    area: "servicio_externo",
    cuadrilla: "Cuadrilla Fachada (R. Quispe)",
    especialidad: "Muro cortina, izaje y trabajos en altura",
    telefono: "+51 983 400 333",
    activo: true,
    created_at: "2026-09-01T08:00:00Z",
    updated_at: "2026-12-15T08:00:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777704",
    perfil_id: null,
    nombre_completo: "Marco Torres",
    documento: "44871201",
    vinculo: "interno",
    area: "instalacion",
    cuadrilla: "Cuadrilla Acabados (M. Torres)",
    especialidad: "Sellado estructural, barandas y liberación",
    telefono: "+51 984 500 444",
    activo: true,
    created_at: "2026-09-10T08:00:00Z",
    updated_at: "2026-12-18T08:00:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777705",
    perfil_id: null,
    nombre_completo: "Ing. Diana Chávez",
    documento: "43119988",
    vinculo: "interno",
    area: "ingenieria_supervision",
    cuadrilla: "Supervisión Técnica",
    especialidad: "Ingeniera residente y control de calidad",
    telefono: "+51 985 600 555",
    activo: true,
    created_at: "2026-08-01T08:00:00Z",
    updated_at: "2026-12-20T08:00:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777706",
    perfil_id: null,
    nombre_completo: "Jorge Alarcón",
    documento: "45001122",
    vinculo: "interno",
    area: "produccion",
    cuadrilla: "Planta Corte y Armado",
    especialidad: "Habilitación de perfiles serie 42 / 80",
    telefono: "+51 986 700 666",
    activo: true,
    created_at: "2026-08-01T08:00:00Z",
    updated_at: "2026-12-19T08:00:00Z",
  },
];

export const MOCK_ASIGNACIONES_PERSONAL: AsignacionPersonal[] = [
  {
    id: "88888888-8888-4888-8888-888888888801",
    personal_id: "77777777-7777-4777-8777-777777777705",
    proyecto_id: "11111111-1111-4111-8111-111111111101",
    plano_id: null,
    departamento: null,
    rol_en_obra: "Responsable general",
    fecha_inicio: "2026-10-01",
    fecha_fin: "2027-02-25",
    activo: true,
    created_at: "2026-10-01T10:00:00Z",
  },
  {
    id: "88888888-8888-4888-8888-888888888802",
    personal_id: "77777777-7777-4777-8777-777777777701",
    proyecto_id: "11111111-1111-4111-8111-111111111101",
    plano_id: GENERATED.planos[1]?.id ?? null,
    departamento: "Local 101",
    rol_en_obra: "Instalador líder",
    fecha_inicio: "2026-10-15",
    fecha_fin: null,
    activo: true,
    created_at: "2026-10-15T09:00:00Z",
  },
  {
    id: "88888888-8888-4888-8888-888888888803",
    personal_id: "77777777-7777-4777-8777-777777777703",
    proyecto_id: "11111111-1111-4111-8111-111111111101",
    plano_id: GENERATED.planos[2]?.id ?? null,
    departamento: "Fachada",
    rol_en_obra: "Cuadrilla fachada",
    fecha_inicio: "2026-11-01",
    fecha_fin: null,
    activo: true,
    created_at: "2026-11-01T09:00:00Z",
  },
  {
    id: "88888888-8888-4888-8888-888888888804",
    personal_id: "77777777-7777-4777-8777-777777777702",
    proyecto_id: "11111111-1111-4111-8111-111111111102",
    plano_id: GENERATED.planos[6]?.id ?? null,
    departamento: "Dpto. 201",
    rol_en_obra: "Instalador líder",
    fecha_inicio: "2026-10-20",
    fecha_fin: null,
    activo: true,
    created_at: "2026-10-20T09:00:00Z",
  },
  {
    id: "88888888-8888-4888-8888-888888888805",
    personal_id: "77777777-7777-4777-8777-777777777704",
    proyecto_id: "11111111-1111-4111-8111-111111111103",
    plano_id: GENERATED.planos[10]?.id ?? null,
    departamento: "Fachada",
    rol_en_obra: "Sellado y barandas",
    fecha_inicio: "2026-10-10",
    fecha_fin: null,
    activo: true,
    created_at: "2026-10-10T09:00:00Z",
  },
];

export const MOCK_EMPRESA_DEMO: EmpresaInfo = {
  id: "00000000-0000-4000-8000-000000000001",
  nombre: "Aluminio & Cristal Demo S.A.C.",
  plan: "Pro",
  ruc: "20608899112",
  direccion: "Av. Industrial 1420, Ate, Lima",
  telefono: "+51 1 495-2200",
  email_contacto: "operaciones@levo.pe",
};

export const MOCK_USUARIOS_DEMO: EmpresaUsuarioPerfil[] = [
  {
    id: "99999999-9999-4999-8999-999999999901",
    nombre_completo: "Alejandro Vargas",
    rol: "propietario",
    email: "avargas@aluminiocristal.pe",
    created_at: "2026-08-01T08:00:00Z",
  },
  {
    id: "99999999-9999-4999-8999-999999999902",
    nombre_completo: "Ing. Diana Chávez",
    rol: "gerencia",
    email: "dchavez@aluminiocristal.pe",
    created_at: "2026-08-15T09:00:00Z",
  },
  {
    id: "99999999-9999-4999-8999-999999999903",
    nombre_completo: "Luis Mendoza",
    rol: "supervisor",
    email: "lmendoza@aluminiocristal.pe",
    created_at: "2026-09-02T10:00:00Z",
  },
];

export const MOCK_PLANOS_VERSIONES: PlanoVersion[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01",
    plano_id: GENERATED.planos[1]?.id ?? "22222222-0000-4000-8000-000100000002",
    version: 1,
    archivo_url: buildPlanoSvg(
      "OBR-2026-01 · Piso 01 (REV. A)",
      "TORRE MIRADOR CORPORATIVO · VERSIÓN INICIAL"
    ),
    nombre_archivo: "Planta_Piso_01_RevA.svg",
    motivo_cambio: "Revisión B: ajuste de vanos en Local 102 y Fachada Norte",
    created_at: "2026-10-12T11:30:00Z",
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
    plano_id: GENERATED.planos[6]?.id ?? "22222222-0000-4000-8000-000200000002",
    version: 1,
    archivo_url: buildPlanoSvg(
      "OBR-2026-02 · Piso 02 (REV. A)",
      "RESIDENCIAL BOSQUES DEL GOLF · VERSIÓN INICIAL"
    ),
    nombre_archivo: "Planta_Piso_02_RevA.svg",
    motivo_cambio: "Actualización de ingeniería por cambio de serie en mamparas",
    created_at: "2026-10-28T15:10:00Z",
  },
];

const elemObs1 = GENERATED.elementos.find(
  (e) =>
    e.proyecto_id === "11111111-1111-4111-8111-111111111101" &&
    e.estado === "observado"
);
const elemObs2 = GENERATED.elementos.find(
  (e) =>
    e.proyecto_id === "11111111-1111-4111-8111-111111111102" &&
    e.estado === "observado"
);
const elemObs3 = GENERATED.elementos.find(
  (e) =>
    e.proyecto_id === "11111111-1111-4111-8111-111111111103" &&
    e.estado === "observado"
);

export const MOCK_INCIDENCIAS: Incidencia[] = [
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
    proyecto_id: "11111111-1111-4111-8111-111111111101",
    plano_id: elemObs1?.plano_id ?? GENERATED.planos[1]?.id ?? null,
    elemento_id: elemObs1?.id ?? null,
    tipo: "dano_vidrio",
    severidad: "alta",
    estado: "en_gestion",
    titulo: "Cristal DVH astillado en esquina inferior durante izaje",
    descripcion:
      "Se solicitó reposición urgente a planta de templado. Pendiente retiro de hoja dañada.",
    responsable_id: "77777777-7777-4777-8777-777777777703",
    evidencia_url: null,
    fecha_compromiso: "2026-12-30",
    created_at: "2026-12-20T14:20:00Z",
    updated_at: "2026-12-22T09:15:00Z",
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02",
    proyecto_id: "11111111-1111-4111-8111-111111111103",
    plano_id: elemObs3?.plano_id ?? GENERATED.planos[10]?.id ?? null,
    elemento_id: elemObs3?.id ?? null,
    tipo: "error_medida",
    severidad: "critica",
    estado: "abierta",
    titulo: "Desplome de 18mm en vano de fachada",
    descripcion:
      "Obra civil dejó sobreespesor de tarrajeo en dintel. Requiere recorte o picado previo al montaje.",
    responsable_id: "77777777-7777-4777-8777-777777777705",
    evidencia_url: null,
    fecha_compromiso: "2026-12-28",
    created_at: "2026-12-21T10:00:00Z",
    updated_at: "2026-12-23T16:40:00Z",
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03",
    proyecto_id: "11111111-1111-4111-8111-111111111102",
    plano_id: elemObs2?.plano_id ?? GENERATED.planos[5]?.id ?? null,
    elemento_id: elemObs2?.id ?? null,
    tipo: "falta_material",
    severidad: "media",
    estado: "resuelta",
    titulo: "Falta de brazos proyectantes serie 42 (4 juegos)",
    descripcion: "Despachados desde almacén central el 23/12.",
    responsable_id: "77777777-7777-4777-8777-777777777702",
    evidencia_url: null,
    fecha_compromiso: "2026-12-24",
    created_at: "2026-12-18T08:30:00Z",
    updated_at: "2026-12-23T17:10:00Z",
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04",
    proyecto_id: "11111111-1111-4111-8111-111111111103",
    plano_id: null,
    elemento_id: null,
    tipo: "reposicion",
    severidad: "alta",
    estado: "abierta",
    titulo: "Reposición de felpa y burlete EPDM en módulo de oficinas",
    descripcion: "Lote observado en inspección de estanqueidad.",
    responsable_id: "77777777-7777-4777-8777-777777777704",
    evidencia_url: null,
    fecha_compromiso: "2027-01-04",
    created_at: "2026-12-24T11:00:00Z",
    updated_at: "2026-12-24T11:00:00Z",
  },
];
