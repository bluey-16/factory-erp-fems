# Factory ERP — FEMS v1.0

**Formula-Driven & Discrete Manufacturing ERP.** A high-density manufacturing management system for businesses that buy, store, transform, assemble, inspect, and ship materials — built to the FEMS-PRD-001 specification.

## Overview

Factory ERP provides a single source of truth for manufacturing operations: an immutable stock movement ledger, a formula & batch manufacturing engine, and explicit inventory integrity rules that separate usable, reserved, quarantined, and blocked stock.

```
Usable Available = Physical On-Hand − Active Reservations − Quarantined / Quality Holds − Blocked / Expired
```

## Key Features

- **Stock Movement Ledger** — centralized, immutable `StockMovement` records covering receipts, production issues, transfers, adjustments, and outputs
- **Formula & Batch Manufacturing** — dynamic scaling from reference batch sizes (e.g. 1,000 kg → 2,500 kg) with concentric ingredient handling
- **Inventory Integrity** — explicit separation of usable, reserved, quarantined, and blocked/expired stock states
- **Reports & Documents** — client-side PDF (jsPDF) and spreadsheet (xlsx) generation
- **AI-Assisted Workflows** — optional Gemini-powered helpers via `@google/genai`

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts |
| Backend | NestJS, Prisma ORM, PostgreSQL, JWT auth, Argon2 password hashing |
| Tooling | ESLint, Jest, tsx, esbuild |

## Local Setup

### Prerequisites

- Node.js 20+
- PostgreSQL 14+

### 1. Backend

```powershell
cd server
npm install
Copy-Item .env.example .env        # then edit DATABASE_URL, JWT_SECRET
npm run db:migrate:dev             # apply Prisma migrations
npm run dev                        # API on http://localhost:3001
```

### 2. Frontend

```powershell
# from repo root
npm install
npm run dev                        # Vite dev server on http://localhost:3000
```

Set `APP_URL` in the root `.env` if you need to override the default app origin.

### 3. Verify

```powershell
curl http://localhost:3001/api/v1/health
```

## Environment Variables

Copy `server/.env.example` → `server/.env` and fill in real values. Never commit a real `.env`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Token signing secret (≥ 32 chars) |
| `CORS_ORIGINS` | Allowed origins (Vite dev server) |
| `LOG_LEVEL` | `error` \| `warn` \| `info` \| `debug` |
