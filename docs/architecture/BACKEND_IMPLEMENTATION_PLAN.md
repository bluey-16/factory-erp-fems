# BACKEND IMPLEMENTATION PLAN — Factory ERP & Manufacturing Management System (Phase 1 → Backend)

**Document ID:** FEMS-PLAN-BACKEND-001
**Companion to:** [`../audits/PROJECT_AUDIT_REPORT.md`](../audits/PROJECT_AUDIT_REPORT.md) (findings referenced as FIND-x)
**Authority sources:** [`../reference/Factory_ERP_Manufacturing_PRD_v1.0.md`](../reference/Factory_ERP_Manufacturing_PRD_v1.0.md) (FEMS-PRD-001 §5–§13), [`../reference/smart_lab_solutions_implementation_proposal.md`](../reference/smart_lab_solutions_implementation_proposal.md) (§3–§13), existing `src/types/erp.ts` + `src/context/ErpContext.tsx` (functional contract), `src/services/*` (calculation engines).

> **Guiding rule:** The approved UI is not redesigned. The React app keeps its screens and flows; the in-memory `ErpContext` is preserved but converted into an **API client + query-cache layer around a real backend**, keeping the `calculateAvailableStock`, `formulaEngine`, `mrpEngine`, and `traceabilityEngine` logic mirrored server-side as the authoritative implementation.

---

## 1. Scope separation (mandatory first section)

### 1.1 Phase 1 scope (build now) — intersected from PRD §11 Phase 1/2 + proposal §3

The binding Phase-1 contract is the Smart Lab Solutions proposal: **inventory management only**, with PRD Phase 1 foundation items (IAM, master data, ledger, audit) added where they are prerequisites for trustworthy inventory. Namely:

1. **IAM (PRD Phase 1)**: named users, login/JWT sessions, RBAC with permission matrix, audit logging with immutability controls.
2. **Master data (MD-001…007, 009)**: items, units/conversions (incl. density), warehouses, locations, suppliers (minimum needed for receiving).
3. **Core inventory (INV-001…013 core subset)**: ledger-first movements, balances with the 7 stock statuses, availability calc, transfers (incl. in-transit), adjustments, issues/returns, FG receipt, lots/expiry/FEFO, reversals, stock cards.
4. **Purchasing minimum (proposal boundary)**: suppliers + purchase orders as *reference documents for receiving* (single purpose: GRN linkage).
5. **Audit trail (IAM-006/007)** + notifications (in-app, WFA-001 subset).
6. Reports/API surface needed for the above + client-side PDF/XLSX export retained.

### 1.2 Future phases (do not build now; design only where cheap)

Per proposal §10 exclusions and PRD phases: purchasing depth (RFQ/landed cost/3-way match), formulation management beyond Phase-1 reference data, full MRP, production execution, quality module depth, sales/dispatch beyond needed dispatch reference, GL/accounting, maintenance, kiosk offline, hardware connectors, forecasting, multi-tenant. **However** the frontend screens for these exist and must remain visually unchanged — they stay on mock data until their phase.

### 1.3 Client clarification items (blockers for specific phases)

| # | Question | Blocks |
|---|---|---|
| Q-1 | Governed Phase-1 scope: proposal-inventory-only vs PRD-foundation (both) | Approval workflow details, RBAC depth |
| Q-2 | Deployment model (hosted multi-tenant vs single-deployment) | Schema tenancy, backup/restore targets (NFR-010/011) |
| Q-6 | Approval thresholds (POs, adjustments, write-offs) | Approval endpoint design |
| Q-4 | Currency pinning (ETB "br") | Currency fields |
| Q-3 | Amharic localization now or later | Content model |
| UAT data | Real item/warehouse/lot lists for cutover; opening balances | Data migration |

### 1.4 Technical assessment items (cannot be assumed)

HCM/payroll integration (vendor, APIs, network access, duplicate-posting rules); barcode/scanner hardware models; email/SMS providers; hosting platform. Until assessed, **no integration code is written** — the API layer isolates placeholders behind clearly versioned endpoints.

---

## 2. Recommended backend architecture

### 2.1 Stack decision (grounded in this project, not generic)

