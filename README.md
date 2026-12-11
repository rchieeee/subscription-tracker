# SubLedger — Software Subscription & Renewal Tracker

> **Creare Mind Technical Assessment `FS-023`** · Fictional Client Scenario: **Veltro Labs** (100% synthetic records; zero real credentials or personal data)
>
> - **Live Working Prototype:** https://subscription-tracker-prototype.vercel.app
> - **GitHub Repository:** https://github.com/rchieeee/subscription-tracker

SubLedger is a standalone, end-to-end fullstack SaaS subscription and renewal tracker. It lets internal IT & finance leads record software subscriptions, track upcoming and overdue renewal dates, calculate normalized monthly/annualized spend across billing cycles and currencies, enforce dual-side validation, and restrict write mutations via server-verified role-based access control (`Admin` vs `Viewer`).

---

## Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ React 19 / Next.js 15 Client UI (Tailwind CSS · Swiss Financial Ledger) │
│  • Unified 4-Column Executive KPI Strip (clickable urgency filter)      │
│  • Upcoming Renewals Queue + Interactive Monthly Spend by Category      │
│  • Integrated Status Tabs, Search, Sortable Ledger & Formula-Safe CSV   │
│  • Slide-Over Contract Drawer (Zod + Live Run-Rate Preview) & RBAC      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTP JSON + HttpOnly HMAC Cookie
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Next.js App Router API Routes (src/app/api/**)                          │
│  • Zod Request Validation (400 + per-field fieldErrors)                 │
│  • Server-Enforced RBAC via HMAC-SHA256 Cookie (401 / 403)              │
│  • Domain Metrics Enrichment (FX, normalized spend, urgency, EOM renew) │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ SubscriptionRepository Interface
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────┐       ┌─────────────────────────────────┐
│ Local SQLite (Zero-Config)    │       │ Supabase Postgres (Production)  │
│  • Node built-in node:sqlite  │       │  • @supabase/supabase-js        │
│  • File: data/subscriptions.db│       │  • Strict RLS + identity PKs    │
│  • WAL mode & app_meta flag   │       │  • Migration SQL included       │
└───────────────────────────────┘       └─────────────────────────────────┘
```

---

## Key Features & FS-023 Alignment

| FS-023 Requirement | Implementation |
| --- | --- |
| **Record software subscriptions & renewal dates** | Full Create / Read / Update / Delete / One-Click Renew workflow backed by persistent SQLite (local) or Supabase Postgres (cloud). |
| **Usable end-to-end screen** | Responsive executive SaaS dashboard with 4 KPI cards, Upcoming Renewals Radar, live search/filters/sorting, modal editor, and CSV export. |
| **Core business operation** | Normalizes monthly/quarterly/annual billing to monthly & annualized USD equivalents, classifies urgency (`Overdue`, `Due Today`, `Due ≤ 7d`, `Due ≤ 30d`, `Scheduled`), and advances renewals safely across end-of-month/leap-year dates. |
| **Validate input on both sides** | Shared Zod schema (`src/lib/validation.ts`) enforces strict bounds on React submit AND inside API route handlers (`400` + `fieldErrors`), including impossible calendar date checks (`2026-02-30`). |
| **Restrict access when roles are involved** | Role switcher issues HMAC-SHA256 signed `HttpOnly` cookie (`subledger_role`). `Viewer` disables write UI and receives `403 Forbidden` on `POST`/`PATCH`/`DELETE` routes; missing/tampered cookies receive `401`. |
| **Reload & empty-state persistence** | Initialization flag stored in `app_meta` (`initialized_seed = 'true'`) seeds 9 synthetic records once on first boot—clearing all records keeps the empty state intact across full page reloads. |
| **Synthetic data & zero PII** | Uses fictional company **Veltro Labs** with synthetic `@veltro-demo.example` personas and non-secret sample tools. |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict mode)
- **Styling & Icons:** Tailwind CSS v3, `lucide-react`
- **Validation:** Zod (`src/lib/validation.ts`) shared between client form and server route handlers
- **Persistence:**
  - Local default: Node 24 built-in `node:sqlite` (`DatabaseSync` via `process.getBuiltinModule`) with parameterized queries, WAL mode, and automatic JSON fallback on older Node runtimes
  - Production / Cloud: `@supabase/supabase-js` + PostgreSQL migration (`supabase/migrations/20261212000000_init_subscriptions.sql`)
- **Testing:** Vitest (`tests/validation.test.ts`, `tests/repository.test.ts`, `tests/api.test.ts`)
- **Deliverables Automation:** `pptxgenjs` script (`scripts/generate-presentation.mjs`)

---

## API Contract

| Method & Endpoint | Auth | Purpose | Status Codes |
| --- | --- | --- | --- |
| `GET /api/health` | Public | Reports active storage engine and record count | `200`, `500` |
| `GET /api/session` | Public | Returns verified session (`Admin` default) & sets signed cookie | `200` |
| `POST /api/session` | Public | Switches simulated role (`admin` \| `viewer`) via signed cookie | `200`, `400` |
| `GET /api/subscriptions` | Public | Lists filtered/sorted enriched records + portfolio KPI summary | `200` |
| `POST /api/subscriptions` | Admin | Creates a validated subscription record | `201`, `400`, `401`, `403` |
| `GET /api/subscriptions/[id]` | Public | Fetches single subscription by positive integer ID | `200`, `400`, `404` |
| `PATCH /api/subscriptions/[id]` | Admin | Partial update preserving omitted fields | `200`, `400`, `401`, `403`, `404` |
| `DELETE /api/subscriptions/[id]` | Admin | Deletes subscription permanently | `200`, `400`, `401`, `403`, `404` |
| `POST /api/subscriptions/[id]/renew` | Admin | Advances renewal date by 1 billing cycle (`trial` → `active`) | `200`, `400`, `401`, `403`, `404` |
| `POST /api/subscriptions/reset` | Admin | Resets to 9 sample records (`seed`) or empties store (`clear`) | `200`, `400`, `401`, `403` |

---

## Local Quickstart (Zero-Config SQLite)

Requirements: **Node.js >= 22.5** (verified on Node v24.15.0 for built-in `node:sqlite`; falls back cleanly to JSON file storage on older Node 20.x).

```bash
# 1. Install dependencies
npm install

# 2. Run TypeScript check, automated tests, and production build
npm run typecheck
npm test
npm run build

# 3. Start development server (auto-seeds 9 Veltro Labs sample subscriptions)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Production Deployment (Supabase + Vercel)

1. **Provision Supabase Postgres:**
   Run the SQL migration in [supabase/migrations/20261212000000_init_subscriptions.sql](supabase/migrations/20261212000000_init_subscriptions.sql) via Supabase SQL Editor or CLI. It creates `public.subscriptions` and `public.app_meta` with `bigint generated always as identity`, `numeric(12,2)`, explicit `CHECK` constraints, renewal indexes, an `updated_at` trigger, and RLS enabled with direct `anon`/`authenticated` PostgREST access revoked.
2. **Configure Vercel Environment Variables:**
   - `SUPABASE_URL` — your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — server-only service role key (never prefix with `NEXT_PUBLIC_`)
   - `SESSION_SECRET` — high-entropy secret string for signing workspace role cookies
3. **Deploy:**
   Connect the GitHub repository to Vercel (`next build`) — `getRepository()` automatically activates `SupabaseSubscriptionRepository` whenever `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are present.
