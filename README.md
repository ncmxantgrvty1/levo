# levo

Aplicación web responsiva (enfocada en uso móvil/tablet en obra y panel gerencial en escritorio) para el seguimiento y control de instalación y entrega de elementos de vidrio y aluminio (**ventanas, mamparas, puertas y muros cortina**).

## Stack tecnológico

- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS y Lucide React.
- **Backend / Datos / Realtime / Storage**: Supabase (`@supabase/supabase-js` y `@supabase/ssr`).
- **IA**: SDK oficial `@google/genai` en Route Handlers de servidor (`app/api/gemini/parse-plano/route.ts`).
- **Despliegue**: Vercel.

## Estructura del proyecto

```text
├── app/
│   ├── api/gemini/parse-plano/route.ts   # Extracción estructurada con @google/genai
│   ├── actividades/page.tsx              # Tabla de actividades y retrasos con filtros
│   ├── dashboard/page.tsx                # Panel gerencial consolidado
│   ├── login/page.tsx                    # Acceso con Supabase Auth
│   ├── obras/[id]/page.tsx               # Detalle de obra y plano interactivo en campo
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── gerencia/                         # Barra apilada, matriz de elevación, carga y retrasos
│   ├── layout/                           # Navegación responsiva (sidebar + bottom bar móvil)
│   └── planos/                           # Visor PDF/imagen, marcadores %, drawer 1-toque e importador IA
├── lib/
│   ├── data/mock-data.ts                 # Datos de ejemplo para vista previa sin conexión
│   ├── supabase/                         # Clientes browser/server, middleware y queries
│   └── types/levo.ts                     # Tipos TypeScript y catálogo de estados
├── supabase/
│   └── migrations/001_init_levo.sql      # Tablas, índices, RLS y buckets documentados
└── middleware.ts                         # Refresco de sesión Supabase Auth
```

## Variables de entorno requeridas

Crea un archivo `.env.local` en la raíz (puedes copiar `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
GEMINI_API_KEY=tu-gemini-api-key
```

| Variable | Uso |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase (cliente y servidor). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública anónima usada por Auth, Realtime y RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave administrativa exclusiva de servidor (`lib/supabase/server.ts`). Nunca exponer al cliente. |
| `GEMINI_API_KEY` | Clave de Google AI Studio / Gemini API usada en `app/api/gemini/parse-plano/route.ts`. |

> **Nota de vista previa**: Si aún no configuras las variables de Supabase, la aplicación arranca en **modo demo local** con datos de ejemplo de carpintería de vidrio y aluminio para probar la interfaz inmediatamente.

## 1. Levantar el proyecto en local

```bash
npm install
cp .env.example .env.local
# Completa las variables en .env.local
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Verificación de tipos, lint y compilación de producción:

```bash
npm run typecheck
npm run lint
npm run build
```

## 2. Aplicar la migración en Supabase

1. Crea un proyecto nuevo en [Supabase](https://supabase.com/).
2. Ve a **SQL Editor** en el dashboard de Supabase (o usa `supabase db push` con Supabase CLI).
3. Ejecuta el contenido completo de [`supabase/migrations/001_init_levo.sql`](supabase/migrations/001_init_levo.sql).
4. Crea los **Storage Buckets** indicados en la migración:
   - `planos-pdf` (para archivos PDF o imágenes de planos).
   - `evidencias-obra` (para fotografías de evidencia tomadas desde móvil/tablet).
5. (Opcional) Activa **Realtime** para las tablas `elementos` e `historial_elementos` desde **Database -> Replication** (o descomentando las líneas `ALTER PUBLICATION` al final del SQL).
6. En **Authentication -> Providers**, asegúrate de tener habilitado **Email**.

## 3. Conectar con GitHub y desplegar en Vercel

1. Inicializa Git y sube el repositorio a GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: proyecto base levo"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/levo.git
   git push -u origin main
   ```
2. Entra en [Vercel](https://vercel.com/new) e importa el repositorio `levo` desde GitHub.
3. En **Environment Variables**, registra las 4 variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
4. Haz clic en **Deploy**. Vercel detectará automáticamente Next.js App Router y ejecutará `next build`.