- The README explicitly designates **NestJS + PostgreSQL** as the intended backend and states the TS model "aligns 1:1 with PostgreSQL tables"; `express`/`dotenv` already in `package.json` signal a Node server expectation. Decision: **NestJS 10+ (Node 22) + Prisma + PostgreSQL 16**, exposing a REST API with JSON, JWT auth, and Zod-like class-validator validation. This preserves the existing TypeScript-first, engine-mirroring strategy.
- **Monorepo layout** (keep the existing frontend untouched where possible):

```
server/
  src/modules/<module>/   # NestJS: items, inventory, purchasing, production(handled later), iam, audit, notifications, settings
  prisma/schema.prisma    # entities in §4
shared/ (optional)        # reExport of formulaEngine/mrpEngine mirrored for test parity
```

- **API architecture:** REST, versioned `/api/v1/*`, JSON, cursor pagination for ledger queries, standard error envelope `{ code, message, details, traceId }` (supports NFR-006).
- **Auth:** JWT access (15 min) + refresh (rotating, httpOnly cookie), Argon2id password hashing, bcrypt fallback acceptable, MFA reserved for admin later (IAM-008). Serverside permission checks on every route via guard + per-module/action/warehouse scope claims (NFR-001 default-deny).
- **Validation:** DTO validation + business-rule validators (some rules like "formula approved to release" or "lot eligible to issue" belong in the domain services).
- **Business-logic organization:** pure services mirroring the SPA engines: `inventoryService` (availability, eligibility), `formulaEngine` (port of the existing file, unchanged algorithms — the existing tsx tests port directly), `mrpEngine` (Phase 2). Transactional orchestration lives in application services using Prisma `transactions` with row-locking.
- **Error handling:** typed domain errors (`NegativeStockError`, `DuplicatePostingError`, `NotAuthorizedError`…) mapped to 409/422/403 semantics.
- **Audit log (WORM):** append-only `audit_events` table; DB role restricted to INSERT+SELECT; app-level delete blocked via `ON DELETE RESTRICT` FKs from movements; optional hash chaining for tamper evidence (FIND-H-05 correction).
- **File storage:** none needed for Phase 1 beyond client-side PDF/XLSX export (already exists). Reserved for spec attachments in Phase 2+ (S3-compatible or local volume per hosting).

### 2.2 Integration strategy for the existing frontend (no UI rewrite)

1. Keep `ErpContext` as the **single coherent-state provider** (this preserves UX and most components).
2. Introduce `src/services/api/client.ts` (Axios or fetch wrapper) + TanStack Query (React 19 compatible) for caching/mutations.
3. Replace `ErpContext.tsx` collections progressively per module with query caches seeded from the API; keep the exact context-handler function signatures so page components don't change.
4. Replace the persona switcher with a real login route + auth guard in `router.tsx` (only *routing* change to `AppShell`; visual layout untouched).
5. `formulaEngine`, `mrpEngine`, `traceabilityEngine`, `inventoryService` stay in the frontend for optimistic UI, but the backend enforces the same numbers authoritatively.

---

## 3. Prisma schema (proved entities)

> Field and type names mirror `types/erp.ts` to keep adapters trivial.

