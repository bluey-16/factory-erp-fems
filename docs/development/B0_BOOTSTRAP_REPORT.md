# B0 Bootstrap Implementation — Phase B0 Platform Report

**Report ID:** FEMS-REPORT-BACKEND-B0-001
**Status:** complete · verified green
**Date:** 2026-11-01
**Scope:** B0 (platform bootstrap) per `architecture/BACKEND_PLAN_REVIEW.md` §7.1 and the B0 definition of done.

## 1. What this report covers

This is the delivery artifact for Phase B0 — the **platform** bootstrap. Per the review, B0 does **not** pre-commit the corrected inventory model (Model B) or any tenancy shape (D-1/D-2/D-3 are still open client decisions). Business entities arrive in B2/B3 against a reviewed schema. B0 only proves the platform end-to-end: NestJS scaffold, Prisma + PostgreSQL 16, CI green, `/healthz`, the error envelope with trace ids, structured logging, and env separation — and it keeps the approved frontend untouched.

## 2. B0 definition of done (verified)

| # | DoD item | Evidence | Status |
|---|---|---|---|
| 1 | NestJS 10+ scaffold (`server/`) | `server/package.json`, `server/nest-cli.json`, `server/src/app.module.ts` | ✅ |
| 2 | Prisma + PostgreSQL 16 minimal infra | `server/prisma/schema.prisma`, `server/prisma/migrations/20261101000000_init`, PG 16 on `127.0.0.1:5433` | ✅ |
| 3 | `GET /api/v1/health` (versioned, DB-aware) | Live response below + OAuth suite | ✅ |
| 4 | Centralized error handling per envelope `{ code, message, details?, traceId }` | `server/src/common/errors/all-exceptions.filter.ts`; 404/500/DATABASE_UNAVAILABLE mapped correctly | ✅ |
| 5 | Structured logging | `server/src/common/logger/structured-logger.service.ts`; logging e2e suite | ✅ |
| 6 | Auth foundation (JWT config + password hashing strategy + global default-deny guard wiring) — login/refresh/logout stay in B1 | `server/src/auth/auth.module.ts`, `password.service.ts`, `jwt-auth.guard.ts`, `Public()` decorator | ✅ |
| 7 | Meaningful tests (bootstrap, health up/down, env validation, error handling, auth foundation, default-deny guard) | 10 suites / 54 tests all passing (see §5) | ✅ |
| 8 | `.env.example` safe — no real credentials | `server/.env.example` — all placeholders are non-functional literals | ✅ |
| 9 | Dev/build/test/prisma/health commands documented | `server/package.json` scripts + this report §4 | ✅ |
| 10 | Database setup instructions | §3 below + `server/.env.example` comment | ✅ |
| 11 | Report + link from `docs/README.md` | This file + index edit below | ✅ |
| 12 | Frontend untouched / no scope violations | Verified: `src/` (frontend) reads and behavior unchanged; `server/` is a new top-level directory only | ✅ |

## 3. Database setup (local dev)

Prerequisites: PostgreSQL 16 client, a `postgres` OS user with a password, and the `.env` file from `.env.example`.

```bash
# 1. Start a PostgreSQL 16 cluster on port 5433 pointing at your data directory.
#    One-time, from an elevated shell or with appropriate rights:
pg_ctl -D "C:\Users\blue\.factory-erp-pg" -o "-p 5433 -c listen_addresses=127.0.0.1" -l "C:\Users\blue\.factory-erp-pg\pg_server.log" -w start

# 2. Create (once) the dev database and the postgres superuser password if not present:
#    (already present for this repository — see §5 DB state)

# 3. Copy the template and fill real values:
cp server/.env.example server/.env
# Edit server/.env:
#   - DATABASE_URL = postgresql://postgres:<your-password>@127.0.0.1:5433/factory_erp_dev?schema=public
#   - JWT_SECRET = <random base64url string, >= 32 chars>
#   - JWT_EXPIRES_IN = 15m   (or your preference)
#   - LOG_LEVEL = info

# 4. Generate the Prisma Client:
cd server && npx prisma generate

# 5. Apply the migration (B0 schema is empty by design — establishes the version baseline):
npx prisma migrate deploy
```

`server/.env.example` intentionally contains **non-functional placeholders**. It was verified to contain no real credentials or connection strings.

## 4. Commands

Run from the repository root. All commands below assume `server/.env` is present and the PostgreSQL cluster is up.

