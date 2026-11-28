<div align="center">

# TanpaKode

**Visual No-Code Application Studio for Full-Stack Dashboards, Server & Client Logic Flows, PostgreSQL Data Modeling, and RF Coverage Analytics**

[![React](https://img.shields.io/badge/React-19.0-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=for-the-badge&logo=drizzle&logoColor=111827)](https://orm.drizzle.team/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

`Drag-and-Drop UI Builder` · `Screen Actions & FetchData (OnReady)` · `Visual Logic Flows` · `Parameterized PostgreSQL Queries` · `COST-231 Hata RF Overlay`

</div>

---

## Visual Studio Showcase

<p align="center">
  <img src="docs/studio-interface.png" alt="TanpaKode Interface Designer — Drag-and-Drop Screen Canvas, Iterable Tables, and Screen Scope Controls" width="100%" />
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/studio-logic.png" alt="TanpaKode Visual Logic Flow Editor — Aggregate Parameter Binding and Action Outputs" width="100%" />
      <p align="center"><sub><strong>Visual Logic Studio</strong> — Server Actions, Client/Screen Actions, OnReady <code>FetchData</code>, snap-to-wire nodes, Aggregate bindings, and output mapping.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/studio-data.png" alt="TanpaKode PostgreSQL Data Modeling — Entity Schema, DTO Structures, and Parameterized Query Builder" width="100%" />
      <p align="center"><sub><strong>PostgreSQL Data Modeler</strong> — Entity Diagrams (ERD), custom DTO Structures, inline record grid, and parameterized Aggregate queries.</sub></p>
    </td>
  </tr>
</table>

---

## Key Capabilities

- **Interface Designer (`Interface`)**: Drag-and-drop widget palette (`Container`, `If`, `Text`, `Expression`, `Table`, `List`, `Form`, `Input`, `Dropdown`, `Button`, `KPI Card`, `Chart`, `RF Map`), responsive Desktop/Tablet/Mobile viewport switching, comprehensive CSS inspector, and one-click **Button → Screen Action** binding.
- **Screen Data Lifecycle (`FetchData` OnReady)**: Declarative server-backed `FetchData` actions attached to individual screens that automatically execute on Screen Ready, populate iterable `List` and `Table` widgets, and re-run on `Refresh Data` events.
- **Visual Logic Orchestration (`Logic`)**: Snap-to-wire flowchart canvas supporting `Client Actions`, `Server Actions`, `Screen Actions`, and `FetchData` with typed `Input`, `Output`, and `Local` variables (`Text`, `Integer`, `Decimal`, `Boolean`, `DateTime`, `Identifier`, `Record`, `RecordList`), `Aggregate` parameter binding, `If`/`Switch` branching, `For Each` iteration, `JSON Serialize`/`Deserialize`, and step-by-step trace debugging.
- **Data Abstraction & Query Builder (`Data`)**: Visual Entity & Relationship modeling backed by PostgreSQL + Drizzle ORM, reusable DTO `Structures`, live record CRUD editor, and parameterized `Aggregates` (`@Filter`, `@Limit`, joins, sorts).
- **RF Coverage Physics Engine**: Real-time link-budget & propagation calculations (Free-Space Path Loss, COST-231 Hata clutter loss, antenna horizontal azimuth/beamwidth sector gain, and RSRP signal heatmap contours).

---

## Project Structure

```text
tanpakode/
├── docs/                                # Documentation screenshots & visual assets
│   ├── studio-interface.png             # Interface Designer & Screen Scope screenshot
│   ├── studio-logic.png                 # Visual Logic Flow Editor screenshot
│   └── studio-data.png                  # PostgreSQL Data Modeling screenshot
├── src/
│   ├── components/
│   │   ├── AuthGate.tsx                 # Developer sign-in & workspace registration UI
│   │   ├── DataModelCanvas.tsx          # ERD canvas, entity attributes, DTOs, query builder
│   │   ├── DataTypePicker.tsx           # Primitive, Structure, Record & RecordList picker
│   │   ├── LogicFlowCanvas.tsx          # Snap-to-wire logic flowchart & debugger canvas
│   │   ├── RfCoverageMap.tsx            # Interactive RF site map & coverage contour overlay
│   │   ├── RightInspector.tsx           # Multi-tab element tree, CSS styles & property panel
│   │   ├── ScreenCanvas.tsx             # Responsive screen designer & interactive preview
│   │   └── StudioIcons.tsx              # Studio-native SVG iconography
│   ├── db/
│   │   ├── bootstrap.ts                 # Database schema bootstrap & connection checks
│   │   ├── index.ts                     # Drizzle ORM + postgres-js client configuration
│   │   ├── schema.ts                    # PostgreSQL schema (users, sessions, apps, screens, etc.)
│   │   └── starterTemplate.ts           # Default multi-screen RF workspace & FetchData seeder
│   ├── lib/
│   │   ├── api.ts                       # Typed REST API client with Bearer token auth
│   │   ├── logicEngine.ts               # Client-side visual flowchart & expression evaluator
│   │   └── rfPhysics.ts                 # COST-231 Hata, FSPL & antenna radiation calculations
│   ├── types/
│   │   └── tanpakode.ts                 # Core TypeScript domain models & DTO definitions
│   ├── App.tsx                          # Studio shell, state orchestration & OnReady runner
│   ├── index.css                        # Tailwind CSS v4 entry & theme tokens
│   └── main.tsx                         # React 19 mount entry
├── .env.example                         # Environment variable template
├── .gitignore                           # Git ignore rules (includes public/assets/aistudio/)
├── drizzle.config.ts                    # Drizzle Kit PostgreSQL migration configuration
├── index.html                           # SPA HTML entry & metadata
├── metadata.json                        # App manifest metadata
├── package.json                         # Scripts and dependencies
├── server.ts                            # Express API, auth middleware, server action engine & Vite SSR/static host
├── tsconfig.json                        # TypeScript compiler configuration
└── vite.config.ts                       # Vite bundler & Tailwind CSS v4 plugin setup
```

---

## Apps System Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser — TanpaKode Studio & Live Preview (React 19)"]
        UI["Interface Designer\n(ScreenCanvas & RightInspector)"]
        LE["Client Logic Engine\n(logicEngine.ts)"]
        RF["RF Physics Engine\n(rfPhysics.ts)"]
        API["Typed API Client\n(lib/api.ts)"]
    end

    subgraph Server ["Node.js Runtime — Express Server (server.ts)"]
        AUTH["Auth & Ownership Guard\n(scrypt + HMAC Token + Session DB)"]
        ACT["Server Action & FetchData\nExecution Engine"]
        QRY["Parameterized Aggregate\nQuery Runner"]
        STATIC["Vite Dev Middleware /\nProduction Static Assets"]
    end

    subgraph DB ["PostgreSQL + Drizzle ORM"]
        META["Studio Metadata\n(tk_apps, tk_screens, tk_actions)"]
        DATA["Domain Models\n(tk_entities, tk_structures, tk_queries, tk_entity_records)"]
        TELEM["RF & Release Snapshots\n(tk_rf_sites, tk_deployments, users, sessions)"]
    end

    UI -->|"OnReady / Button Click"| LE
    UI -->|"Coverage Grid"| RF
    LE -->|"Run Server Action / FetchData"| API
    API -->|"Bearer JWT + JSON"| AUTH
    AUTH --> ACT
    AUTH --> QRY
    ACT --> QRY
    ACT --> META
    QRY --> DATA
    ACT --> TELEM
```

### Architectural Layers

1. **Client Studio & Runtime Engine (`src/`)**
   - Renders the 4-domain IDE (`Processes`, `Interface`, `Logic`, `Data`) and switches seamlessly into **Interactive Preview**.
   - Automatically triggers Screen `FetchData` actions via `/api/apps/:appId/actions/:actionId/execute` on Screen Ready and passes resolved outputs (`SiteList`, `TotalCount`, etc.) into iterable `List`, `Table`, and `Expression` widgets without `eval()`.
2. **Express API & Security Layer (`server.ts`)**
   - Secures all workspace endpoints with `requireAuth` (HMAC-signed session tokens validated against `sessions` table) and `requireOwnedApp` tenant isolation.
   - Validates incoming payloads using `zod` schemas and uses parameterized Drizzle ORM queries across all endpoints.
3. **Server Action & Aggregate Execution Engine (`server.ts`)**
   - Traverses stored visual flow graphs (`Start → Aggregate / Assign / If / Switch / Run Server Action → End`) server-side for `server` and `fetch_data` scopes, ensuring database filters, parameters, and mutations remain authoritative.
4. **PostgreSQL Persistence Layer (`src/db/`)**
   - Stores users, hashed credentials (`scrypt` + per-user salt), multi-screen UI trees, logic graphs, entity schemas, DTO structures, dynamic records, RF sites, and versioned deployment snapshots (`tk_deployments`).

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | React `19.0`, Tailwind CSS `4.3`, Motion `12.23`, Lucide Icons | Responsive studio shell, drag-and-drop canvas, styles inspector |
| **Language & Build** | TypeScript `7.0`, Vite `8.3`, `@vitejs/plugin-react` | Strict static typing and fast production bundling |
| **Backend Server** | Node.js `22+`, Express `4.21`, `tsx`, `zod` `4.6` | REST API, Server Action / `FetchData` runner, request validation |
| **Database & ORM** | PostgreSQL, Drizzle ORM `0.45`, `drizzle-kit` `0.31`, `postgres` `4.1` | Type-safe relational persistence & schema management |
| **Security & Auth** | Node `crypto` (`scrypt` + HMAC-SHA256 tokens) | Password hashing, session management, app ownership enforcement |

---

## How to Build

### 1. Prerequisites

- **Node.js** `>= 20.x` (recommended `22.x`) and `npm`
- **PostgreSQL** instance (Supabase, Neon, Cloud SQL, or local PostgreSQL)

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your PostgreSQL credentials:

```bash
cp .env.example .env
```

```env
DB_HOST="your-postgres-host"
DB_PORT="5432"
DB_NAME="postgres"
DB_USER="your-postgres-user"
DB_PASSWORD="your-postgres-password"
DB_SSL="require"

# Optional strong HMAC secret for session signing
SESSION_SECRET="replace-with-a-64-char-random-secret"

# Optional server-side Gemini integration & public URL
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

### 3. Install Dependencies & Push Database Schema

```bash
npm install
npm run db:push
```

### 4. Type-Check & Build for Production

```bash
# Run TypeScript check
npm run lint

# Build client assets into dist/
npm run build
```

For local development with hot-loaded Express + Vite middleware on port `3000`:

```bash
npm run dev
```

---

## How to Deploy

TanpaKode runs as a unified full-stack Node.js server (`server.ts`) that serves both the `/api/*` backend and the compiled Vite `dist/` bundle in production.

### 1. Standard Production Server (VPS / VM / Container)

```bash
# 1. Install production + build dependencies
npm ci

# 2. Sync Drizzle schema to production PostgreSQL
npm run db:push

# 3. Build frontend bundle
npm run build

# 4. Start production server on port 3000 (NODE_ENV=production)
npm run start
```

### 2. Cloud Run / PaaS Deployment Checklist

- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm run start` (`NODE_ENV=production tsx server.ts`)
- **Listening Port**: `3000`
- **Required Runtime Secrets**: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `SESSION_SECRET`, `APP_URL`
- **Health Check Endpoint**: `GET /api/health`

### 3. Keeping `public/assets/aistudio/` Excluded from Remote Git

`public/assets/aistudio/` is listed in `.gitignore`. If the directory was previously committed to a remote repository, untrack it before pushing:

```bash
git rm -r --cached public/assets/aistudio/
git commit -m "chore: exclude public/assets/aistudio from repository"
git push
```