| Entity | Core fields | Key behaviors |
|---|---|---|
| `Company` | id, name, currency (ETB default), fiscalSettings | Root tenancy (per Q-2 resolution) |
| `Factory` | id, code, name, companyId | One company → many factories |
| `Warehouse` | id, code, name, factoryId, type (raw_materials\|packaging\|finished_goods\|quarantine\|general\|spares), manager | Unique (companyId, code) |
| `Location` | id, warehouseId, code (aisle-rack-shelf-bin), maxWeightKg, isQuarantineArea | Unique warehouseId+code |
| `Item` | id, code, name, type, category, baseUnit, secondaryUnit, conversions JSON + value/date/status, activeConcentration, density, reorderPoint, safetyStock, minOrderQty, leadTimeDays, shelfLifeDays, batchTracking, standardCost, preferredSupplierId, lifecycleStatus, specVersion | Unique (companyId, code); lifecycle grants |
| `UomDefinition` | id, name, symbol, family (mass/volume/count) | For FBE-005 conversion matrix |
| `UnitConversion` | fromUom, toUom, factor, isDensityDependent, densityValue, effectiveDate | FBE-005 |
| `Supplier` | id, code, name, contact, paymentTerms, currency, suppliedItems linkage, status | Used for receiving references | 
| `PurchaseOrder` | id, poNumber (sequence-seeded), supplierId, factoryId/warehouseId expected, status (draft→pending_approval→approved→sent→[partially_]received→cancelled), deliveryDate, approvedBy | Line table; closed on fully-received |
| `PurchaseOrderLine` | orderedQty, receivedQty, unitPrice, needByDate | Over-delivery guard |
| `GoodsReceiptNote` | grnNumber, purchaseOrderId (nullable for direct receipt — proposal allows), supplierId, warehouseId, receivedBy, status (draft/inspected/posted/rejected) | Idempotency key on double-submit |
| `GoodsReceiptLine` | itemId, deliveredQty, lotNumber, supplierLotNumber, expiryDate, requiresQcInspection | |
| `Lot` | id, itemId, lotNumber, supplierLotNumber, receiptDate, manufacturingDate, expiryDate, currentStatus | TRC-002/003 carrier + FEFO sorting |
| `InventoryBalance` | id, itemId, warehouseId, locationId, lotId, onHand, reserved, quarantined, blocked, inTransit, unit, stockStatus | **Derived, never edited directly** — kept as a cache; authoritative = ledger + reservations; recompute on movement |
| `StockMovement` (append-only) | id, seq (bigserial), timestamp, movementType (12 enum), itemId, lotId, quantity signed, unit, warehouseId/locationId, referenceDocType/DocId, actor (userId), reason, costPerUnit, totalCost, reversalOfStockMovementId | **Immutable**; update/delete blocked |
| `Reservation` | itemId, lotId nullable, warehouseId, qty, ownerRefType/RefId (PO, WO, SO...), status (active/released/cancelled) | BR-004 integrity (per PRD INV-007) |
| `AuditEvent` | seq, timestamp, userId, module, action, entityType/Id, reason, before/after, ip, sessionId | WORM |
| `UserAccount` | email unique, username, fullName, role-belongs-to, status, passwordHash (Argon2id), passwordChangedAt, department, factoryId, lastLoginAt, emailVerified | |
| `Role` / `Permission` | name, code; matrix rows (module, action, allowed, dataScope) | Map 1:1 the existing `RolePermission` UI matrix |
| `Session` / `RefreshToken` | userId, jti, device, expiresAt, revokedAt | |
| `ApprovalRequest` | entityRef, type, requestedBy, amount?, state (pending/approved/rejected), decidedBy/At, thresholdRef | IAM-004; powers in-app inbox used on Users page |
| `Notification` | userId, category, severity, title, body, targetRoute, readAt | WFA-001 |
| `NumberingSequence` | module, prefix, nextNumber | Server-minted doc numbers (replaces array-length naming, FIND-H-03) |
| `DocumentSequence` | per-doc-type ledger of issued numbers | Collision-free |
| `CompanySettings` | singleton per company | CFG-001/002 |

Indexing plan: Every ledger `(itemId, warehouseId, locationId, lotId)`; `(referenceDocType, referenceDocId)`; `timestamp DESC`; partial indexes on expiry; reservation index on (ownerRef, status); Item uniqueness; JSON GIN if imported templates used. Soft-delete only on master data (`Item.lifecycleStatus`, `Supplier.status`, warehouses by status flag) — **never on movements, GRNs, POs, WOs, quality acts, lots, or audit events** (PRD BR-001, INV-004).

---

## 4. ER diagram (Mermaid, core inventory-right subset)