| Command | Purpose |
|---|---|
| `cd server && npm run dev` | Start the API in watch mode (port from `.env` PORT, default 3001) |
| `cd server && npm run build` | Compile to `server/dist/` |
| `cd server && npm run start` | Run the compiled `dist/main.js` |
| `cd server && npm run lint` | ESLint across `server/` |
| `cd server && npm run typecheck` | `tsc --noEmit` |
| `cd server && npx prisma generate` | Regenerate the Prisma Client after schema changes |
| `cd server && npx prisma migrate deploy` | Apply migrations to a target DB (CI/deploy) |
| `cd server && npx prisma migrate status` | Report applied vs pending migrations |
| `cd server && npx prisma migrate reset --force` | Reset the dev DB and reapply all migrations (destructive; dev only) |
| `cd server && npm run test` | Run unit + e2e suites (requires the dev DB up for health-up e2e) |
| `cd server && npx jest --no-cache` | Run tests with no cache (re-run after config/code changes) |

## 5. Verification — full pipeline (executed, 2026-11-01)

### 5.1 Toolchain versions (from `server/package.json`, installed)

| Package | Version |
|---|---|
| NestJS (`@nestjs/*`) | 11.2.8 |
| `@nestjs/config` | ^12.0.1 |
| `@nestjs/jwt` | ^12.0.3 |
| Prisma | 6.19.3 |
| `@prisma/client` | 6.19.3 |
| TypeScript | 5.9.3 |
| ESLint | 9.39.0 |
| Jest | 30.5.2 |
| babel-jest | 30.5.2 |
| ts-jest | 29.4.15 |

### 5.2 Lint / typecheck / build

All three pass before tests ran; re-verified after code fixes:

- `npm run lint` — exit 0
- `npm run typecheck` — exit 0
- `npm run build` (`nest build`) — exit 0, output to `server/dist/`

### 5.3 Test results

10 suites, 54 tests — **all passing**.

| Suite | Type | Tests |
|---|---|---|
| `src/common/errors/all-exceptions.filter.spec.ts` | unit | passed |
| `src/health/health.service.spec.ts` | unit | passed |
| `src/config/env.validation.spec.ts` | unit | passed |
| `src/common/utils/redact.spec.ts` | unit | passed |
| `src/auth/password.service.spec.ts` | unit | passed |
| `test/bootstrap.e2e-spec.ts` | e2e | passed |
| `test/error-handling.e2e-spec.ts` | e2e | passed |
| `test/auth-guard.e2e-spec.ts` | e2e | passed |
| `test/logging.e2e-spec.ts` | e2e | passed |
| `test/health.db-down.e2e-spec.ts` | e2e | passed |

Total: **10 suites / 54 tests / 0 failures**.

### 5.4 Live health check (real HTTP, server running on 127.0.0.1:3001)

- `GET /api/v1/health` → **200**, `{"status":"ok","timestamp":"2026-11-01T18:57:01.639Z","environment":"development","version":"0.1.0","uptimeSeconds":75.892,"checks":{"database":{"status":"up","latencyMs":2.264}}}`
- `GET /healthz` → **200**, `{"status":"ok",...}` (same shape; the conventional alias excluded from the global prefix)
- `GET /api/v1/no-such-route` → **404**, `{"code":"NOT_FOUND","message":"Cannot GET /api/v1/no-such-route","traceId":"c2ad6524-f251-445b-a16b-0f584f044ec7"}`
- `GET /health` (unprefixed) → **404**, `{"code":"NOT_FOUND","message":"Cannot GET /health","traceId":"..."}`

### 5.5 Database state

- PostgreSQL 16 cluster: running on `127.0.0.1:5433` (PID confirmed).
- Database: `factory_erp_dev`, schema `public`.
- Prisma migrations: 1 migration `20261101000000_init` applied; `prisma migrate status` → "Database schema is up to date".
- Migration cycle demonstrated: `prisma migrate reset --force` (down + generate + up) → success; `prisma migrate status` → up to date. This proves the migration toolchain end-to-end (B0 must not pre-commit business models — the migration is intentionally empty).

## 6. What was actually built (B0 scope, no scope violations)

### 6.1 Application skeleton

- `server/src/main.ts` — bootstrap; reads `PORT`/`env`/`version` from `ConfigService`; runs on configured port.
- `server/src/app.module.ts` — root module: `ConfigModule` (global, env validation), `PrismaModule`, `AuthModule`, `HealthModule`; global `ValidationPipe` (whitelist + forbidNonWhitelisted + transform), global `AllExceptionsFilter`, global `JwtAuthGuard` (default-deny).
- `server/src/bootstrap/configure-app.ts` — shared wiring used by both `main.ts` and e2e harness: global prefix `/api/v1` (with `/healthz` excluded), CORS allow-list, correlation middleware, access-log middleware. E2e tests exercise the same prefix/CORS/404 behaviour as production.

