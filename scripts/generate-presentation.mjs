import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';

const ROOT_DIR = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots');
const OUTPUT_PATH = path.join(ROOT_DIR, 'deliverables', 'FS-023-SubLedger-Presentation.pptx');

const COLORS = {
  navy: '0F172A',
  slateDark: '1E293B',
  slateText: '334155',
  muted: '64748B',
  border: 'CBD5E1',
  borderLight: 'E2E8F0',
  bgLight: 'F8FAFC',
  white: 'FFFFFF',
  indigo: '4F46E5',
  indigoLight: 'EEF2FF',
  indigoSoft: 'C7D2FE',
  emerald: '059669',
  emeraldLight: 'ECFDF5',
  amber: 'D97706',
  amberLight: 'FFFBEB',
  rose: 'E11D48',
  roseLight: 'FFF1F2',
  sky: '0284C7',
  skyLight: 'F0F9FF',
};

const FONT_HEAD = 'Segoe UI';
const FONT_BODY = 'Segoe UI';

function addSlideHeader(slide, kicker, title, slideNumber) {
  slide.background = { color: COLORS.bgLight };

  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.08,
    fill: { color: COLORS.indigo },
    line: { color: COLORS.indigo, width: 0 },
  });

  slide.addText(kicker.toUpperCase(), {
    x: 0.65,
    y: 0.28,
    w: 9.0,
    h: 0.25,
    fontFace: FONT_HEAD,
    fontSize: 10,
    bold: true,
    color: COLORS.indigo,
    charSpacing: 1.5,
  });

  slide.addText(title, {
    x: 0.65,
    y: 0.52,
    w: 11.5,
    h: 0.48,
    fontFace: FONT_HEAD,
    fontSize: 24,
    bold: true,
    color: COLORS.navy,
  });

  slide.addShape('line', {
    x: 0.65,
    y: 1.08,
    w: 12.033,
    h: 0,
    line: { color: COLORS.borderLight, width: 1 },
  });

  // Footer
  slide.addText('Creare Mind Assessment FS-023  ·  SubLedger (Veltro Labs Simulated Prototype)', {
    x: 0.65,
    y: 7.08,
    w: 9.5,
    h: 0.25,
    fontFace: FONT_BODY,
    fontSize: 9.5,
    color: COLORS.muted,
  });

  slide.addText(`${slideNumber} / 10`, {
    x: 11.4,
    y: 7.08,
    w: 1.28,
    h: 0.25,
    align: 'right',
    fontFace: FONT_BODY,
    fontSize: 9.5,
    bold: true,
    color: COLORS.muted,
  });
}

function addCard(slide, x, y, w, h, opts = {}) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: opts.fill || COLORS.white },
    line: { color: opts.border || COLORS.borderLight, width: opts.borderWidth ?? 1 },
  });
}