```mermaid
erDiagram
    Company ||--o{ Factory : owns
    Factory ||--o{ Warehouse : contains
    Warehouse ||--o{ Location : contains
    Item ||--o{ Lot : tracks
    Item ||--o{ InventoryBalance : cached
    Lot ||--o{ InventoryBalance : found_at
    Warehouse ||--o{ InventoryBalance : holds
    Location ||--o{ InventoryBalance : placed
    Supplier ||--o{ PurchaseOrder : supplies
    PurchaseOrder ||--|{ PurchaseOrderLine : has
    Item ||--o{ PurchaseOrderLine : references
    PurchaseOrder ||--o{ GoodsReceiptNote : received_via
    GoodsReceiptNote ||--|{ GoodsReceiptLine : has
    Lot ||--o{ GoodsReceiptLine : records
    Lot ||--o{ StockMovement : moved
    Item ||--o{ StockMovement : affected
    StockMovement |o--o| StockMovement : reverses
    Item ||--o{ Reservation : reserved
    Lot |o--o{ Reservation : allocates
    UserAccount }o--|| Role : has
    Role }o--o{ Permission : grants
    UserAccount ||--o{ AuditEvent : performed
    UserAccount ||--o{ ApprovalRequest : requested
    ApprovalRequest |o--o{ PurchaseOrder : approves
    NumberingSequence }o--|| Company : configures
```

---

## 5. Module-by-module API plan (Phase 1)

Conventions: `JWT` = bearer token required; guard `MODULE:ACTION` naming aligns to the existing Role Permission matrix in `types/erp.ts`. Numbers follow server-side sequences. Every write endpoint accepts an optional but **recommended** `Idempotency-Key` header (INV-012).

### 5.1 IAM & users

| Endpoint | Method | Body | Notes |
|---|---|---|---|
| `/auth/login` | POST | email, password | Returns access+refresh; locks/retries per policy |
| `/auth/refresh` | POST | refresh cookie | Rotation |
| `/auth/logout`, `/auth/me` | POST/GET | — | Me = user + guards' permission set |
| `/users` | GET | filter | List — admin scope |
| `/users` | POST | full user payload | Uses role; marks created-at and audit |
| `/users/{id}` | PATCH | partial | Includes status toggle (suspension) |
| `/users/{id}/password` | POST | newPassword | Admin reset (no old-password check); user self-change endpoint separate |
| `/roles`, `/roles/{id}/permissions` | GET/PATCH | matrix | Each mutation is audited |
| `/approvals`, `/approvals/{id}/decision` | GET/POST | comment, decision | Powers approvals inbox; separates SoD |

### 5.2 Master data

| Endpoint | Method | Endpoint path notes |
|---|---|---|
| `/items` | GET (filters) | type, status, warehouse, text |
| `/items` | POST | matches existing `createItem`; validates duplicates by code |
| `/items/{id}` | PATCH | matches `updateItem`; immutability of `specVersion` change history |
| `/warehouses`, `/locations` | GET/POST | merge with warehouse module |
| `/suppliers` | GET/POST | Phase-1 minimal |
| `/uom`, `/uom/conversions` | GET | Server-authoritative basis for FBE conversions |

### 5.3 Core inventory

|Operation| Endpoint | Method | Special rules |
|---|---|---|---|
|Availability| `/inventory/availability` | GET | query by item/lot/warehouse; mirrors `calculateAvailableStock` |
|Balances| `/inventory/balances` | GET | filters + pagination; `onHand/quarantined/blocked/inTransit` explicit |
|Ledger| `/inventory/movements` | GET | cursor by `seq`; filters by type/actor/doc-ref/date |
|Stock card| `/inventory/stock-cards/{itemId}` | GET | opening + rows + closing reconciliation (INV-013, RPT-010) |
|Receiving| `/grns` | POST | From PO or direct; runs inspection-flag routing (quarantine or normal); **atomic:** GRN lines + movement(s) + balance upsert + PO line `receivedQty` bump + numbering |
|GRN post| `/grns/{id}/post` | POST | separate approve-by-inspect step matching existing flow (draft→inspected→posted) |
|Transfer| `/transfers` | POST | `inTransit?` flag toggles 2-step: emits out-movement + creates in-transit stale at destination |
|Complete transfer| `/transfers/{id}/complete` | POST | Promotes in-transit to onHand at destination bin |
|Adjustment| `/inventory/adjustments` | POST | reason mandatory; ≥threshold requests approval (threshold config); **rejects** when negative result; no silent clamp (fixes FIND-C-04) |
|Reversal| `/movements/{id}/reversal` | POST | creates linked reversal movement; target must be active; lot/balances restaged |
|Reservations| `/reservations` | POST/GET/DELETE | scoped to item+warehouse+lot; validate against eligible stock (INV-007, BR-004) |
|Issues| `/inventory/issues` | POST | normal (raw material to production ref) — reconciles reservation decrement; validates `isLotEligibleForIssue` server-side |
|Returns| `/inventory/returns` | POST | inverse of issue; requires original issue reference |
|FG receipt| `/inventory/fg-receipts` | POST | links to production ref (Phase 3 fill-in); ledger-first |
|Cycle count| `/counts`, `/counts/{id}/post` | POST | multi-line count sheet vs system snapshot; posts adjustment on approval |
|Reports| `/reports/stock-balance`, `/stock-movements`, `/stock-by-lot`, `/receiving-register`, `/issues-returns`, `/transfer-register`, `/adjustment-register` | GET | server-authoritative totals for export pipeline |