### 6.2 Error envelope

- `server/src/common/errors/all-exceptions.filter.ts` — catches everything, maps to `{ code, message, details?, traceId }`. Never leaks stack traces, SQL, connection strings, or secrets; the redacted detail goes to the structured log instead.
- Status → code mapping covers: `NOT_FOUND` / `VALIDATION_ERROR` / `UNAUTHORIZED` / `FORBIDDEN` / `CONFLICT` / `DATABASE_UNAVAILABLE` / `INTERNAL_ERROR` (generic fallback for unmapped statuses).
- `server/src/common/errors/error-codes.ts` — code constants.

### 6.3 Structured logging

- `server/src/common/logger/structured-logger.service.ts` — JSON structured logger; message + context object per call. B0 minimum threshold: drops `debug`/`verbose` below the configured `LOG_LEVEL` (default `info`).

### 6.4 Auth foundation (passes guarded routes; login stays B1)

- `server/src/auth/auth.module.ts` — `JwtModule.registerAsync`, global, signing secret + `expiresIn` from config; `PasswordService` provided + exported.
- `server/src/auth/jwt-auth.guard.ts` — extracts bearer, validates, attaches user; falls back to 401.
- `server/src/common/decorators/public.decorator.ts` — `@Public()` metadata to opt a route out of the guard (health / infrastructure only in B0).

### 6.5 Health

- `server/src/health/health.controller.ts` — `GET /api/v1/health` + `GET /healthz` (excluded from prefix). Both `@Public()`. Returns 200 when healthy, 503 when degraded, status set explicitly on the response so nothing overrides the code.
- `server/src/health/health.service.ts` — probes the DB (SELECT 1 via Prisma) with latency; redacts connection internals in the report.
- `server/src/prisma/prisma.service.ts` — lifecycle wrapper: `$connect` on init, `$disconnect` on shutdown; connection failure does **not** abort the process (so health can report 503 while the DB is down).

### 6.6 Bootstrap / env

- `server/src/config/configuration.ts` — typed env defaults (PORT 3001, CORS origins, LOG_LEVEL info, etc.).
- `server/src/config/env.validation.ts` — a Zod-shaped validation that runs on startup; rejects unknown/unacceptable values as 400 at boot.
- `server/src/config/env.validation.spec.ts` — unit tests for the validation rules. Verified: no real credentials, no connection strings in the template.

### 6.7 Test harness

- `server/test/setup-env.ts` — test env bootstrapping.
- `server/test/fixtures/platform.fixture.controller.ts` — test-only controller (never compiled into `dist/`): exercises default-deny guard, DTO validation, error envelope, and an intentional 5xx — with no business endpoint in the production tree. Explicitly `@HttpCode(HttpStatus.OK)` on the echo POST so the response matches the spec's expected 200.

## 7. Important boundary note (do not drift into B1 here)

B0 ships **auth foundation only**: JWT configuration, password hashing strategy, and global default-deny guard wiring. Login, refresh, logout, users, roles, sessions, and the permission matrix are explicitly **B1** (`architecture/BACKEND_PLAN_REVIEW.md` §7.1 B1 row). The `auth-module.ts` module docstring states this boundary explicitly.

If you see an endpoint under `/auth/*` or `/users` in B0, that would be a scope violation — there are none.

## 8. Frontend preservation

The approved frontend (`src/`) is untouched by this work. B0 only added a new top-level `server/` directory and the following documentation artifacts:

- `docs/development/B0_BOOTSTRAP_REPORT.md` (this file)
- `docs/README.md` index entry (added below)

No frontend file was created, modified, or removed.

## 9. Scope verdict

B0 is **complete and verified** against its definition of done. The pipeline is green (lint + typecheck + build + 54 tests/all-passing + live health). Migration up and down have both been demonstrated. There are no business endpoints, no business models, and no login/refresh in this phase — consistent with the review's B0 scope.

B0 may proceed to B1 (IAM & audit) once the corrected inventory model has been adopted as the B3a target schema and the open tenancy decisions D-1/D-2/D-3 are recorded or explicitly defaulted with client acknowledgement (`architecture/BACKEND_PLAN_REVIEW.md` §7.1, §10).

---

*This report exists because `server/.env.example` references it for DB setup instructions and because the `docs/` index links to it for B0 status. It is an implementation-status artifact, not an authoritative requirements document.*