function assertFileExists(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required asset: ${filePath}`);
  }
}

async function generatePresentation() {
  const dashboardImg = path.join(SCREENSHOT_DIR, 'dashboard.png');
  const validationImg = path.join(SCREENSHOT_DIR, 'validation.png');
  const viewerImg = path.join(SCREENSHOT_DIR, 'viewer_rbac.png');
  const emptyStateImg = path.join(SCREENSHOT_DIR, 'empty_state.png');

  [dashboardImg, validationImg, viewerImg, emptyStateImg].forEach(assertFileExists);

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Fullstack Developer Candidate';
  pptx.company = 'Veltro Labs (Simulated FS-023)';
  pptx.subject = 'Creare Mind Technical Assessment FS-023 — Subscription Tracker';
  pptx.title = 'SubLedger — Software Subscription & Renewal Tracker';

  // =========================================================================
  // SLIDE 1: Title Hero
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: COLORS.navy };

    // Accent strip
    s.addShape('rect', {
      x: 0,
      y: 0,
      w: 0.22,
      h: 7.5,
      fill: { color: COLORS.indigo },
      line: { color: COLORS.indigo, width: 0 },
    });

    // Badge pill
    s.addShape('roundRect', {
      x: 0.9,
      y: 1.15,
      w: 4.1,
      h: 0.4,
      rectRadius: 0.12,
      fill: { color: COLORS.slateDark },
      line: { color: COLORS.indigo, width: 1 },
    });
    s.addText('CREARE MIND ASSESSMENT  ·  FS-023', {
      x: 0.9,
      y: 1.2,
      w: 4.1,
      h: 0.3,
      align: 'center',
      fontFace: FONT_HEAD,
      fontSize: 10.5,
      bold: true,
      color: COLORS.indigoSoft,
      charSpacing: 1.2,
    });

    // Brand mark + Title
    s.addShape('roundRect', {
      x: 0.9,
      y: 1.9,
      w: 0.72,
      h: 0.72,
      rectRadius: 0.14,
      fill: { color: COLORS.indigo },
      line: { color: COLORS.indigo, width: 0 },
    });
    s.addText('SL', {
      x: 0.9,
      y: 2.02,
      w: 0.72,
      h: 0.48,
      align: 'center',
      fontFace: FONT_HEAD,
      fontSize: 22,
      bold: true,
      color: COLORS.white,
    });

    s.addText('SubLedger', {
      x: 1.82,
      y: 1.88,
      w: 9.8,
      h: 0.72,
      fontFace: FONT_HEAD,
      fontSize: 42,
      bold: true,
      color: COLORS.white,
    });

    s.addText('Software Subscription & Renewal Tracker', {
      x: 0.9,
      y: 2.75,
      w: 10.8,
      h: 0.6,
      fontFace: FONT_HEAD,
      fontSize: 24,
      color: COLORS.indigoSoft,
    });

    s.addText(
      'Standalone fullstack prototype for fictional client Veltro Labs — combining a responsive Next.js dashboard, dual-side Zod validation, server-enforced RBAC, and persistent SQLite / Supabase storage.',
      {
        x: 0.9,
        y: 3.5,
        w: 10.6,
        h: 0.85,
        fontFace: FONT_BODY,
        fontSize: 14.5,
        color: 'CBD5E1',
        lineSpacingMultiple: 1.25,
      }
    );

    // Bottom highlight tiles
    const tiles = [
      { label: 'STACK', val: 'Next.js 15 · React 19 · TS' },
      { label: 'VALIDATION', val: 'Shared Zod (Client + API)' },
      { label: 'SECURITY', val: 'HMAC Cookie RBAC (401/403)' },
      { label: 'STORAGE', val: 'SQLite + Supabase Ready' },
    ];
    tiles.forEach((t, idx) => {
      const tx = 0.9 + idx * 2.95;
      addCard(s, tx, 5.15, 2.75, 1.1, {
        fill: COLORS.slateDark,
        border: '334155',
      });
      s.addText(t.label, {
        x: tx + 0.2,
        y: 5.3,
        w: 2.35,
        h: 0.25,
        fontFace: FONT_HEAD,
        fontSize: 9.5,
        bold: true,
        color: COLORS.indigoSoft,
        charSpacing: 1.1,
      });
      s.addText(t.val, {
        x: tx + 0.2,
        y: 5.62,
        w: 2.35,
        h: 0.45,
        fontFace: FONT_BODY,
        fontSize: 13,
        bold: true,
        color: COLORS.white,
      });
    });

    s.addText('Individual Fullstack Assignment  ·  December 2026  ·  Synthetic Records Only (Zero PII)', {
      x: 0.9,
      y: 6.75,
      w: 11.5,
      h: 0.3,
      fontFace: FONT_BODY,
      fontSize: 10.5,
      color: '94A3B8',
    });
  }

  // =========================================================================
  // SLIDE 2: Problem Brief & Fictional Client Scenario
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Context & Requirements', 'Problem Brief & Fictional Scenario: Veltro Labs', 2);

    // Left Card: Scenario
    addCard(s, 0.65, 1.35, 5.8, 5.35);
    s.addText('Fictional Client Scenario', {
      x: 0.95,
      y: 1.6,
      w: 5.2,
      h: 0.35,
      fontFace: FONT_HEAD,
      fontSize: 16,
      bold: true,
      color: COLORS.navy,
    });
    s.addText(
      'Veltro Labs is an independent fictional software studio managing 8–15 recurring SaaS tools across Engineering, Design, Infrastructure, Security, and Operations. Previously tracked in ad-hoc spreadsheets, upcoming renewals and seat counts lacked a single source of truth.',
      {
        x: 0.95,
        y: 2.05,
        w: 5.2,
        h: 1.2,
        fontFace: FONT_BODY,
        fontSize: 12.5,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.25,
      }
    );

    addCard(s, 0.95, 3.45, 5.2, 1.4, { fill: COLORS.indigoLight, border: COLORS.indigoSoft });
    s.addText('Core Business Objective', {
      x: 1.15,
      y: 3.6,
      w: 4.8,
      h: 0.3,
      fontFace: FONT_HEAD,
      fontSize: 12.5,
      bold: true,
      color: COLORS.indigo,
    });
    s.addText(
      'Record software subscriptions and renewal dates in a narrow, reliable end-to-end application with normalized recurring spend, renewal urgency alerts, and role-safe mutations.',
      {
        x: 1.15,
        y: 3.92,
        w: 4.8,
        h: 0.8,
        fontFace: FONT_BODY,
        fontSize: 11.5,
        color: COLORS.navy,
        lineSpacingMultiple: 1.2,
      }
    );

    addCard(s, 0.95, 5.05, 5.2, 1.35, { fill: COLORS.emeraldLight, border: 'A7F3D0' });
    s.addText('Privacy & Synthetic Data Compliance', {
      x: 1.15,
      y: 5.2,
      w: 4.8,
      h: 0.3,
      fontFace: FONT_HEAD,
      fontSize: 12.5,
      bold: true,
      color: COLORS.emerald,
    });
    s.addText(
      'Zero real company integrations, personal data, or live credentials. Uses synthetic personas (Nadia Chen, Rohan Mehta) and reserved @veltro-demo.example identities.',
      {
        x: 1.15,
        y: 5.52,
        w: 4.8,
        h: 0.75,
        fontFace: FONT_BODY,
        fontSize: 11.5,
        color: COLORS.navy,
        lineSpacingMultiple: 1.2,
      }
    );

    // Right Card: Mandatory Requirements Checklist
    addCard(s, 6.75, 1.35, 5.93, 5.35);
    s.addText('FS-023 Mandatory Requirements Mapped', {
      x: 7.05,
      y: 1.6,
      w: 5.3,
      h: 0.35,
      fontFace: FONT_HEAD,
      fontSize: 16,
      bold: true,
      color: COLORS.navy,
    });

    const reqs = [
      ['Usable End-to-End Screen', 'Responsive KPI dashboard, Renewal Radar, searchable table, modal CRUD, and CSV export.'],
      ['Core Business Operation', 'Normalized USD monthly/annual spend, urgency tiers, and EOM-safe one-click cycle renewals.'],
      ['Persistent Synthetic Records', 'SQLite local DB (zero-config) + Supabase Postgres migration with app_meta seed guard.'],
      ['Dual-Side Input Validation', 'Shared Zod schema enforces rules in React UI AND API handlers (HTTP 400 + fieldErrors).'],
      ['Role-Based Access Control', 'Server-signed HMAC cookie differentiates Admin (full CRUD) vs Viewer (403 Forbidden).'],
      ['Empty State & Reload Safety', 'Clearing all records persists 0 rows across reloads instead of silently re-seeding.'],
    ];

    reqs.forEach(([heading, desc], i) => {
      const ry = 2.1 + i * 0.74;
      s.addShape('roundRect', {
        x: 7.05,
        y: ry,
        w: 0.24,
        h: 0.24,
        rectRadius: 0.06,
        fill: { color: COLORS.emerald },
        line: { color: COLORS.emerald, width: 0 },
      });
      s.addText('✓', {
        x: 7.05,
        y: ry - 0.01,
        w: 0.24,
        h: 0.24,
        align: 'center',
        fontFace: FONT_BODY,
        fontSize: 10,
        bold: true,
        color: COLORS.white,
      });
      s.addText(heading, {
        x: 7.42,
        y: ry - 0.04,
        w: 5.0,
        h: 0.26,
        fontFace: FONT_HEAD,
        fontSize: 12,
        bold: true,
        color: COLORS.navy,
      });
      s.addText(desc, {
        x: 7.42,
        y: ry + 0.22,
        w: 5.0,
        h: 0.42,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: COLORS.muted,
      });
    });
  }

  // =========================================================================
  // SLIDE 3: Three-Day Execution Plan & User Journey
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Execution Roadmap', 'Three-Day Execution Plan & End-to-End User Journey', 3);

    const days = [
      {
        day: 'DAY 1',
        title: 'Schema, API & Seed Design',
        color: COLORS.indigo,
        bg: COLORS.indigoLight,
        bullets: [
          'Mapped user journey from dashboard inspection to renewal & empty-state flows.',
          'Defined 14-column subscription schema, enums, and domain metrics.',
          'Authored 9 fictional Veltro Labs records with relative urgency dates.',
        ],
      },
      {
        day: 'DAY 2',
        title: 'UI, API & Persistence Build',
        color: COLORS.sky,
        bg: COLORS.skyLight,
        bullets: [
          'Built Next.js 15 App Router UI with KPI cards, Radar, and Filterable Table.',
          'Implemented 6 REST route handlers with shared Zod & HMAC RBAC checks.',
          'Wired Repository Pattern for local node:sqlite and Supabase Postgres.',
        ],
      },
      {
        day: 'DAY 3',
        title: 'Hardening, Testing & Demo',
        color: COLORS.emerald,
        bg: COLORS.emeraldLight,
        bullets: [
          'Wrote 13 Vitest tests covering validation, reload safety, and 401/403 RBAC.',
          'Verified full end-to-end flows live in Chromium on production build.',
          'Produced README, Implementation Notes, and 10-slide presentation.',
        ],
      },
    ];

    days.forEach((d, idx) => {
      const cx = 0.65 + idx * 4.1;
      addCard(s, cx, 1.35, 3.83, 3.15);
      s.addShape('roundRect', {
        x: cx + 0.25,
        y: 1.58,
        w: 0.95,
        h: 0.3,
        rectRadius: 0.08,
        fill: { color: d.bg },
        line: { color: d.color, width: 0.75 },
      });
      s.addText(d.day, {
        x: cx + 0.25,
        y: 1.6,
        w: 0.95,
        h: 0.26,
        align: 'center',
        fontFace: FONT_HEAD,
        fontSize: 10,
        bold: true,
        color: d.color,
      });
      s.addText(d.title, {
        x: cx + 0.25,
        y: 2.0,
        w: 3.33,
        h: 0.35,
        fontFace: FONT_HEAD,
        fontSize: 14.5,
        bold: true,
        color: COLORS.navy,
      });
      d.bullets.forEach((b, bi) => {
        s.addText(`•  ${b}`, {
          x: cx + 0.25,
          y: 2.48 + bi * 0.62,
          w: 3.33,
          h: 0.56,
          fontFace: FONT_BODY,
          fontSize: 11,
          color: COLORS.slateText,
          lineSpacingMultiple: 1.15,
        });
      });
    });

    // Bottom User Journey Strip
    addCard(s, 0.65, 4.78, 12.03, 1.95);
    s.addText('Core End-to-End User Journey', {
      x: 0.95,
      y: 4.98,
      w: 6.0,
      h: 0.3,
      fontFace: FONT_HEAD,
      fontSize: 14,
      bold: true,
      color: COLORS.navy,
    });

    const steps = [
      ['1. Inspect', 'Review KPI spend & Renewal Radar alerts'],
      ['2. Validate', 'Submit form checked by shared Zod rules'],
      ['3. Persist', 'Write to SQLite / Postgres & verify reload'],
      ['4. Renew', 'Advance date +1 cycle (EOM/leap safe)'],
      ['5. Audit', 'Switch to Viewer for read-only lock'],
    ];

    steps.forEach(([st, desc], i) => {
      const sx = 0.92 + i * 2.34;
      addCard(s, sx, 5.4, 2.15, 1.08, { fill: COLORS.bgLight, border: COLORS.border });
      s.addText(st, {
        x: sx + 0.14,
        y: 5.52,
        w: 1.87,
        h: 0.28,
        fontFace: FONT_HEAD,
        fontSize: 12,
        bold: true,
        color: COLORS.indigo,
      });
      s.addText(desc, {
        x: sx + 0.14,
        y: 5.84,
        w: 1.87,
        h: 0.55,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: COLORS.slateText,
      });
    });
  }

  // =========================================================================
  // SLIDE 4: System Architecture & Tech Stack
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Technical Architecture', 'Layered Fullstack Design & Dual-Adapter Persistence', 4);

    // Left 3 Horizontal Architecture Layers
    const layers = [
      {
        title: '1. Presentation Layer — Next.js 15 App Router + React 19 + Tailwind CSS',
        color: COLORS.indigo,
        bg: COLORS.indigoLight,
        body: 'Modular components: SubscriptionTrackerApp orchestrates KPI metrics, RenewalRadar, SubscriptionTable (desktop table + responsive mobile cards + CSV export), Zod-validated SubscriptionModal, and ConfirmDialog.',
      },
      {
        title: '2. Application & Security Layer — Next.js REST API + Zod + HMAC-SHA256',
        color: COLORS.sky,
        bg: COLORS.skyLight,
        body: 'Server handlers enforce role permissions from signed HttpOnly cookies (401/403), validate JSON payloads via shared Zod schemas (400 + fieldErrors), and compute normalized USD spend, urgency badges, and EOM-safe renewals.',
      },
      {
        title: '3. Persistence Layer — Repository Pattern (SQLite Local & Supabase Postgres)',
        color: COLORS.emerald,
        bg: COLORS.emeraldLight,
        body: 'Single SubscriptionRepository interface automatically selects SupabaseSubscriptionRepository when cloud keys are present, or zero-config SqliteSubscriptionRepository (Node 24 node:sqlite with WAL mode) locally.',
      },
    ];

    layers.forEach((l, idx) => {
      const ly = 1.35 + idx * 1.82;
      addCard(s, 0.65, ly, 7.7, 1.62);
      s.addShape('rect', {
        x: 0.65,
        y: ly,
        w: 0.12,
        h: 1.62,
        fill: { color: l.color },
        line: { color: l.color, width: 0 },
      });
      s.addText(l.title, {
        x: 0.95,
        y: ly + 0.2,
        w: 7.15,
        h: 0.34,
        fontFace: FONT_HEAD,
        fontSize: 13.5,
        bold: true,
        color: COLORS.navy,
      });
      s.addText(l.body, {
        x: 0.95,
        y: ly + 0.62,
        w: 7.15,
        h: 0.84,
        fontFace: FONT_BODY,
        fontSize: 11.5,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.2,
      });
    });

    // Right Column: Engineering Highlights
    addCard(s, 8.65, 1.35, 4.03, 5.26, { fill: COLORS.navy, border: COLORS.navy });
    s.addText('Key Engineering Choices', {
      x: 8.95,
      y: 1.62,
      w: 3.43,
      h: 0.35,
      fontFace: FONT_HEAD,
      fontSize: 15.5,
      bold: true,
      color: COLORS.white,
    });

    const choices = [
      ['Zero-Config SQLite', 'Uses Node 24 process.getBuiltinModule("node:sqlite") — zero native C++ build headaches and zero Webpack bundling warnings.'],
      ['Partial PATCH Safety', 'Separate update Zod schema omits .default() so partial updates never overwrite omitted fields.'],
      ['Strict RLS Migration', 'Postgres schema locks down anon & authenticated PostgREST roles; all writes pass through API RBAC.'],
      ['Formula-Safe CSV', 'Escapes quotes/commas and neutralizes leading =, +, -, @ characters in exported cells.'],
    ];

    choices.forEach(([head, text], i) => {
      const cy = 2.15 + i * 1.1;
      s.addText(head, {
        x: 8.95,
        y: cy,
        w: 3.43,
        h: 0.28,
        fontFace: FONT_HEAD,
        fontSize: 12,
        bold: true,
        color: COLORS.indigoSoft,
      });
      s.addText(text, {
        x: 8.95,
        y: cy + 0.3,
        w: 3.43,
        h: 0.72,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: 'CBD5E1',
        lineSpacingMultiple: 1.15,
      });
    });
  }

  // =========================================================================
  // SLIDE 5: Data Model & REST API Contract
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Schema & Endpoints', 'Database Schema Constraints & REST API Contract', 5);

    // Left: Schema card
    addCard(s, 0.65, 1.35, 5.2, 5.35);
    s.addText('subscriptions Table (SQLite & Postgres)', {
      x: 0.9,
      y: 1.58,
      w: 4.7,
      h: 0.34,
      fontFace: FONT_HEAD,
      fontSize: 14.5,
      bold: true,
      color: COLORS.navy,
    });

    const schemaRows = [
      [
        { text: 'Column', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
        { text: 'Type / Constraint', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
      ],
      ['id', 'bigint identity PK / INTEGER AI'],
      ['name, vendor', 'text (trimmed 2–100 chars)'],
      ['category', '7 enum values + CHECK index'],
      ['billing_cycle', 'monthly | quarterly | annual'],
      ['cost, currency', 'numeric(12,2) >= 0; USD/EUR/GBP/INR'],
      ['seats', 'integer 1–10,000'],
      ['renewal_date', 'YYYY-MM-DD (indexed, 2020–2040)'],
      ['status, auto_renew', 'active/trial/paused/cancelled; bool'],
      ['department, owner', 'text (2–60 / 2–80 chars)'],
      ['app_meta', 'key/value store (initialized_seed guard)'],
    ];

    s.addTable(schemaRows, {
      x: 0.9,
      y: 2.02,
      w: 4.7,
      rowH: 0.4,
      fontFace: FONT_BODY,
      fontSize: 10,
      color: COLORS.slateText,
      border: { type: 'solid', color: COLORS.borderLight, pt: 0.75 },
      colW: [1.75, 2.95],
    });

    // Right: API Contract table
    addCard(s, 6.1, 1.35, 6.58, 5.35);
    s.addText('REST API Route Handlers (src/app/api/**)', {
      x: 6.35,
      y: 1.58,
      w: 6.1,
      h: 0.34,
      fontFace: FONT_HEAD,
      fontSize: 14.5,
      bold: true,
      color: COLORS.navy,
    });

    const apiRows = [
      [
        { text: 'Endpoint', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
        { text: 'Role', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
        { text: 'Purpose & Status Codes', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
      ],
      ['GET /api/health', 'Public', 'Storage engine & row count (200)'],
      ['GET, POST /api/session', 'Public', 'Read/switch Admin or Viewer cookie (200, 400)'],
      ['GET /api/subscriptions', 'Public', 'Search, filter, sort + KPI summary (200)'],
      ['POST /api/subscriptions', 'Admin', 'Create validated subscription (201, 400, 401, 403)'],
      ['GET /api/subscriptions/[id]', 'Public', 'Fetch single enriched record (200, 400, 404)'],
      ['PATCH /api/subscriptions/[id]', 'Admin', 'Partial update with Zod check (200, 400, 401, 403, 404)'],
      ['DELETE /api/subscriptions/[id]', 'Admin', 'Delete persisted record (200, 400, 401, 403, 404)'],
      ['POST /api/subscriptions/[id]/renew', 'Admin', 'Advance date +1 period, trial→active (200, 401, 403)'],
      ['POST /api/subscriptions/reset', 'Admin', 'Seed 9 samples or clear to 0 (200, 400, 401, 403)'],
    ];

    s.addTable(apiRows, {
      x: 6.35,
      y: 2.02,
      w: 6.08,
      rowH: 0.44,
      fontFace: FONT_BODY,
      fontSize: 9.8,
      color: COLORS.slateText,
      border: { type: 'solid', color: COLORS.borderLight, pt: 0.75 },
      colW: [2.25, 0.78, 3.05],
    });
  }

  // =========================================================================
  // SLIDE 6: Live Demo — Executive Dashboard & Renewal Radar
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Live Application Demo', 'Executive Dashboard, Spend KPIs & Upcoming Renewals Radar', 6);

    // Framed screenshot on left (1440x900 -> 1.6:1 -> w=8.1, h=5.06)
    addCard(s, 0.65, 1.3, 8.3, 5.3, { fill: COLORS.white, border: COLORS.border });
    s.addImage({
      path: dashboardImg,
      x: 0.75,
      y: 1.4,
      w: 8.1,
      h: 5.06,
    });

    // Right Callouts
    const callouts = [
      {
        title: '1. Portfolio Spend KPIs',
        color: COLORS.indigo,
        text: 'Aggregates active + trial subscriptions into USD monthly & annualized run rates ($1,976.70/mo) while ignoring paused/cancelled spend.',
      },
      {
        title: '2. Upcoming Renewals Radar',
        color: COLORS.rose,
        text: 'Highlights the 4 soonest renewals with live day countdowns, auto/manual indicators, and one-click Renew action.',
      },
      {
        title: '3. Interactive Directory',
        color: COLORS.emerald,
        text: 'Server-backed search, status/category/cycle filters, multi-column sorting, and one-click CSV export.',
      },
      {
        title: '4. Active Storage Badge',
        color: COLORS.slateText,
        text: 'Live footer confirms active SQLite (Local) persistence or Supabase (Postgres) when deployed.',
      },
    ];

    callouts.forEach((c, i) => {
      const cy = 1.3 + i * 1.35;
      addCard(s, 9.15, cy, 3.53, 1.2);
      s.addText(c.title, {
        x: 9.33,
        y: cy + 0.14,
        w: 3.18,
        h: 0.28,
        fontFace: FONT_HEAD,
        fontSize: 12,
        bold: true,
        color: c.color,
      });
      s.addText(c.text, {
        x: 9.33,
        y: cy + 0.44,
        w: 3.18,
        h: 0.68,
        fontFace: FONT_BODY,
        fontSize: 10,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.15,
      });
    });
  }

  // =========================================================================
  // SLIDE 7: Dual-Side Validation & RBAC Access Control
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Security & Data Integrity', 'Dual-Side Input Validation & Server-Enforced RBAC', 7);

    // Left panel: Validation screenshot
    addCard(s, 0.65, 1.3, 5.88, 5.45);
    s.addText('Client + Server Zod Validation (HTTP 400)', {
      x: 0.85,
      y: 1.46,
      w: 5.48,
      h: 0.3,
      fontFace: FONT_HEAD,
      fontSize: 13,
      bold: true,
      color: COLORS.rose,
    });
    s.addImage({
      path: validationImg,
      x: 0.85,
      y: 1.84,
      w: 5.48,
      h: 3.425,
    });
    s.addText(
      '• Shared Zod schema rejects blank fields, negative costs (-50), 0 or decimal seats, and impossible calendar dates (2026-02-30).\n• API mirrors identical checks returning structured 400 fieldErrors.',
      {
        x: 0.85,
        y: 5.42,
        w: 5.48,
        h: 1.15,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.25,
      }
    );

    // Right panel: Viewer RBAC screenshot
    addCard(s, 6.8, 1.3, 5.88, 5.45);
    s.addText('Role-Based Access Control (Viewer Mode → HTTP 403)', {
      x: 7.0,
      y: 1.46,
      w: 5.48,
      h: 0.3,
      fontFace: FONT_HEAD,
      fontSize: 13,
      bold: true,
      color: COLORS.amber,
    });
    s.addImage({
      path: viewerImg,
      x: 7.0,
      y: 1.84,
      w: 5.48,
      h: 3.425,
    });
    s.addText(
      '• Role switcher sets an HMAC-SHA256 signed HttpOnly cookie verified via timingSafeEqual.\n• Viewer role locks all UI mutations and rejects direct POST/PATCH/DELETE calls with 403 Forbidden (401 if tampered).',
      {
        x: 7.0,
        y: 5.42,
        w: 5.48,
        h: 1.15,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.25,
      }
    );
  }

  // =========================================================================
  // SLIDE 8: Persistence, Reload Safety & Empty State
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Persistence Engineering', 'Reload Durability & True Empty-State Handling', 8);

    // Left: Empty State Screenshot
    addCard(s, 0.65, 1.32, 7.6, 4.86);
    s.addImage({
      path: emptyStateImg,
      x: 0.75,
      y: 1.42,
      w: 7.4,
      h: 4.625,
    });
    s.addText('Verified in live browser: Clearing all records renders the empty state and stays 0/0 after full reload.', {
      x: 0.65,
      y: 6.28,
      w: 7.6,
      h: 0.45,
      fontFace: FONT_BODY,
      fontSize: 11,
      italic: true,
      color: COLORS.muted,
    });

    // Right: Explanation Cards
    addCard(s, 8.5, 1.32, 4.18, 2.5);
    s.addText('Why app_meta Prevents Re-Seed Bugs', {
      x: 8.75,
      y: 1.54,
      w: 3.68,
      h: 0.34,
      fontFace: FONT_HEAD,
      fontSize: 13.5,
      bold: true,
      color: COLORS.navy,
    });
    s.addText(
      'Naive prototypes re-seed whenever COUNT(*) === 0, making an intentional empty state vanish on page refresh.\n\nSubLedger stores initialized_seed = "true" in app_meta on first boot—so deleting or clearing every record survives reloads cleanly.',
      {
        x: 8.75,
        y: 1.96,
        w: 3.68,
        h: 1.65,
        fontFace: FONT_BODY,
        fontSize: 11,
        color: COLORS.slateText,
        lineSpacingMultiple: 1.2,
      }
    );

    addCard(s, 8.5, 4.02, 4.18, 2.7, { fill: COLORS.indigoLight, border: COLORS.indigoSoft });
    s.addText('Verified Persistence Scenarios', {
      x: 8.75,
      y: 4.24,
      w: 3.68,
      h: 0.32,
      fontFace: FONT_HEAD,
      fontSize: 13.5,
      bold: true,
      color: COLORS.indigo,
    });
    s.addText(
      '✓ Create "Sentry Business" → reload → 10 records persist\n\n✓ Clear all records → reload → 0 records & empty state persist\n\n✓ One-click "Load Sample Data" restores 9 synthetic records',
      {
        x: 8.75,
        y: 4.66,
        w: 3.68,
        h: 1.85,
        fontFace: FONT_BODY,
        fontSize: 11,
        color: COLORS.navy,
        lineSpacingMultiple: 1.2,
      }
    );
  }

  // =========================================================================
  // SLIDE 9: Verification & Acceptance Checks Matrix
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Quality Assurance', 'Automated Tests & FS-023 Acceptance Gate Verification', 9);

    // Top 3 KPI boxes for test execution
    const metrics = [
      { k: 'TYPESCRIPT & BUILD', v: '0 Errors', sub: 'tsc --noEmit & next build passed cleanly', c: COLORS.indigo },
      { k: 'AUTOMATED VITEST SUITE', v: '13 / 13 Passed', sub: '3 suites: validation, repository, API RBAC', c: COLORS.emerald },
      { k: 'LIVE BROWSER E2E', v: 'All Gates Passed', sub: 'Production server verified in Chromium (1440×900)', c: COLORS.sky },
    ];
    metrics.forEach((m, i) => {
      const mx = 0.65 + i * 4.1;
      addCard(s, mx, 1.3, 3.83, 1.22);
      s.addText(m.k, {
        x: mx + 0.22,
        y: 1.44,
        w: 3.4,
        h: 0.24,
        fontFace: FONT_HEAD,
        fontSize: 9.5,
        bold: true,
        color: COLORS.muted,
        charSpacing: 1.0,
      });
      s.addText(m.v, {
        x: mx + 0.22,
        y: 1.7,
        w: 3.4,
        h: 0.4,
        fontFace: FONT_HEAD,
        fontSize: 20,
        bold: true,
        color: m.c,
      });
      s.addText(m.sub, {
        x: mx + 0.22,
        y: 2.14,
        w: 3.4,
        h: 0.26,
        fontFace: FONT_BODY,
        fontSize: 10,
        color: COLORS.slateText,
      });
    });

    // Acceptance Matrix Table
    addCard(s, 0.65, 2.75, 12.03, 4.0);
    const gateRows = [
      [
        { text: 'FS-023 Acceptance Check', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
        { text: 'Verification Method', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
        { text: 'Observed Result', options: { bold: true, fill: { color: COLORS.bgLight }, color: COLORS.navy } },
      ],
      ['Record software subscriptions & renewal dates', 'POST /api/subscriptions + live modal UI', 'PASS — Created Sentry Business (201) & updated KPIs'],
      ['Complete workflow from UI to persistent storage', 'SQLite repo restart test + browser page.reload()', 'PASS — Record & updates persist across restarts'],
      ['Invalid input rejected on both client and server', 'Zod unit tests, API 400 test & modal negative inputs', 'PASS — Inline errors & HTTP 400 fieldErrors returned'],
      ['Empty state works & survives reload', 'repository.test.ts clearAll + browser Clear & Reload', 'PASS — Clean empty card shown; 0/0 persists on reload'],
      ['Role access restrictions enforced', 'api.test.ts (401/403) + Viewer switcher in Chromium', 'PASS — UI buttons locked & server rejects mutations (403)'],
      ['No real credentials or personal data', 'Seed inspection & automated test assertion', 'PASS — Fictional Veltro Labs & .example emails only'],
    ];

    s.addTable(gateRows, {
      x: 0.9,
      y: 2.95,
      w: 11.53,
      rowH: 0.48,
      fontFace: FONT_BODY,
      fontSize: 10.5,
      color: COLORS.slateText,
      border: { type: 'solid', color: COLORS.borderLight, pt: 0.75 },
      colW: [3.85, 3.85, 3.83],
    });
  }

  // =========================================================================
  // SLIDE 10: Deployment Readiness & Deliverables Summary
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 'Deployment & Handover', 'Local Quickstart, Cloud Deployment & Assessment Deliverables', 10);

    // Left: Local + Cloud Deployment
    addCard(s, 0.65, 1.35, 5.8, 5.35);
    s.addText('Zero-Config Local & Cloud Ready', {
      x: 0.92,
      y: 1.58,
      w: 5.26,
      h: 0.35,
      fontFace: FONT_HEAD,
      fontSize: 15.5,
      bold: true,
      color: COLORS.navy,
    });

    addCard(s, 0.92, 2.08, 5.26, 1.8, { fill: COLORS.bgLight, border: COLORS.border });
    s.addText('Local Execution (SQLite Built-In)', {
      x: 1.12,
      y: 2.22,
      w: 4.86,
      h: 0.28,
      fontFace: FONT_HEAD,
      fontSize: 12,
      bold: true,
      color: COLORS.indigo,
    });
    s.addText(
      'npm install\nnpm run typecheck && npm test && npm run build\nnpm run dev   # http://localhost:3000',
      {
        x: 1.12,
        y: 2.58,
        w: 4.86,
        h: 1.1,
        fontFace: 'Consolas',
        fontSize: 11,
        color: COLORS.navy,
        lineSpacingMultiple: 1.3,
      }
    );

    addCard(s, 0.92, 4.1, 5.26, 2.3, { fill: COLORS.emeraldLight, border: 'A7F3D0' });
    s.addText('Production Path (Vercel + Supabase Postgres)', {
      x: 1.12,
      y: 4.24,
      w: 4.86,
      h: 0.28,
      fontFace: FONT_HEAD,
      fontSize: 12,
      bold: true,
      color: COLORS.emerald,
    });
    s.addText(
      '1. Apply supabase/migrations/20261212000000_init_subscriptions.sql\n2. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY & SESSION_SECRET on Vercel\n3. Deploy from GitHub — repository auto-switches to Postgres with RLS enabled',
      {
        x: 1.12,
        y: 4.62,
        w: 4.86,
        h: 1.6,
        fontFace: FONT_BODY,
        fontSize: 11,
        color: COLORS.navy,
        lineSpacingMultiple: 1.25,
      }
    );

    // Right: Deliverables Checklist
    addCard(s, 6.75, 1.35, 5.93, 5.35, { fill: COLORS.navy, border: COLORS.navy });
    s.addText('Creare Mind 4 Deliverables Checklist', {
      x: 7.05,
      y: 1.6,
      w: 5.33,
      h: 0.36,
      fontFace: FONT_HEAD,
      fontSize: 16,
      bold: true,
      color: COLORS.white,
    });

    const delivs = [
      ['1. GitHub Repository Source', 'Complete TypeScript/Next.js codebase, tests, migration SQL, and clean Git history ready to push.'],
      ['2. Live Working Prototype', 'Production-built & verified locally; Vercel + Supabase adapter pre-configured for instant cloud link.'],
      ['3. Detailed Implementation Notes', 'Ready-to-paste technical breakdown saved at docs/IMPLEMENTATION_NOTES.md & README.md.'],
      ['4. PowerPoint Presentation (.PPTX)', 'This 10-slide executive deck saved at deliverables/FS-023-SubLedger-Presentation.pptx (< 4 MB).'],
    ];

    delivs.forEach(([title, desc], i) => {
      const dy = 2.2 + i * 1.05;
      addCard(s, 7.05, dy, 5.33, 0.9, { fill: COLORS.slateDark, border: '334155' });
      s.addText(title, {
        x: 7.25,
        y: dy + 0.12,
        w: 4.93,
        h: 0.26,
        fontFace: FONT_HEAD,
        fontSize: 12,
        bold: true,
        color: COLORS.indigoSoft,
      });
      s.addText(desc, {
        x: 7.25,
        y: dy + 0.42,
        w: 4.93,
        h: 0.4,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: 'CBD5E1',
      });
    });
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  await pptx.writeFile({ fileName: OUTPUT_PATH });
  const stats = fs.statSync(OUTPUT_PATH);
  const sizeKb = (stats.size / 1024).toFixed(1);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(3);
  console.log(`Generated ${OUTPUT_PATH} (${sizeKb} KB / ${sizeMb} MB)`);
  if (stats.size >= 4 * 1024 * 1024) {
    throw new Error(`Presentation exceeds 4 MB Creare Mind portal limit (${stats.size} bytes).`);
  }
}

generatePresentation().catch((error) => {
  console.error(error);
  process.exit(1);
});