### 5.4 Purchasing (receiving-scoped)

| Endpoint | Method | Rules |
|---|---|---|
| `/purchase-orders` | GET | list + filters |
| `/purchase-orders/{id}` | GET | detail w/ lines, receipts |
| `/purchase-orders` | POST | create W/ lines (single/multi as existing UI) |
| `/purchase-orders/{id}/approve` | POST | approval threshold + SoD grant check |
| `/purchase-orders/{id}/cancel` | POST | only draft/pending states |
| `/grns/{id}` | GET | full GRN record |

### 5.5 Notifications & settings

| Endpoint | Method |
|---|---|
| `/notifications` (list), `/notifications/{id}/read`, `/notifications/read-all` | GET/POST/PATCH |
| `/company/settings`, `/numbering-sequences` | GET/PATCH |
| `/audit-events` | GET (filtered; no write ever) |

---

## 6. Business logic implementation requirements (backend)

| Rule (PRD ID) | Implementation |
|---|---|
| Ledger-first (INV-003, BR-001) | Only `StockMovement` rows mutate balances; balances = materialized cache recomputed inside the same transaction |
| Negative-stock policy (INV-006/BR-002) | Transaction fails with typed error when target balance on a lot+location+status becomes < 0 for reserved use; no silent clamping |
| Atomicity (BR-003/NFR-004) | Every posting = single Prisma transaction covering: movement insert, balance recompute, doc status update, numbering increment; no multi-endpoint chains |
| Idempotency (INV-012/BR-013) | Every mutating endpoint checks `Idempotency-Key` unique index on a `request_log` table; returns the same response body on retry |
| Duplicate submits (BR-013) | Also guarded by doc-state (e.g., a `received` GRN cannot post twice; an approved PO cannot be approved twice) |
| Concurrency (INV-011/AT-002) | `SELECT ... FOR UPDATE` row locks on affected balance rows (or serializable isolation for cross-row invariants); Optimistic-retry wrapper for read-then-write paths |
| Reservation integrity (BR-004) | Reservation creation validates eligible (usable) stock ≥ reservation; release/reject on doc close; no cross-owner over-allocation |
| Quality status (BR-005) | Issue/dispatch eligibility checks server-side; quarantined/blocked/expired lot unreachable except through explicit disposition action |
| Service of approvals (IAM-004/005, AT-013) | `approval` service decides by user role + amount threshold + SoD config (cannot self-approve when configured) |
| Time (BR-014) | Server-side UTC timestamps; UI renders local; no client-side "today" for expiry comparisons (fixes the timestamp finding in report §5.1) |
| Formula version lock (BR-006) | Reference now; fully enforced in Phase 2 when formulas become persisted |
| Period control (BR-011) | Read-only period window; postings outside period rejected (config arrives Phase 2) |
| Numbering | `NumberingSequence` row with a single next-number update inside posting transaction; no array-length minting |

---

## 7. Frontend-to-backend integration plan (exact-change map)

| Component / file | Change | Visual change? |
|---|---|---|
| `main.tsx` | Add `QueryClientProvider` + AuthProvider wrapping existing app | No |
| `app/router.tsx` | Add `/login` route + `<RequireAuth>` wrapper; keep all other paths | Header only |
| `context/ErpContext.tsx` | Split: query hooks (TanStack) + pure business-rule helpers, keep context handler names via adapter | No |
| `TopBar.tsx`/"current user" persona | Replace `setCurrentUser` switcher with logged-in session + real `/auth/me` | Minimal (dropdown becomes logout/profile) |
| `UsersApprovalsPage.tsx` | User CRUD → `/users`; remove stored-temp-password default `Aster@2026` (FIND-M-06) | Same form |
| `GoodsReceivingPage.tsx` | `recordGoodsReceipt` → `POST /grns` with Idempotency-Key | Same modal |
| `TransfersPage.tsx` / `InventoryLedgerPage.tsx` | `createStockTransfer`, `createStockAdjustment` → server endpoints with reason + threshold checks; loading + error states added | Same modals; new toasts on 409/422 |
| `ProductionIssuesReturnsPage.tsx`, `ReconciliationPage.tsx` | Issue/return/reversal/cycle count endpoints | Same tables |
| `FinishedGoodsReceiptsPage.tsx`, `ProcurementPage.tsx`, `SalesOrdersPage.tsx`, `ProductionPage.tsx`, `FormulasPage.tsx`, `PlanningPage.tsx`, `QualityPage.tsx`, `MaintenancePage.tsx`, `WasteYieldPage.tsx`, `MasterDataPage.tsx`, `SettingsPage.tsx` | Phase-mapped integrations — remain mock until their phase | No |
| `DashboardPage.tsx`, `ReportsPage.tsx` | Phase-2: pull from `/dashboards/*` + `/reports/*`; keep jspdf/xlsx export, but data now server-computed | No |
| `AuditTrailPage.tsx` | `/audit-events` (server WORM) — keep UI | No |
| `DemoBanner.tsx` | Replaced by environment badge (DEV/UAT/PROD); demo seed only in dev | Cosmetic |
| `exportService.ts` | Unchanged (client-side formatting) but data source becomes API responses | No |

**State to retain:** form-level `useState` everywhere (no change), the modal/loading UX, `itemsMap`-style lookups (fed from query cache), pure engines for optimistic prediction.
**State to retire:** in-memory seeded collections (replaced by server), persona switching, hardcoded analytics arrays (DashboardPage:210, QualityPage:60, CostingPage:33) replaced by query results when their modules integrate.

---

## 8. Testing strategy

### 8.1 Pyramid

| Layer | Tooling | Coverage target |
|---|---|---|
| Unit | Vitest + tsx | All pure engines ported: `formulaEngine` (port the existing 8 tests — they already encode PRD AT-003/004/006), `inventoryService` availability/eligibility, validation rules |
| API/integration | Vitest + Supertest (in-memory Postgres container via Testcontainers) | Every endpoint §5: happy path + authz matrix + validation |
| DB/concurrency | SQL-level tests | Parallel double-issue → only one succeeds (AT-002); idempotency replay (AT-014); zero-negative invariant |
| E2E | Playwright (5 core journeys) | Login → receive → inspect → issue → count → report; login → transfer in 2 steps; login → reserve/reverse |
| Regression | CI-run all above on every PR | NFR-007/008 |
| UAT | Manual, scripted from [`../operations/WORKFLOW_MANUAL.md`](../operations/WORKFLOW_MANUAL.md) + proposal §8.1 ACs | Factory representatives |

### 8.2 Business-critical scenarios (gate to any production go-live)

1. Receive → post → stock card balance matches ledger (AT-001).
2. Concurrent issue of last unit by 2 users → exactly one succeeds; other gets typed error (AT-002, INV-011).
3. Issue of quarantined/expired/blocked lot → rejected server-side (AT-008, BR-005) — tested inside inventory issues tests.
4. Adjustment that would push balance negative under default policy → rejected with actionable message (AT-006 policy).
5. Duplicate GRN submit with same Idempotency-Key → single movement (INV-012).
6. Reversal of a movement → linked compensating movement, history preserved (BR-001).
7. SO/self-approval on a sensitive transaction → blocked per SoD (AT-013).
8. In-transit transfer complete → dest balance exactly promoted; no duplication (proposal §4.2).
9. Failed posting → zero partial state (transactional guarantee tests).
10. Audit event exists for each accepted posting; audit reject of delete attempt (IAM-007).
11. Negative/over-budget approval rejection.
12. Report totals reconcile with ledger at a fixed as-of timestamp (RPT-010).

> Existing client `inventoryAcceptance.test.ts` is a mock simulation and must be superseded by the above (FIND-M: superficial). The formula-engine tests (kernel) **are reused** in the backend test suite.

---

## 9. Deployment, backup and operations

- **Hosting:** not prescribed by project docs; the plan assumes a containerized Node+PostgreSQL deployment pending Q-2 (hosted vs customer deployment). Env separation `dev/test/prod` via `.env` per environment — never AI Studio's `.env` template (which carries an unused `GEMINI_API_KEY` placeholder).
- **Migrations:** Prisma migrate with versioned SQL; rollback = down migration or snapshot restore (NFR-007).
- **Backups:** managed daily full + PITR via WAL; documented restore runbook and monthly restore test; retention per client agreement (NFR-005/011, RPO/RTO set before go-live).
- **Health & logs:** `/healthz` (DB + migrations state), structured JSON logs w/ correlation IDs, no secrets (NFR-006).
- **Release checks:** run migrations → smoke suite (login, availability, post movement) → enable traffic; rollback strategy documented.
- **Security settings:** secrets manager, host TLS, rate limiting on `/auth/*`, CORS allow-list of the deployed SPA origin.

---

## 10. Implementation phases (dependency order) & definition of done

### Phase B0 — Repository & platform bootstrap (1–2 wks)
NestJS project, Prisma, Postgres, CI (lint+test), auth skeleton, health checks, error envelope, logging.
**DoD:** CI green; `/healthz` OK; JWT auth working end-to-end (`/auth/login` from the SPA works with no UI change beyond login page).

### Phase B1 — IAM & audit (1–2 wks)
Entities: users, roles, permission matrix, sessions, audit events (append-only), approval service & notifications minimal.
**DoD:** Roles/permissions enforced server-side (validated by a negative-permission test matrix); audit events immutable by DB privilege tests; Users/Approvals page fully functional against API; no persona switching left.

### Phase B2 — Master data (1–2 wks)
Items, UoM/conversions, warehouses/locations, suppliers.
**DoD:** All `/master-data`, `/warehouses`, `/procurement`-directory screens read/write through API; duplicate-code guard tested; seeded data equals current demo fixture for parity checks.

### Phase B3 — Inventory core (2–3 wks)
Ledger, balances, receiving, transfers, adjustments, issues/returns, FG receipt, lots/expiry, reversals, reservations, counts, stock cards, notifications on events, numbering service.
**DoD:** §8.2 scenarios 1–10 pass in automated suite; proposal §8.1 functional acceptance criteria all demonstrated on real data; balances reconcile to ledger by a reconciliation query; SPA pages integrated; **customer UAT sign-off per proposal Day-9 script**.

### Phase B4 — Reports & hardening (1–2 wks)
Server-computed reports feeding the existing export UI; performance pass (indexes/cursor pagination); backup/restore exercise; deployment automation.
**DoD:** reports reconcile; p95 < 2s reads at realistic volumes; restore drill executed; release checklist signed.

### Later phases (approved per PRD but outside this Phase-1 contract)
Formulas/BOM + approval service (Phase 2), MRP, production execution, quality module, sales/dispatch depth (Phase 3–4), maintenance, costing layers, kiosk hardware, offline, HCM integration (post-assessment per §1.4).

---

## 11. Compliance re-check with audit rules

- No frontend redesign/feature addition is required by this plan; UI stays the approved design baseline.
- Blueprint is derived from verified code findings (FIND-x), PRD requirement IDs, and proposal sections — no invented requirements.
- All invented *API* items are strictly the ones the existing UI already needs; anything beyond is marked Future.
- Items requiring client clarification (Q-1…Q-7) and technical assessment (HCM, hardware, providers) are explicitly fenced out of implementation until resolved.
