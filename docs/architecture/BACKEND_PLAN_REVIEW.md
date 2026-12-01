# BACKEND PLAN REVIEW — Pre-Implementation Architecture Validation

**Document ID:** FEMS-REVIEW-BACKEND-001
**Review date:** 31 October 2026
**Reviewer roles:** Principal Software Architect · Senior ERP/MES Database Architect · Senior Full-Stack Engineer · Technical Project Organizer
**Review type:** Read-only validation of `docs/architecture/BACKEND_IMPLEMENTATION_PLAN.md` against `docs/reference/Factory_ERP_Manufacturing_PRD_v1.0.md`, `docs/reference/smart_lab_solutions_implementation_proposal.md`, `docs/audits/PROJECT_AUDIT_REPORT.md`, and the actual source in `src/`.

> **Scope note:** This document validates and corrects the *backend plan*. It does not build the backend, and it does not redesign the approved frontend. No schema, migration, module, or endpoint is produced here — only decisions, corrections and gates that must exist before B0/B1/B2 begin.

---

## 0. Verdict summary

| Question | Verdict |
|---|---|
| Is the backend plan implementation-ready as written? | **No — conditional go after corrections.** The stack choice, module decomposition, endpoint surface and phase skeleton are sound and well grounded in the real codebase. The **data model, the inventory-status representation, the transactional contract, the permission model and the "mock data" exposure problem contain defects that would produce incorrect stock balances or false compliance if built as written.** |
| May B0 (bootstrap) start? | **Yes**, once decisions **D-1, D-2, D-3** are recorded (they only affect configuration shape, and B0 must not pre-commit the tenancy/auth shape). |
| May B1 (IAM) start? | **No** — blocked by **REV-06/REV-07/REV-15/REV-24** (permission model, approval thresholds, audit enforcement, session policy) and decisions **D-4, D-6**. |
| May B2 (master data) start? | **No** — blocked by **REV-10, REV-11, REV-12** (conversion/lot/sequence duplication) and decisions **D-3, D-5, D-7**. |
| May B3 (inventory core) start? | **No** — blocked by **REV-01 … REV-05, REV-13, REV-14, REV-16, REV-19** (this is where stock correctness lives) and decision **D-6**. |
| Is the ERP/MES vision preserved? | **Yes** — no review recommendation removes a PRD module. Corrections only add enforcement or re-shape Phase-1 boundaries explicitly as *provisional, pending client sign-off*. |

**Counts:** 9 critical/blocking corrections (REV-01…REV-09), 16 high (REV-10…REV-25), 7 medium (REV-26…REV-32). Two contradictions between the reference documents are *registered, not silently resolved* (§1.4).

---

## 1. Overall architecture assessment

### 1.1 What the plan gets right (and why it should be kept)

1. **Stack is grounded, not generic.** NestJS 11 + Prisma + PostgreSQL 16 matches (a) the README's declared target, (b) the TypeScript-first codebase, (c) the declared-but-unused `express`/`dotenv` dependencies, and (d) the type model in `src/types/erp.ts`, which is close to a relational schema already. No alternative stack is recommended.
2. **Ledger-first as the single authority.** The plan's rule "only `StockMovement` rows mutate balances; balances are a materialized cache" is exactly PRD §7 ("a stock balance may be cached for speed, but the authoritative balance must be reconstructible from posted movements") and correctly contradicts the current SPA, where balances are mutated directly (`ErpContext.tsx` handlers).
3. **Endpoint surface derived from the real functional contract.** The plan's §5 endpoints map onto the ~40 handler functions of `ErpContext` (verified). This is the right method: the handlers *are* the specification, and using them avoids inventing APIs.
4. **Atomicity/idempotency/concurrency are stated as first-class requirements** (plan §6) with named PRD IDs (BR-003, INV-011, INV-012, BR-013) — the correct reading of the audit's FIND-C-03.
5. **"No UI rewrite" is the right constraint**, and the identification of `ErpContext` as the single seam to replace is correct.
6. **Reuse of pure engines** (`formulaEngine`, `mrpEngine`, `traceabilityEngine`, `inventoryService`) is correct — they are the most rigorous artefacts in the repo and are already unit-tested (`src/services/formulaEngine.test.ts`).
7. **Phase ordering (platform → IAM → master data → inventory → reports/hardening)** is dependency-correct and matches PRD §11 Phase 1/2 core.

**Assessment:** the plan's *architecture* is approved with corrections. Its *data model and transaction specifications* are not yet at the standard required to protect stock integrity, which is the entire purpose of Phase 1.

### 1.2 The three structural risks the plan understates

1. **Balance-model ambiguity (REV-01/02).** The plan lists `InventoryBalance` columns `onHand, reserved, quarantined, blocked, inTransit, unit, stockStatus` — a hybrid of "one quantity per status" and "one status per row", with `reserved` simultaneously a column *and* a status value in `StockStatus` (`src/types/erp.ts:4`). Two statuses required by the reference documents — **damaged** and **expired** — have **no column and no row** in the plan. This is not academic: the availability helper the plan intends to mirror accepts `expired` (`src/services/inventoryService.ts:12,18`) but no balance in the codebase ever supplies it, so "Available = Physical − Reserved − Quarantined − Blocked − Expired" silently degrades to a four-term formula. Built as written, the backend would reproduce the defect it is meant to fix.
2. **A mock frontend that looks live (REV-17).** The plan replaces `DemoBanner` with an environment badge but leaves every future-phase screen rendering seeded mock data behind working-looking buttons — including screens that currently *assert completion* (`/proposal-roadmap` claims "11/11 Acceptance Criteria Passed"; `/hcm-integration` claims "✅ Synchronized"; `/audit` claims "WORM Protected"; `/costing` exports fabricated journal rows; `/kiosk` shows a success banner even when the posting is rejected). The plan's §1.2 intent ("remain on mock data until their phase") is right, but its §7 mechanism (an env badge) is insufficient. Without per-route provenance labelling and disabling of mutating controls on unintegrated modules, the first thing a client UAT session will demonstrate is a false capability claim — the exact failure the audit's R-1 risk warned about.
3. **Transactions specified as principles, not as behaviours (REV-04/05/14/19).** "Use Prisma transactions with row-locking" is not a specification. The plan does not state lock ordering, isolation level, retry policy, which entity carries the idempotency key, how a partially-received GRN or an in-transit transfer reconciles, or what "recompute the balance" means. These are the places where duplicate postings and drifted balances are born.

### 1.3 Minimum viable backend scope for Phase 1 (recommended, provisional)

Presented as a **recommendation subject to D-1**, because the two reference documents define Phase 1 differently and the plan resolves that conflict unilaterally (REV-08).

| Tier | Contents | Rationale |
|---|---|---|
| **T1 — Non-negotiable foundations** (secure inventory cannot exist without these) | Users, roles, permission+scope enforcement, login/logout/session, Argon2id hashing, append-only audit, server-side validation, error envelope, request tracing, document sequences, company/factory/warehouse/location tenancy scoping | PRD NFR-001/002/003, IAM-001/002/006/007; proposal §4.3 ("access and audit controls"); audit FIND-C-02/FIND-H-05 |
| **T2 — Committed Phase-1 inventory** (proposal §3.1–3.10 + PRD INV/WH/MD core) | Item master + UoM/conversions; warehouses/locations; stock statuses + availability; goods receiving (+ QC hold routing); transfers (direct + in-transit); adjustments; stock counts; production issues/returns; FG receipts; lots/expiry/FEFO; reversals; stock cards; inventory reports; in-app notifications on inventory events | Proposal §3, §4.2, §8.1; PRD INV-001…013, WH-001…008, MD-001…007/009, TRC-001/002/005/006 |
| **T3 — Thin references needed by receiving** | Supplier directory; purchase order as a *receiving reference document* (create, approve, cancel, GRN linkage, received-qty tracking) | Proposal §3.3 ("where purchase orders are available"); PUR-001/004/006 minimal; explicitly **not** RFQ/quotes/landed cost/3-way match |
| **T4 — Deliberately deferred** | RFQ/quotations, landed cost, tolerance/over-receipt resolution, formula/BOM persistence, MRP runs, production execution server-side, quality module depth (sampling, CAPA lifecycle), sales/dispatch execution, costing layers/GL, maintenance, kiosk hardware, offline, HCM, forecasting, multi-site, predictive maintenance | Proposal §10; PRD Phases 2–5. Screens stay as demonstration surfaces (REV-17) |
| **T5 — Must remain unresolved (client decisions)** | D-1…D-10 in §8 | PRD §13 "items to confirm during delivery" |

**Explicit non-reduction statement:** T4 is *sequencing*, not scope removal. Every PRD module retains its requirement IDs and remains in the roadmap (PRD §2 baseline rule). No recommendation in this review may be read as cancelling a PRD requirement.

### 1.4 Document conflicts — registered, not resolved

| Conflict | Positions | Why it cannot be resolved here | Handling |
|---|---|---|---|
| **C-1 — Phase-1 definition** | PRD §11 Phase 1 = foundation (organisation, IAM, master data, units, warehouse, ledger, audit, import/export); Proposal §3 + §10 = inventory-only, 10 days | Both are approved-authority documents; only the product owner can rank them | Plan §1.1 asserts the proposal is "binding" → downgraded to **provisional recommendation** (REV-08). Tracked as **D-1**. |
| **C-2 — Delivery duration** | Proposal §7 = 10-day implementation; plan §10 = 7–11 weeks of backend build | Different work definitions (configure/verify an existing system vs build a server from scratch) | Registered as an expectation risk in §7.4; requires client acknowledgement before B0. |
| **C-3 — Company/plant identity** | Audit seed data and README = "Aster Manufacturing Group", Leeds/Manchester (UK-style), ETB currency (`src/utils/currency.ts`); proposal = an Ethiopian soap factory | Cannot be inferred; branding/currency/plant master are configuration, not code | Tracked as **D-3** (with D-4 currency). No default applied. |
| **C-4 — Missing mandated documents** | `FEATURES.md` / `FEATURES_One_Week_Finalization_Plan.md` were mandated by the audit brief but do not exist | Nothing may be substituted | Already reported in `docs/audits/PROJECT_AUDIT_REPORT.md` §1.4 (Q-8). No open action in this review beyond confirmation. |

---

## 2. Issues found in the current backend plan

Severity: **C** = produces incorrect data, security exposure, or blocks all further work · **H** = blocks a phase or will force rework · **M** = quality/maintainability. "Plan ref" = section of `BACKEND_IMPLEMENTATION_PLAN.md`.

### 2.1 Critical / blocking

| ID | Sev | Plan ref | Issue | Required correction |
|---|---|---|---|---|
| **REV-01** | C | §3, §4 | `InventoryBalance` is a hybrid: per-status quantity columns **plus** a `stockStatus` column, and it has **no representation for `damaged` or `expired`**. Evidence: `src/types/erp.ts:4` declares 7 statuses (`usable, quarantined, reserved, damaged, blocked, in_transit, expired`); `src/types/erp.ts:52-68` provides columns only for `onHand, reserved, quarantined, blocked, inTransit`; `src/services/inventoryService.ts:12,18` accepts `expired` in the availability formula but no balance ever supplies it. | Adopt the **status-scoped row model** (§3): one balance row per `(company, item, warehouse, location, lot?, status)`. Every one of the seven statuses, plus `rejected`/`customer_returned` (PRD INV-008), becomes a first-class dimension with no schema change. |
| **REV-02** | C | §3 | Redundant quantities in one row (`reserved` column + `Reservation` table; `quarantined`/`blocked` columns + status values) create two sources of truth that can disagree. | Remove `reserved` from the balance entirely (derive from active `Reservation` rows). Remove per-status columns. Keep exactly one quantity field per balance row: `quantity`. |
| **REV-03** | C | §3, §5 | **Entities are missing for endpoints the plan already publishes**: `/transfers` has no `StockTransfer`/`StockTransferLine`; `/inventory/adjustments` has no `StockAdjustment` (+reason, approver, threshold decision); `/counts` has no `StockCount`/`StockCountLine`; §6 references a `request_log` idempotency table that §3 never defines; `ApprovalThreshold` is absent while §6 depends on thresholds; `LotRestriction`/lot-hold is absent although TRC-006 requires blocking recalled/expired lots; `FiscalPeriod` is absent (CFG-001, BR-011); `ItemSpecVersion` is absent although MD-011 requires transactions to retain the governing specification revision; `Currency` is absent (CST-010). | Add the missing entities before B3 (§3.3). Each endpoint in §5 must resolve to a persisted aggregate. |
| **REV-04** | C | §3 | Polymorphic string references (`StockMovement.referenceDocType/referenceDocId` = `'PO'|'WO'|'GRN'|'SO'|'ADJ'|'TRF'|'REV'|'MNT'|'WST'|'CC'`, and `Reservation.ownerRefType/RefId`) **cannot enforce referential integrity** — directly contradicting PRD NFR-003 ("maintain referential integrity between stock movements, source documents, production orders, lots and cost entries"). | Keep a discriminator enum for querying, but add **typed nullable FK columns** (`purchaseOrderId`, `goodsReceiptId`, `transferLineId`, `adjustmentId`, `productionOrderId`, `stockCountId`, `reservationId`, …) with a `CHECK` constraint asserting a consistent discriminator↔FK pairing. Same for `Reservation` demand references (`productionOrderId`, `salesOrderId`, `maintenanceOrderId`). |
| **REV-05** | C | §3, §6 | "Balance is a cache; recompute on movement" is never made precise: no statement of incremental delta vs full recompute, no reconciliation rule, no as-of guarantee. This is the exact class of drift the audit recorded as FIND-C-04. | Specify: balances are updated by **incremental delta inside the posting transaction under a row lock**, and a **reconciliation query** (balance quantity vs `SUM(movements)`) is part of the B3 DoD and of a recurring integrity check; reports state an as-of timestamp (RPT-010). |
| **REV-06** | C | §4, §5.1 | The permission model is a coarse boolean matrix (`canRead/canCreate/canApprove/canPost/canAdmin` — `src/types/erp.ts:505-512`). This cannot express PRD IAM-002 (scope by module, action, company, factory, warehouse, department) or IAM-003 (separate create/submit/approve/post/reverse/view privileges). | Normalise: `Permission(module, action)`, `RolePermission(roleId, permissionId, allowed)`, `PermissionScope(roleId, permissionId, scopeType, scopeId)`, plus `ApprovalThreshold` and SoD policy. Enumerate the action vocabulary explicitly (at minimum: `view, create, submit, approve, post, reverse, adjust, export, admin`). |
| **REV-07** | C | §1.3, §6, §10 | Approval thresholds are listed as an open question (Q-6) **while the B3 DoD depends on them**; the plan's "≥threshold requests approval" has no defined behaviour when thresholds are unconfigured. | Introduce `ApprovalThreshold(module, action, minAmount, maxAmount, approverRoleId, active)`. Define the fail-safe default: **unconfigured ⇒ approval required (deny-by-default)** for adjustment/write-off/PO/reversal, never "no approval needed". Register as **D-6**. |
| **REV-08** | C | §1.1 | The plan declares the Smart Lab Solutions proposal "the binding Phase-1 contract". That is a product decision presented as a technical fact, and it materially narrows PRD Phase 1. | Re-label the Phase-1 intersection as **provisional**; require explicit product-owner sign-off (**D-1**) before B3. Do not delete the PRD Phase-1 foundation items — they are T1 in §1.3. |
| **REV-09** | C | §10 | Schedule contradiction: proposal §7 commits to a **10-day** implementation; the plan sequences **7–11 weeks** of build. Unexplained, this reads as a broken commitment. | Add an explicit reconciliation note: the proposal timeline describes configuration/validation against an existing system, whereas the backend build is a separate, additional effort; require client acknowledgement (**C-2**) before B0. |

### 2.2 High

| ID | Sev | Plan ref | Issue | Required correction |
|---|---|---|---|---|
| **REV-10** | H | §3 | `Item` keeps `conversions` as a JSON blob **and** a separate `UnitConversion` entity — duplicate definitions of the same conversion rules (FBE-005 requires approved conversion definitions with effective dates). | Single normalised `UnitConversion(fromUomId, toUomId, factor, isDensityDependent, densityValue, densityCondition, effectiveFrom, effectiveTo, status)`; drop the JSON or keep it only as an inbound import payload. |
| **REV-11** | H | §3 | `Lot.currentStatus` conflicts with per-location/per-status balances: a lot can be usable in one bin and quarantined in another; a recall blocks the *lot*, not a location. | `Lot` holds immutable identity/date/certificate attributes only. Status lives on balance rows. Lot-wide blocks (recall, expiry policy, supplier hold) live in `LotRestriction(lotId, reasonCode, scope, effectiveFrom, effectiveTo?, releasedBy?, releasedAt?)` enforced by the eligibility check (TRC-006, QMS-008). |
| **REV-12** | H | §3 | `NumberingSequence` **and** `DocumentSequence` are both listed, with overlapping purpose. | One entity: `DocumentSequence(companyId, documentType, prefix, nextValue, digitLength, periodKey?)` with `UNIQUE(companyId, documentType, periodKey)`; allocation via `UPDATE … RETURNING` inside the posting transaction (gap-aware but monotonic). Keep an optional immutable `DocumentNumberLog` if audit of issued numbers is required. |
| **REV-13** | H | §5.3 | In-transit wording: "emits out-movement + creates in-transit stale at destination" is ambiguous and, read literally, credits the destination at dispatch (source −qty and destination +qty simultaneously = duplicated stock, contrary to proposal §4.2 "inventory is not incorrectly duplicated or lost between locations"). | Explicit rule: dispatch posts `warehouse_transfer_out` against the **source** location and creates a **`status = IN_TRANSIT`** balance row owned by the transfer line (**no `USABLE` row at destination**). Receipt converts IN_TRANSIT → USABLE at the destination bin and posts `warehouse_transfer_in`. Partial receipt and discrepancy handling state the allowed shortfall (WH-003). |
| **REV-14** | H | §3, §5.3 | `Reservation` is not modelled against a concrete balance dimension, so "reserved" cannot be attributed to a lot/location; release/close semantics on document closure are unspecified; there is no guard against two owners over-reserving the same stock. | `Reservation(id, itemId, lotId?, warehouseId, locationId?, status: ACTIVE|RELEASED|CONSUMED|CANCELLED, quantity, demandType, demandFk…, createdBy, releasedAt, releasedBy, releaseReason)`. Enforce with a **partial unique/aggregate check** per `(item, lot, warehouse, location)` that `Σ active reservations ≤ usable quantity` inside the posting transaction. Auto-close reservations on demand-document close (PRD BR-004, INV-007). |
| **REV-15** | H | §2.1, §6 | "Append-only audit_events… DB role restricted to INSERT+SELECT… optional hash chaining" is left as an option, and users are assumed to persist (an FK from audit → user lets a user deletion cascade or block). | Mandate: dedicated DB role with `INSERT, SELECT` only; `BEFORE UPDATE OR DELETE` trigger raising an exception (defence in depth against superuser/app bug); no cascade from users (`ON DELETE SET NULL` on `userId` + denormalised actor name); hash chain (`prevHash`, `hash`) if tamper-evidence is claimed in the UI; retention policy per PRD NFR-012. (IAM-007) |
| **REV-16** | H | §5, §6 | Idempotency is described but not specified: key scope, retention window, fingerprint mismatch behaviour, and the requirement to return the **original** response are all unstated. | Define: scope = `(principalId, method, route, Idempotency-Key)`; store `request_hash`, `response_status`, `response_body`, `resource_id`, `created_at`; TTL ≥ 24 h (configurable); same key + different body ⇒ `409 IDEMPOTENCY_KEY_REUSE`; replay returns the stored response verbatim. Required on every mutating inventory endpoint (INV-012, BR-013). |
| **REV-17** | H | §1.2, §7 | Future-phase screens keep rendering seeded mock data with working-looking buttons, and three screens currently **assert** capabilities that do not exist (`/proposal-roadmap` "11/11 Acceptance Criteria Passed"; `/hcm-integration` "✅ Synchronized / 8/8 Tests Passing"; `/audit` "WORM Protected"), while `/kiosk` shows a success banner even when the posting is rejected. The plan's only mitigation is an environment badge. | Per-route **data-provenance policy** (§6.4): each route is classified `LIVE` (API-backed), `READ_ONLY_API`, `DEMONSTRATION` (explicit banner, mutating controls disabled or clearly labelled "not saved"), or `DISABLED`. Remove/neutralise self-attesting completion claims. Do not leave a screen that can be mistaken for a working backend. |
| **REV-18** | H | §7 | The plan changes the data source but does not define the **error contract mapping** to the SPA's existing result convention (`{success, message}` returns, `try/catch` banners, `alert()` in some paths). Without it, the 409/422 responses will surface as raw failures or silent no-ops. | Publish an adapter contract: domain error code → HTTP status → user-facing message + field errors; the context handler keeps returning `{success, message}` so pages don't change; add a single toast/notification surface for API errors. |
| **REV-19** | H | §6 | Concurrency is one sentence ("`SELECT … FOR UPDATE` row locks (or serializable isolation)"). No lock ordering, no deadlock avoidance, no retry policy, no statement of what must be serialised (e.g. transfer between two balances must lock in a deterministic order). | Specify: lock order by `(itemId, warehouseId, locationId, lotId, status)`; interactive transaction with bounded timeout; `SERIALIZABLE` only for cross-row invariants (Σ reservations ≤ usable; multi-lot picks) with a bounded retry-on-40001 helper; never read-then-write without a lock. |
| **REV-20** | H | §10 (B4) | Performance DoD says "p95 < 2 s at realistic volumes" without defining the volume. PRD §10 proposes ≥ 1,000,000 movement rows, 100 concurrent sessions, p95 ≤ 2 s reads / ≤ 3 s writes. | Adopt the PRD figures as the test profile (or record a client-approved deviation), and state the mechanism: cursor pagination on the ledger, aggregate/materialised rollups for dashboards and stock cards, no unbounded `SELECT *` over movements. |
| **REV-21** | H | §8 | Acceptance traceability is incomplete: the tests list 12 business scenarios but the PRD's AT-001…AT-019 and the proposal's §8.1 items 1–11 are not mapped one-to-one, so "DoD met" is not provable. | Produce a **traceability matrix** (requirement ID → endpoint → test ID) before B3 DoD; include AT-005 (density/concentration), AT-010 (formula version lock — phase 2 note), AT-015 (import validation), AT-016 (restore). |
| **REV-22** | H | §10, §9 | Opening balances and master-data cutover are unaddressed, although PRD AT-015 and Appendix B require import validation, and the proposal §10 explicitly excludes migration "beyond the expressly agreed scope" — i.e. it needs a decision, not a default. | Add an **opening-balance migration** design (validated import → opening `StockMovement` of type `opening_balance` per lot/status, no direct balance writes) behind decision **D-7**. |
| **REV-23** | H | §9 | Security hardening is one line ("secrets manager, TLS, rate limiting, CORS allow-list"). Missing: CSRF strategy for cookie-based refresh tokens, password policy, account lockout, privileged MFA (IAM-008 is Phase-1 scoped in the PRD), and file-upload policy (none in Phase 1 — should be stated). | Add an explicit security baseline section: refresh token as `httpOnly`+`SameSite=Strict` cookie with CSRF double-submit for cookie-authenticated routes; lockout/backoff; MFA field/model reserved and enforced for `isPrivileged` roles; explicit "no file upload in Phase 1, attachments deferred" statement. |
| **REV-24** | H | §3, §5.1 | Session/refresh handling is thin: no rotation-on-use detail, no reuse detection, no revocation on suspension/password change/role change/warehouse-scope change. | Model `Session(id, userId, refreshTokenHash, jti, device, ip, userAgent, expiresAt, revokedAt, replacedByJti)`. Revoke all sessions on suspension, password change and permission-scope reduction; detect refresh reuse and revoke the family. |
| **REV-25** | H | §6 (BR-014 row) | "Server-side UTC timestamps… no client-side today" is stated but the authoritative **business date** source is not defined (timezone, fiscal calendar, shift calendar). Expiry/FEFO and period rules depend on it. | Define a `BusinessClock` service: timestamps stored UTC, business date derived from `Company.timeZone` (and factory calendar when configured); all expiry/PEFO/period decisions use the business date; calendar data seeded in B2/B3. |

### 2.3 Medium

| ID | Sev | Plan ref | Issue | Required correction |
|---|---|---|---|---|
| **REV-26** | M | §6 | Prisma specifics are assumed but not addressed: interactive transaction timeouts, the fact that `SELECT … FOR UPDATE` needs raw SQL (`$queryRaw`), and that Prisma does not expose gap-free sequence allocation natively. | Document the accepted pattern: `prisma.$transaction(async tx => …)` with `tx.$queryRaw` for `FOR UPDATE`, `isolationLevel` set explicitly, timeout configured above the p99 posting time, and all locks taken in the documented order (REV-19). |
| **REV-27** | M | §5.3, §10 | Dashboard/report reads are specified as endpoints but not as an aggregation strategy; computing them by scanning the ledger per request will not meet REV-20. | Define: balance-based rollups for stock views; documented aggregate queries or materialised views refreshed on posting/at interval for dashboards; drill-through always resolves to the ledger rows so totals reconcile (DASH-007, RPT-007). |
| **REV-28** | M | §7 | "Keep client-side jspdf/xlsx export, data becomes API responses" is fine for small sets but will exhaust browser memory for large registers (a stock-movement export can be hundreds of thousands of rows). | Define a threshold (e.g. > 5,000 rows ⇒ server-side CSV streaming endpoint); keep client PDF/XLSX for documents and small tables. Report the chosen threshold to the UI team. |
| **REV-29** | M | §2.1, §7 | DTO/type boundary is undefined: Prisma types, DB enums (snake_case) and SPA types (camelCase unions, `src/types/erp.ts`) will otherwise leak into each other and drift. | Freeze `src/types/erp.ts` as the **frontend contract**; introduce explicit DTOs + mappers in the API layer; never return Prisma models directly; keep enum string values stable (the SPA already unions on them). |
| **REV-30** | M | §10 | DoD items are technical only; the proposal's Day-10 handover obligations (operating documentation, known limitations, training, acceptance record) are not in any DoD. | Add handover DoD to B4: runbook, backup/restore evidence, known-limitations register, UAT acceptance record, admin/operator quick-reference. |
| **REV-31** | M | §5.5 | Notification delivery tracking (WFA-006) is absent; `Notification` has no delivery attempts, and no preference/quieting model (WFA-004). Acceptable for Phase 1 only if explicitly deferred. | State the deferral explicitly, keep `Notification` user-scoped with `readAt`, and reserve `deliveryAttempt` for the messaging phase. If email notifications are in Phase 1, add the attempt log now. |
| **REV-32** | M | §5 | No published "what Phase 1 does **not** provide" contract for the frontend/integration teams, so future endpoints will be assumed available. | Publish the endpoint contract (T1–T3 only) plus an explicit `NOT_IN_PHASE_1` list; REV-17 depends on it. |

---

## 3. Recommended database-model corrections

### 3.1 Tenancy and scoping (applies to every table)

- `Company` is the tenant root. **Every** business table carries `companyId` (denormalised where needed for scoping) so that row-level security and query filters are uniform; `Factory` is an organisational sub-scope, not a separate tenant.
- `Warehouse.factoryId` and `Location.warehouseId` are correct as proposed; add `Warehouse.status` and `Location.status` (active/blocked) instead of deleting rows (audit FIND: no delete UI today; PRD MD-009 lifecycle principle).
- FKs: `Location.warehouseId → Warehouse`, `Warehouse.factoryId → Factory`, `Factory.companyId → Company`, all `ON DELETE RESTRICT`.
- Multi-tenant questions (D-2) affect *isolation strategy* (separate schema/DB vs `companyId` + RLS), not the presence of `companyId`. Build the column now; choose the isolation mechanism at D-2.

### 3.2 Entity-by-entity corrections

| Entity | Plan as written | Correction | Why (source) |
|---|---|---|---|
| `InventoryBalance` | `onHand, reserved, quarantined, blocked, inTransit, unit, stockStatus` | **Replace** with `(id, companyId, itemId, warehouseId, locationId, lotId?, status, quantity, unitId, updatedAt)` + `UNIQUE(companyId, itemId, warehouseId, locationId, lotId, status)`. No `reserved`. Add `version` (optimistic concurrency aid). | REV-01/02; PRD INV-001/002/008; proposal §3.4 |
| `StockMovement` | polymorphic `referenceDocType/Id` | Keep `movementType` (extend enum: `opening_balance`, `stock_count_variance`, `qc_release`, `qc_quarantine` — see §3.4) + **typed nullable FKs** + `CHECK` pairing; `quantity` signed; `status` for the affected dimension **after** posting; `unitCost`, `totalCost`; `reversalOfMovementId` self-FK with **`UNIQUE` partial index guaranteeing at most one reversal per movement**; append-only (no UPDATE/DELETE). | REV-04; PRD INV-003/004, NFR-003 |
| `Reservation` | `itemId, lotId?, warehouseId, qty, ownerRefType/Id, status` | Add `locationId?`, `balanceStatus = 'USABLE'` (only usable stock may be reserved), typed demand FKs, `releasedBy/At/Reason`, `consumedQuantity`; aggregate guard Σ active ≤ usable. | REV-14; PRD INV-002/007, BR-004 |
| `Lot` | `currentStatus` mutable | Remove `currentStatus`; immutable attributes (`itemId`, `lotNumber`, `supplierLotNumber`, `receiptDate`, `manufacturingDate`, `expiryDate`, `certificateRef`) + `UNIQUE(companyId, itemId, lotNumber)`. | REV-11; PRD TRC-002/003, BR-009 |
| `LotRestriction` *(new)* | — | `(lotId, scope: COMPANY|WAREHOUSE|LOCATION, reasonCode, sourceType: RECALL|QC|EXPIRY|SUPPLIER, effectiveFrom, effectiveTo?, createdBy, releasedBy?, releasedAt?)`. Eligibility checks consult it. | REV-11; TRC-006, QMS-008 |
| `UnitConversion` | JSON on `Item` **and** entity | Normalised only; `UomDefinition` retained with `family` (mass/volume/count) for FBE-005 basis checks. | REV-10; FBE-005 |
| `DocumentSequence` | two entities | One entity (see REV-12). | REV-12; CFG-001, audit FIND-H-03 |
| `StockTransfer` + `StockTransferLine` *(new)* | absent (endpoint only) | Header (`transferNumber`, from/to warehouse, `status: DRAFT|DISPATCHED|PARTIALLY_RECEIVED|RECEIVED|CANCELLED`, `inTransit` flag) + line (`itemId`, `lotId?`, `quantity`, `quantityReceived`, `fromLocationId`, `toLocationId`, `unitId`). | REV-03/13; WH-003/005 |
| `StockAdjustment` + line *(new)* | absent (endpoint only) | Header (`adjustmentNumber`, `direction`, `reasonCode`, `status: DRAFT|PENDING_APPROVAL|POSTED|REJECTED|REVERSED`, `requestedBy`, `approvedBy`, `approvalRequestId?`) + line (`itemId`, `lotId?`, `locationId`, `quantity`, `unitCost`). | REV-03/07; INV-005, IAM-004 |
| `StockCount` + `StockCountLine` *(new)* | absent (endpoint only) | Header (`countNumber`, warehouse, `status: DRAFT|COUNTING|PENDING_APPROVAL|POSTED|CANCELLED`, `countedBy`, `approvedBy`) + line (`itemId`, `lotId?`, `locationId`, `systemQuantityAtStart`, `countedQuantity`, `varianceQuantity`, `reasonCode?`). | REV-03; INV-005, PRIOR proposal §3.6 |
| `ApprovalThreshold` + `ApprovalRequest` + `ApprovalDecision` *(new/expanded)* | `ApprovalRequest` only, no threshold | Thresholds keyed by `(module, action, minAmount, maxAmount, approverRoleId)`; request references the typed entity FK + amount + state; decisions append-only with comment and decider. Enforce initiator ≠ approver when SoD is configured. | REV-06/07; IAM-004/005/009, AT-013 |
| `Permission` / `RolePermission` / `PermissionScope` | single boolean matrix | Normalised triples + scope rows (see REV-06). | REV-06; IAM-002/003 |
| `AuditEvent` | mutable-capable table | Append-only enforcement at DB privilege + trigger level; `ON DELETE SET NULL` for `userId`; optional hash chain; `correlationId` for request tracing (NFR-006). | REV-15; IAM-006/007 |
| `Session` / `RefreshToken` | minimal | Rotation, reuse detection, revocation triggers, device/ip/userAgent. | REV-24; IAM-008 |
| `IdempotencyRecord` *(new)* | `request_log` mentioned once | Explicit fields and scope as in REV-16. | REV-16; INV-012, BR-013 |
| `ItemSpecVersion` *(new)* | absent | `(itemId, version, status, effectiveFrom/To, approvedBy, documentRef)`; movements/GRN lines store `itemSpecVersionId` used. | MD-011; ENG-005/006 principle |
| `FiscalPeriod` *(new)* | absent | `(companyId, periodKey, startDate, endDate, status: OPEN|CLOSED)`; posting validation rejects closed periods (BR-011). Configure even if closed-period features arrive later, so movements can be stamped. | BR-011, CFG-001 |
| `GoodsReceiptNote` / `GoodsReceiptLine` | lot fields inline on line | Line references `lotId` (created in the same transaction) plus `supplierLotNumber`, `deliveredQuantity`, `acceptedQuantity`, `rejectedQuantity`, `heldQuantity`, `unitPrice`, `unitId`, `toLocationId`, `requiresInspection`, `itemSpecVersionId?`. GRN header: optional `purchaseOrderId` (direct receipts allowed — proposal §3.3), `supplierId`, `receivedBy`, `status`, `postedAt`, `idempotencyKey`. | REV-03; PUR-006/007, proposal §3.3 |
| `PurchaseOrder` / line | mostly fine | Add `CHECK(overReceiptTolerance ≥ 0)` fields, `approvedBy/At`, and explicit `receivedQuantity ≤ orderedQuantity + tolerance` validation (not a DB constraint, a service rule). Mark landed cost/RFQ explicitly out of scope. | PUR-004/006; proposal §10 |
| `CompanySettings` | "singleton per company" | Add `timeZone`, `businessDayStart`, `defaultCurrencyId`, `costingMethod`, `numberingPeriodPolicy`. | REV-25, CFG-002 |

### 3.3 Removed / merged as redundant

| Removed | Replaced by | Reason |
|---|---|---|
| Per-status quantity columns on `InventoryBalance` | status-scoped rows | REV-01/02 |
| `reserved` column | `Reservation` aggregate | REV-02/14 |
| `Lot.currentStatus` | balance status + `LotRestriction` | REV-11 |
| `NumberingSequence` (as a second entity) | `DocumentSequence` | REV-12 |
| `Item.conversions` JSON | `UnitConversion` rows | REV-10 |
| polymorphic doc/owner references | typed nullable FKs + discriminator | REV-04 |

### 3.4 Corrected Mermaid ER diagram (inventory-right subset)

```mermaid
erDiagram
    Company ||--o{ Factory : owns
    Company ||--o{ DocumentSequence : configures
    Company ||--o{ FiscalPeriod : opens
    Company ||--o{ CompanySettings : has
    Factory ||--o{ Warehouse : contains
    Warehouse ||--o{ Location : contains
    Warehouse ||--o{ StockTransfer : "from/to"
    Location ||--o{ StockTransferLine : "from/to"

    UomDefinition ||--o{ UnitConversion : from_uom
    UomDefinition ||--o{ UnitConversion : to_uom
    Item ||--o{ UnitConversion : applies
    Item ||--o{ ItemSpecVersion : versions
    Item ||--o{ Lot : identifies
    Item ||--o{ InventoryBalance : balances
    Item ||--o{ StockMovement : moves
    Item ||--o{ Reservation : reserves
    Item ||--o{ PurchaseOrderLine : ordered

    Lot ||--o{ InventoryBalance : "held as"
    Lot ||--o{ LotRestriction : restricted_by
    Lot ||--o{ GoodsReceiptLine : received_as
    Lot ||--o{ StockMovement : moved
    Lot ||--o{ Reservation : allocates
    Lot ||--o{ StockCountLine : counted

    Warehouse ||--o{ InventoryBalance : holds
    Location ||--o{ InventoryBalance : places
    StockStatusEnum ||--o{ InventoryBalance : state
    InventoryBalance ||--o{ Reservation : "allocated from"

    Supplier ||--o{ PurchaseOrder : supplies
    PurchaseOrder ||--|{ PurchaseOrderLine : has
    PurchaseOrder ||--o{ GoodsReceiptNote : received_via
    PurchaseOrder ||--o{ ApprovalRequest : governed_by
    GoodsReceiptNote ||--|{ GoodsReceiptLine : has
    GoodsReceiptNote ||--o{ StockMovement : posts
    GoodsReceiptLine ||--o| Lot : creates
    GoodsReceiptLine ||--o| Location : "put away at"
    GoodsReceiptLine }o--|| ItemSpecVersion : "governed by"

    StockMovement ||--o| StockMovement : reverses
    StockMovement }o--o| PurchaseOrder : "source PO"
    StockMovement }o--o| GoodsReceiptNote : "source GRN"
    StockMovement }o--o| StockTransferLine : "source transfer"
    StockMovement }o--o| StockAdjustmentLine : "source adjustment"
    StockMovement }o--o| StockCountLine : "source count"
    StockMovement }o--o| Reservation : "consumes"

    StockTransfer ||--|{ StockTransferLine : has
    StockAdjustment ||--|{ StockAdjustmentLine : has
    StockCount ||--|{ StockCountLine : has
    StockTransfer ||--o{ ApprovalRequest : governed_by
    StockAdjustment ||--o{ ApprovalRequest : governed_by

    UserAccount }o--|| Role : has
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : referenced_by
    RolePermission ||--o{ PermissionScope : scoped_by
    Role ||--o{ ApprovalThreshold : authorises
    UserAccount ||--o{ Session : authenticates
    UserAccount ||--o{ AuditEvent : performed
    UserAccount ||--o{ Reservation : creates
    UserAccount ||--o{ ApprovalRequest : requests
    ApprovalRequest ||--o{ ApprovalDecision : decided_by

    Notification }o--|| UserAccount : delivered_to
    IdempotencyRecord }o--|| UserAccount : submitted_by
```

Reading notes:

- `InventoryBalance` is now the single status-quantity fact table; `StockStatusEnum` is an enum, shown for clarity of cardinality (each balance row has exactly one status).
- `StockMovement` carries **one** typed source FK (enforced by `CHECK`), which is what gives PRD NFR-003 real referential integrity while preserving the discriminator needed for filtering.
- `Reservation` optionally targets a specific `InventoryBalance` row (`allocated from`), which answers the location-level question: **yes — location-level reservation must be supported**, because availability, FEFO and picking all resolve to a bin.

### 3.5 Constraint and index catalogue (the parts that protect integrity)

| Object | Constraint / index | Purpose |
|---|---|---|
| `InventoryBalance` | `UNIQUE(companyId, itemId, warehouseId, locationId, lotId, status)`, `CHECK(quantity >= 0)` | One fact per dimension; negative quantities structurally impossible |
| `StockMovement` | `UNIQUE(reversalOfMovementId) WHERE reversalOfMovementId IS NOT NULL`; `CHECK(quantity <> 0)`; `CHECK(source pairing)`; no UPDATE/DELETE grants | Single reversal (BR-001); no zero-noise rows; referential pairing (NFR-003); immutability |
| `StockMovement` (query) | `(itemId, occurredAt DESC)`, `(warehouseId, occurredAt DESC)`, `(lotId) WHERE lotId IS NOT NULL`, `(referenceType, occurredAt)`, BRIN on `occurredAt` for very large scans | Ledger and stock-card performance at PRD volume (REV-20) |
| `Reservation` | partial unique on `(itemId, lotId, warehouseId, locationId, demandType, demandId)` + aggregate service guard Σ active ≤ usable | No double reservation of the same demand; no over-allocation (BR-004) |
| `Lot` | `UNIQUE(companyId, itemId, lotNumber)` | Prevents duplicate lot identities (TRC-002) |
| `Item` | `UNIQUE(companyId, code)`; `CHECK(lifecycleStatus <> 'active' OR standardCost >= 0)` | MD-002 duplicate-code guard |
| `PurchaseOrder` | `UNIQUE(companyId, poNumber)`; `UNIQUE(companyId, idempotencyKey)` | Paper trail + duplicate submit protection |
| `GoodsReceiptNote` | `UNIQUE(companyId, grnNumber)`; `UNIQUE(companyId, idempotencyKey)` | Same (INV-012) |
| `IdempotencyRecord` | `UNIQUE(principalId, method, route, idempotencyKey)`; `createdAt` index for TTL sweep | Replay detection (BR-013) |
| `DocumentSequence` | `UNIQUE(companyId, documentType, periodKey)` | Collision-free numbering (audit FIND-H-03) |
| `AuditEvent` | `(occurredAt DESC)`, `(entityType, entityId)`, `(userId, occurredAt DESC)`; trigger blocking UPDATE/DELETE | Audit usability + immutability (IAM-006/007) |
| `LotRestriction` | `(lotId, effectiveFrom, effectiveTo)`; partial index on active restrictions | Fast eligibility checks (TRC-006) |
| `Notification` | `(userId, readAt, createdAt DESC)` | Inbox queries (WFA-001) |

### 3.6 Reconciliation invariants (must be tested, not assumed)

| Invariant | Check |
|---|---|
| **I-1 Balance = ledger** | For every `(item, warehouse, location, lot, status)`: `InventoryBalance.quantity = Σ signed StockMovement.quantity` for that dimension and status. |
| **I-2 No negative** | No balance row has `quantity < 0` (structurally enforced; also asserted in tests). |
| **I-3 Availability** | `available(dimension) = quantity(status = USABLE) − Σ active Reservation.quantity`; never negative; never counts quarantined/blocked/damaged/expired/in-transit. |
| **I-4 Reservation bound** | Σ active reservations per dimension ≤ usable quantity (BR-004). |
| **I-5 Reversal symmetry** | Every reversal movement has exactly one target; the pair nets to zero on the dimension it touches; history rows remain. |
| **I-6 Transfer conservation** | For a transfer: dispatched-qty = received-qty + shortfall + still-in-transit; total company stock unchanged while in transit; no destination `USABLE` row before receipt. |
| **I-7 GRN conservation** | For a GRN line: delivered = accepted + rejected + held; accepted/held appear as balance rows in the right status; rejected does not increase usable stock. |
| **I-8 Number uniqueness** | No duplicate document numbers per type/company/period. |
| **I-9 As-of reconciliation** | Any report total can be reproduced from movements as of the stated timestamp (RPT-010). |

Each invariant becomes an automated DB-level test (see §5.13 and §7.3). I-1 and I-3 are the two that the current prototype violates in edge cases (silent clamping, missing `expired` term) and therefore the two that must gate B3.

---

## 4. Corrected inventory-status representation

### 4.1 Recommended model: status-scoped balance rows (not one quantity per status dimension)

**Recommendation:** *Model B* — **one balance row per `(company, item, warehouse, location, lot?, status)`**.

Reasons, all traceable to the reference documents:

1. **All seven statuses fit without schema change**, whereas the column model needs seven columns and still cannot express a status transition as a movement. (`usable, quarantined, damaged, blocked, in_transit, expired` + `reserved` handled as allocation; PRD INV-008 adds rejected/customer-returned/scrap.)
2. **Status changes become postings, not edits.** QC holding a lot, releasing it, marking stock damaged, or quarantining on recall are then `StockMovement` rows between status dimensions — satisfying "every receipt, issue, transfer, return, consumption, output, adjustment, scrap and reversal [is] a traceable stock movement" (INV-003) and "prevent direct silent editing" (INV-004).
3. **Per-location, per-lot status is real.** A lot can be usable in the main store and quarantined in the QC hold bay; the column model cannot represent that without duplicating rows anyway.
4. **No redundancy.** `reserved` disappears as a stored quantity (derived from `Reservation`), so "reserved" can never disagree with reservations. This directly answers the instruction to avoid redundant quantities that can become inconsistent.
5. **Availability is a query, not a subtraction across mutable columns**, which is testable as invariant I-3.

Costs/limits acknowledged: more rows per item/warehouse (bounded by status count, i.e. ≤ ~8 per lot per location); status changes create extra movements. Both are acceptable, and the row count is bounded, unlike a ledger.

### 4.2 Status taxonomy — physical state vs allocation vs condition flags

The seven "statuses" in the requirements are **not all the same kind of thing**. Conflating them is what produced the ambiguous plan model.

| Requirement status | Kind | Representation | Notes |
|---|---|---|---|
| **Usable** | physical state (available-for-use) | `balance.status = USABLE` | The only status that feeds availability |
| **Quarantined** | physical state (quality hold) | `balance.status = QUARANTINED` | Set on QC-flagged receipt and on QC failure (QMS-004) |
| **Blocked** | physical state (administrative/recall block) | `balance.status = BLOCKED` | Set by recall containment / authorised block |
| **Damaged** | physical state | `balance.status = DAMAGED` | **Missing from the plan** (INV-008) |
| **Expired** | **derived state** from `Lot.expiryDate` vs business date, **optionally materialised** as `balance.status = EXPIRED` | Two-part: eligibility check **always** evaluates expiry dynamically (so `expired` cannot be "forgotten" as it is today), and a scheduled job may move aged stock to an `EXPIRED` row for reporting. Both must be safe. | **Missing from the plan** (INV-008, TRC-006) |
| **In transit** | **location state**, not a quality state | `balance.status = IN_TRANSIT` on a row owned by the transfer line, **or** a dedicated transit pseudo-location. Recommended: `IN_TRANSIT` status on a row scoped to the **destination** warehouse with `locationId = TRANSIT` sentinel (or `transferLineId` set), never a `USABLE` row. | REV-13 |
| **Reserved** | **allocation**, not a status | `Reservation` rows against `USABLE` balances | PRD INV-002 defines available = usable − reservations, i.e. reservation is *subtractive*, not a separate physical bucket |

Additional statuses required by reference documents (add now; they cost nothing in model B): `REJECTED` (INV-008, QMS-005), `CUSTOMER_RETURNED` (INV-008, SLS-008), `SCRAP_HOLD`/scrap (WST-001) if scrap is to be reported distinctly rather than written off immediately.

### 4.3 Canonical quantity definitions (single source of truth)

For a dimension `d = (item, warehouse, location, lot)`:

```text
physical_on_hand(d)      = Σ quantity over all statuses of d            -- INV-001
usable(d)                = quantity where status = USABLE               -- INV-002
reserved(d)              = Σ Reservation.quantity where status = ACTIVE -- BR-004
available(d)             = max(0, usable(d) − reserved(d))              -- INV-002 / proposal §3.4
quarantined(d)           = quantity where status = QUARANTINED          -- INV-008
damaged(d)               = quantity where status = DAMAGED              -- INV-008
blocked(d)               = quantity where status = BLOCKED              -- INV-008
expired(d)               = quantity where expiry ≤ business_date, or status = EXPIRED
in_transit(d)            = quantity where status = IN_TRANSIT           -- WH-005
allocatable(d)           = available(d) unless a LotRestriction applies -- TRC-006, QMS-008
```

Rules:

- Only `USABLE` rows may be picked, issued, transferred, consumed or dispatched (BR-005, QMS-008, SLS-003).
- `physical_on_hand` includes all statuses and **must never be presented as available** (PRD DASH-002: "do not combine them into one ambiguous figure").
- `allocatable` is the figure used by issue/pick/reserve/dispatch.
- Every quantity has a unit (BR-008): `unitId` is stored on balance rows and on every movement; conversions resolve through `UnitConversion`, and mass↔volume requires an approved density (FBE-005).

### 4.4 Mapping to the existing frontend (no UI change)

The SPA's `InventoryBalance` shape (`onHand, reserved, quarantined, blocked, inTransit, expiryDate, lotNumber, status`) is consumed directly by pages (ledger KPIs, FEFO table, issue eligibility). The API therefore exposes a **compatibility DTO** per `(item, warehouse, location, lot)` that pivots the status rows back into that shape:

```text
onHand      = Σ all statuses
quarantined = Σ QUARANTINED
blocked     = Σ BLOCKED
damaged     = Σ DAMAGED            (new field; additive)
expired     = Σ EXPIRED + dynamic expiry quantity (new field; additive)
inTransit   = Σ IN_TRANSIT
reserved    = Σ active Reservation.quantity   -- explicit, unlike today's stray column
status      = derived: USABLE if usable > 0 else the dominant restricted status
```

This preserves every existing page while making `calculateAvailableStock` (`src/services/inventoryService.ts`) correct by construction — including the `expired` term it currently never receives. The engine can still run client-side for optimistic display, but the server is authoritative (REV-05).

### 4.5 Status transitions (allowed moves)

| From → To | Trigger | Movement type | Authority |
|---|---|---|---|
| (new) → USABLE | GRN post, no inspection | `goods_receipt` | Storekeeper (create+post) |
| (new) → QUARANTINED | GRN post with inspection required | `goods_receipt` + `qc_quarantine` | Storekeeper / QC |
| USABLE ⇄ QUARANTINED | QC hold / QC release | `qc_quarantine` / `qc_release` | QC inspector/manager |
| USABLE → DAMAGED | Damage report | `inventory_adjustment` (status change) | Authorised + reason |
| USABLE → BLOCKED | Recall containment / block | `recall_quarantine` | Quality manager (approval) |
| BLOCKED → USABLE | Recall release | `recall_release` | Approval required (SoD) |
| QUARANTINED → REJECTED → SCRAP_HOLD/disposal | QC disposition | `qc_disposition` | QC manager (QMS-005) |
| USABLE → IN_TRANSIT → USABLE (other location) | Transfer dispatch/receipt | `warehouse_transfer_out` / `warehouse_transfer_in` | Storekeeper both ends |
| USABLE → (consumed) | Issue | `production_issue` | Storekeeper/production |
| USABLE → (leaves stock) | Dispatch | `sales_dispatch` | Dispatch (Phase 4) |

Unlisted transitions are rejected server-side. `expired` is not transitioned manually; it is evaluated (and optionally materialised by a job).

---

## 5. Transaction-integrity requirements

The plan states principles (BR-003, INV-011, INV-012, BR-013). This section converts them into an implementable contract. These are the requirements B3 must satisfy; the review treats them as **required**, not advisory.

### 5.1 Global posting contract (applies to every workflow below)

| # | Rule |
|---|---|
| **G1** | One endpoint call = **one database transaction**. Balance change + movement insert + document status change + sequence allocation commit together or not at all (BR-003, NFR-004). |
| **G2** | Every mutating endpoint accepts `Idempotency-Key`; the server stores the response and replays it verbatim on retry (INV-012, BR-013, REV-16). |
| **G3** | Affected balance rows are locked (`SELECT … FOR UPDATE`) **before** validation of quantities, in canonical order `(itemId, warehouseId, locationId, lotId, status)` (REV-19). |
| **G4** | Validation that can fail runs **inside** the transaction, after locking, so concurrent writers cannot pass validation against stale data (AT-002 / INV-011). |
| **G5** | Negative results are **rejected with a typed error**, never clamped to zero (INV-006, BR-002). This fixes FIND-C-04. |
| **G6** | Posted movements and posted documents are immutable; corrections use a linked reversal or compensating transaction (INV-004, BR-001). |
| **G7** | Every accepted posting writes exactly one `AuditEvent` in the same transaction; every rejected posting writes a security/exception event where configured (IAM-006). |
| **G8** | The response returns the new document identity + posted movement IDs + resulting quantities so the SPA can refresh without guessing. |
| **G9** | Server timestamps in UTC; business date derived per REV-25; no client-supplied "now" is trusted for posting or expiry decisions (BR-014). |
| **G10** | Every posting records `companyId` from the authenticated principal's scope, not from the request body (multi-tenant safety, NFR-010). |

### 5.2 Goods receipt (`POST /grns`)

| Attribute | Requirement |
|---|---|
| Preconditions | Item active; warehouse/location active and in principal's scope; quantity > 0 and unit valid; if `purchaseOrderId` given: PO open, line exists, received ≤ ordered + tolerance |
| Authorization | `inventory:goods_receipt:create` + warehouse scope |
| DB changes | `GoodsReceiptNote` + lines; `Lot` rows created (or matched) per line; `InventoryBalance` rows created/updated in target status |
| Ledger | `goods_receipt` movement per line, `referenceType = GRN` |
| Balance updates | `USABLE` if no inspection required; `QUARANTINED` if `requiresInspection` |
| Duplicate submit | Idempotency key; also unique `GRN number` from `DocumentSequence` |
| Failure/rollback | Any line failure rolls back the whole GRN (no partial GRN) |
| Audit | GRN created + posted, with actor, item, qty, lot, warehouse |

**Corrections applied:** fixes the SPA's silent success and its reliance on `Math.max(0, …)` clamping; adds the missing over-delivery tolerance rule (PUR-006) that the audit found unimplemented.

### 5.3 GRN inspection & posting (`POST /grns/{id}/post`)

Split the SPA's single click into: **record inspection result** (QC) → **post to inventory** (storekeeper) unless QC auto-routes to quarantine (CompanySettings.autoQuarantineOnQCFail).

| Attribute | Requirement |
|---|---|
| Preconditions | GRN exists in `INSPECTED` (or `DRAFT` if inspection skipped); inspection result recorded |
| Authorization | Inspection: `quality:inspection:create`; posting: `inventory:goods_receipt:post` |
| DB changes | GRN `status` → `POSTED`; `InventoryBalance`/`Lot` created/updated; `PurchaseOrderLine.receivedQuantity` updated; `PurchaseOrder.status` → `received`/`partially_received` |
| Ledger | `goods_receipt` movement |
| Balance updates | Accepted/held → `QUARANTINED` or `USABLE`; rejected does **not** increase usable |
| Duplicate submit | GRN status gate (`POSTED` cannot post twice) + idempotency key |
| Failure/rollback | Full rollback; GRN stays `INSPECTED` |
| Audit | Inspection result + posting + any PO line change |

### 5.4 Warehouse transfer (dispatch) (`POST /transfers`)

| Attribute | Requirement |
|---|---|
| Preconditions | Source balance has ≥ quantity in `USABLE`; source ≠ destination (or different location); item lot policy respected; if `inTransit = true`, destination warehouse exists |
| Authorization | `inventory:transfer:create` + both-warehouse scope |
| DB changes | `StockTransfer` + lines; source balance reduced; `IN_TRANSIT` balance created (if in-transit) |
| Ledger | `warehouse_transfer_out` at source |
| Balance updates | Source `USABLE` −quantity; destination unchanged until receipt (REV-13) |
| Duplicate submit | Transfer number from `DocumentSequence` + idempotency key |
| Failure/rollback | Full rollback; no partial dispatch |
| Audit | Transfer dispatched, actor, both locations |

**Correction applied (REV-13):** the destination `USABLE` balance is **not** credited at dispatch — only `IN_TRANSIT` is created, so no stock duplication while in transit (WH-005, proposal §3.5).

### 5.5 Transfer completion (`POST /transfers/{id}/receive`)

| Attribute | Requirement |
|---|---|
| Preconditions | Transfer `DISPATCHED`/`PARTIALLY_RECEIVED`; received quantity ≤ dispatched remaining |
| Authorization | `inventory:transfer:post` + destination scope |
| DB changes | `IN_TRANSIT` balance reduced; destination `USABLE` balance created/updated; transfer line `quantityReceived` incremented; status transitions to `RECEIVED` or `PARTIALLY_RECEIVED` |
| Ledger | `warehouse_transfer_in` at destination |
| Balance updates | IN_TRANSIT −received; destination USABLE +received |
| Duplicate submit | Idempotency key + status gate |
| Failure/rollback | Full rollback; shortfall recorded as discrepancy with reason |
| Audit | Receipt, discrepancy if any |

### 5.6 Stock adjustment (`POST /inventory/adjustments`)

| Attribute | Requirement |
|---|---|
| Preconditions | Reason mandatory (ENUM of reason codes); quantity ≠ 0; negative result would breach policy ⇒ reject (INV-006); amount ≥ threshold ⇒ approval required first (REV-07) |
| Authorization | `inventory:adjustment:create` for any; `approve` if threshold met (SoD: requester ≠ approver) |
| DB changes | `StockAdjustment` + lines; balance rows updated; `ApprovalRequest`/`ApprovalDecision` if applicable |
| Ledger | `inventory_adjustment_pos`/`neg` movement |
| Balance updates | Target status row ±quantity (may create the row for positive adjustments; **reject** if negative would go below 0) |
| Duplicate submit | Adjustment number + idempotency key |
| Failure/rollback | Full rollback; rejected adjustment stays `REJECTED` with reason |
| Audit | Adjustment + approval decision + before/after quantity |

**Corrections applied (FIND-C-04, REV-07):** no clamping; threshold approval; reason required; maker-checker enforced for above-threshold amounts.

### 5.7 Stock count / cycle count (`POST /counts`, `POST /counts/{id}/post`)

| Attribute | Requirement |
|---|---|
| Preconditions | Count sheet created against a **system snapshot** (per line `systemQuantityAtStart`); counted values entered; variance computed server-side |
| Authorization | Create: `inventory:count:create`; post variance: `inventory:count:approve` (SoD: counter ≠ approver) |
| DB changes | `StockCount` + lines; variance posting creates `StockAdjustment` (type `count_variance`) |
| Ledger | `stock_count_variance` movement (per line with variance ≠ 0) |
| Balance updates | `USABLE` set to counted quantity (replacing, not delta, to avoid double counting) |
| Duplicate submit | Count number + idempotency key + status gate |
| Failure/rollback | Full rollback; count stays `PENDING_APPROVAL` |
| Audit | Count, variance, approval |

**Corrections applied:** fixes the SPA's ignoring of `locationId` and its self-approval (postCycleCountVariance sets approvedBy = currentUser).

### 5.8 Material issue (`POST /inventory/issues`)

| Attribute | Requirement |
|---|---|
| Preconditions | Target balance `USABLE` ≥ quantity; lot eligible (`isLotEligibleForIssue` server-side: not quarantined/blocked/damaged/expired/restricted); item lot policy; reservation exists if `strictReservationBeforeIssue` |
| Authorization | `inventory:issue:create` + production/warehouse scope |
| DB changes | Balance reduced; reservation `consumedQuantity` incremented; issue document |
| Ledger | `production_issue` movement |
| Balance updates | `USABLE` −quantity |
| Duplicate submit | Issue number + idempotency key + idempotent retry |
| Failure/rollback | Full rollback; typed error (insufficient / ineligible lot / reservation missing) |
| Audit | Issue with lot, quantity, production reference |

**Corrections applied (BR-005, BR-004):** rejects quarantined/expired/blocked/restricted lots server-side; enforces reservation-before-issue policy; fixes the SPA's bug of deducting from every matching balance when no lot is chosen.

### 5.9 Material return (`POST /inventory/returns`)

| Attribute | Requirement |
|---|---|
| Preconditions | Original issue reference exists; returned quantity ≤ issued − already returned |
| Authorization | `inventory:return:create` |
| DB changes | Balance increased; reservation adjusted |
| Ledger | `production_return` movement |
| Balance updates | `USABLE` +quantity |
| Duplicate submit | Return number + idempotency key |
| Failure/rollback | Full rollback; typed error if return exceeds issue |
| Audit | Return with lot, quantity, original issue reference |

### 5.10 Finished-goods receipt (`POST /inventory/fg-receipts`)

| Attribute | Requirement |
|---|---|
| Preconditions | Production order released; required components issued (or explicit waiver recorded per SFE-012); good/rejected/scrap ≥ 0 |
| Authorization | `inventory:fg_receipt:create` |
| DB changes | New FG `Lot` created; `USABLE` (good) and `REJECTED`/`SCRAP_HOLD` balances created; production order actual output updated |
| Ledger | `production_output` movement (good), `scrap_writeoff` (rejected/scrap) as appropriate |
| Balance updates | FG `USABLE` +good; rejected/scrap separate |
| Duplicate submit | Output number + idempotency key + per-order completion guard |
| Failure/rollback | Full rollback; order not closed if integrity rule fails |
| Audit | FG receipt with lot, qty, order, cost |

### 5.11 Movement reversal (`POST /movements/{id}/reversal`)

| Attribute | Requirement |
|---|---|
| Preconditions | Target movement exists, is posted, not itself a reversal, and has not already been reversed (`UNIQUE(reversalOfMovementId)`); reason mandatory |
| Authorization | `inventory:reversal:create` (+ approve if amount ≥ threshold) |
| DB changes | New `StockMovement` with `reversalOfMovementId` and opposite sign; balance delta applied in reverse |
| Ledger | `reversal` movement linked to the target |
| Balance updates | Reverse of the original delta on the same dimension |
| Duplicate submit | Unique partial index guarantees one reversal per movement |
| Failure/rollback | Full rollback |
| Audit | Reversal with reason, actor, target movement |

### 5.12 Reservation creation / release (`POST/DELETE /reservations`)

| Attribute | Requirement |
|---|---|
| Preconditions | `available(dimension) ≥ quantity`; item not restricted; lot eligible |
| Authorization | `inventory:reservation:create` + scope |
| DB changes | `Reservation` row (`ACTIVE`); release → `RELEASED` with reason |
| Ledger | None (reservations are allocations, not movements) |
| Balance updates | None on balance rows; availability recomputed |
| Duplicate submit | Idempotency key + aggregate guard |
| Failure/rollback | Full rollback |
| Audit | Reserve/release with demand reference |

Auto-close: when a demand document (PO, production order, sales order) closes/cancels, related active reservations release in the same transaction (BR-004).

### 5.13 Integrity test gates (B3 must prove all)

1. I-1 balance = ledger (reconciliation query run on seeded + generated data).
2. I-2 no negative balances under any posting sequence.
3. I-4 reservation bound holds under concurrent reserve attempts.
4. AT-002: two concurrent issues against the same last unit — exactly one succeeds.
5. AT-008: quarantined/expired/blocked lot cannot be issued or dispatched.
6. AT-001: reversal preserves history and nets correctly.
7. AT-011: short/over delivery against PO keeps GRN + open PO correct.
8. AT-013: initiator cannot self-approve where SoD configured.
9. AT-014: idempotent retry produces a single effect.
10. AT-016: restore from backup reconciles balances + genealogy.
11. In-transit conservation (I-6) with a partial receipt.
12. Failure-injection: kill mid-transaction → zero partial rows.

---

## 6. Frontend integration recommendations

The approved Google AI Studio design stays the visual baseline. The corrections below keep that promise while making the SPA honestly reflect what the backend actually provides.

### 6.1 Adapter contract (preserve handler signatures)

`ErpContext.tsx` exposes ~40 handler functions. The migration must keep each handler's **name and `{success, message}` return contract** so page components do not change:

| SPA handler (today) | Backend call after integration | Notes |
|---|---|---|
| `recordGoodsReceipt` | `POST /grns` + `POST /grns/{id}/post` | Two server steps; UI shows the two-phase flow |
| `createStockTransfer` / `completeInTransitTransfer` | `POST /transfers` / `POST /transfers/{id}/receive` | In-transit semantics per REV-13 |
| `createStockAdjustment` | `POST /inventory/adjustments` | Threshold approval flow added |
| `postCycleCountVariance` | `POST /counts` + `POST /counts/{id}/post` | SoD: counter ≠ approver enforced |
| `reverseStockMovement` | `POST /movements/{id}/reversal` | Unique-reversal guarantee |
| `issueComponentMaterial` / `issueAllEligibleComponents` | `POST /inventory/issues` (+ `/batch` variant) | Server-side eligibility |
| `recordMaterialReturn` | `POST /inventory/returns` | |
| `recordProductionOutput` | `POST /inventory/fg-receipts` | |
| `approvePurchaseOrder` / `createPurchaseOrder` / `cancelPurchaseOrder` | `/purchase-orders/*` | Threshold + SoD |
| `createItem` / `updateItem` | `/items` | Duplicate-code guard |
| `createWarehouse` / `createLocation` | `/warehouses`, `/locations` | |
| `updateRolePermissions` / `createRole` / `updateUser*` | `/users`, `/roles/*` | Real enforcement (REV-06) |
| `resetAllDemoData` | **removed** in live envs; kept only in demo mode | |

All other handlers (formulas, MRP, production lifecycle, quality, waste, sales dispatch, maintenance, costing) map to **future-phase endpoints** and are classified in §6.4.

### 6.2 Loading, error, and empty states (mandatory additions, no visual redesign)

Every API-backed page must gain, in the existing layout:

1. A **loading indicator** where the SPA previously had synchronous data (ledger, balances, movements, stock cards, reports).
2. An **error banner** bound to the API error envelope (REV-18): message + trace id + retry affordance.
3. An **empty state** for zero-result tables (some already exist; must be standardized).
4. **Optimistic updates only for reads**; all writes await the server response before mutating local state (prevents the SPA's current "success even on rejection" failure — see kiosk, REV-17).

### 6.3 Type and engine reuse (with parity guarantees)

- `src/types/erp.ts` is **frozen as the frontend contract**; DTOs are mappers, not copies of Prisma types (REV-29).
- `formulaEngine`, `mrpEngine`, `traceabilityEngine`, `inventoryService` **stay in the frontend** for optimistic UI, but the server runs a ported, tested copy. Parity is guaranteed by **shared golden test vectors** (JSON fixtures fed to both implementations), not by a shared import (avoids build/workspace coupling).
- The SPA's current availability helper must be updated to receive `damaged`/`expired`/`reserved` correctly via the compatibility DTO (§4.4) — a **data-contract change, not a visual change**.

### 6.4 Route disposition for Phase 1 (the mock-data honesty requirement — REV-17)

| Route | Phase-1 disposition | Reason |
|---|---|---|
| `/login` (new) | **LIVE** | Real authentication (replaces persona switcher) |
| `/inventory`, `/receiving`, `/transfers`, `/reconciliation`, `/material-issues`, `/fg-receipts`, `/batch-tracking`, `/warehouses`, `/master-data`, `/users`, `/audit`, `/notifications`, `/settings`, `/reports` | **LIVE** (API-backed) | T1/T2 Phase-1 scope |
| `/procurement` (PO/GRN reference + supplier) | **LIVE — limited** | T3 receiving reference only; RFQ/landed-cost tabs visibly labelled "not in this phase" |
| `/` (Dashboard) | **READ_ONLY_API** for Phase-1 KPIs; other KPI tiles dimmed with "not in this phase" label | Only Phase-1 metrics are real (DASH-001/002/003 subset) |
| `/formulas`, `/planning`, `/production`, `/quality`, `/waste`, `/traceability`, `/sales`, `/costing`, `/maintenance`, `/kiosk`, `/hcm-integration`, `/proposal-roadmap` | **DEMONSTRATION** (explicit "Demonstration — data is not saved to the backend" banner; mutating controls disabled or labelled) | Phase 2/3/4 per proposal §10; prevents false capability claims |
| Screens that assert completion today (`/proposal-roadmap`, `/hcm-integration`, `/audit` "WORM") | **Claims neutralised** | REV-17; audit FIND-H-05 |

**Explicitly required:** `DemoBanner` (or its replacement) must state, on every demonstration route, that data is not persisted and not shared with other users. This is a *content* change to a disclosure element, not a design change.

### 6.5 What must NOT change

- Layout, typography, colours, navigation structure, component composition, existing table/modal forms.
- Existing page-level form state (`useState`) — it stays; only the submit target changes.
- Export pipeline: `jspdf`/`xlsx` continue to render client-side from API responses (with the large-volume threshold per REV-28).

---

## 7. Phase and dependency corrections

### 7.1 Corrected B0–B4 with explicit prerequisites

| Phase | Scope | Depends on | Deliverables | DB/API responsibilities | Testing | DoD / completion gate |
|---|---|---|---|---|---|---|
| **B0 — Platform** | NestJS scaffold, Prisma, PostgreSQL 16, CI (lint+test), `/healthz`, error envelope with trace ids, structured logging, env separation | D-1, D-2, D-3 recorded; hosting chosen (D-2) | Repo `server/`, migration tooling, health endpoint, CI green | Health, error envelope | Unit smoke + CI | `/healthz` green; migration up/down runs; error envelope shape documented; **no business logic** |
| **B1 — IAM & audit** | Users, roles, permission+scope enforcement, login/refresh/logout, Argon2id, sessions with rotation/revocation, append-only audit, approval service + thresholds, notifications (in-app) | B0; D-4 (currency), D-6 (thresholds) | `/auth/*`, `/users`, `/roles/*`, `/approvals/*`, audit append-only + trigger | Session/refresh model; audit trigger; permission normalisation (REV-06) | Auth matrix tests; SoD tests (AT-013); audit immutability test | Negative-permission matrix passes; audit UPDATE/DELETE blocked at DB; Users/Approvals page live against API; persona switcher removed |
| **B2 — Master data** | Companies/factories, warehouses/locations, items, UoM/conversions, suppliers, sequences, fiscal period, company settings, business clock | B1; D-3 (currency/plant), D-5 (Amharic), D-7 (migration) | `/items`, `/warehouses`, `/locations`, `/uom/*`, `/suppliers`, `/settings`, `/sequences`, `/fiscal-periods` | Conversion normalisation (REV-10); lot policy fields; sequences (REV-12) | Duplicate-code guard; conversion (FBE-005) parity vectors; seed-parity test | Master-data screens live; duplicate-code guard tested; seed equals current demo fixture for parity |
| **B3a — Ledger & balances** | Status-scoped balances, movements (opening_balance, receipts, transfers, adjustments, reversals), stock cards, balances API, reconciliation, idempotency, concurrency | B2; §5.1 global contract | `/inventory/balances`, `/inventory/movements`, `/inventory/stock-cards`, `/inventory/adjustments`, `/movements/{id}/reversal` | **Model B inventory core (§4)**; row locks; reconciliation (REV-05) | I-1, I-2, I-4, AT-001, AT-002, AT-012 concurrency, idempotency replay | Invariants I-1…I-5 pass in automated DB tests; no negative balance under fuzz |
| **B3b — Transactional workflows** | GRN/inspection/posting, transfers (incl. in-transit), counts, issues/returns, FG receipts, reservations, notifications on events | B3a; §5.2–5.12 contracts | Full transaction endpoints; approval integration | All workflows per §5 | §5.13 gates 1–12; proposal §8.1 items 1–11 demonstrated | Traceability matrix (REV-21) green; proposal §8.1 acceptance demonstrated on real data; UAT sign-off |
| **B4 — Reports & hardening** | Server-computed reports feeding existing export UI; performance at PRD volume; backup/restore drill; deployment automation; runbook | B3b; D-2 hosting, RPO/RTO (D-8) | `/reports/*`, dashboards for Phase-1 metrics, backup/restore evidence, release checklist | Aggregation/rollups (REV-27); large export streaming (REV-28) | PRD §10 performance profile (REV-20); AT-016 restore test; regression suite in CI | p95 targets met at ≥1M movement rows; restore drill executed; release checklist signed; handover docs complete (REV-30) |

### 7.2 What each phase must preserve from the original acceptance criteria

- **PRD AT-001…AT-019** — every Phase-1-relevant scenario maps to a B3a/B3b test; AT-003/004/005 (formula/density) map to B2 conversion + Phase-2 note; AT-010 (version lock) is Phase-2 but the model must reserve the field.
- **Proposal §8.1 items 1–11** — items 1–7 map to B3b; item 8 (availability reflects reservations/restrictions) to B3a; item 9 (reports reconcile) to B4; item 10 (permissions + audit) to B1; item 11 (confirmed integration interfaces) — none in Phase 1 (D-9 HCM deferred).
- **Proposal Day-9 UAT script** and **Day-10 handover** — B3b/B4 DoD respectively.

### 7.3 New required gates (not in the original plan)

1. **B0 exit:** decision register D-1…D-3 signed (or explicitly defaulted with client acknowledgement).
2. **B1 exit:** negative-permission matrix + audit-immutability test evidence (REV-06/15).
3. **B2 exit:** FBE-005 conversion parity vectors pass on both frontend and server engines.
4. **B3a exit:** invariants I-1…I-5 proven under concurrent load; no silent clamping anywhere (FIND-C-04 regression guard).
5. **B3b exit:** §5.13 gates all green; traceability matrix (REV-21) complete.
6. **B4 exit:** performance at PRD volume + restore drill + handover docs (REV-20/30).

### 7.4 Schedule and expectation risk (C-2)

The proposal's 10-day schedule assumes an existing, working system being configured and validated. This plan builds that system. The client must acknowledge in writing that **the backend build (B0–B4, ~7–11 weeks) precedes and is additional to** the 10-day configuration/UAT window described in the proposal. Without that acknowledgement, the delivery date expectation is set to fail.

---

## 8. Outstanding client decisions (decision register)

No decision below may be assumed. Each is a **client/product-owner decision**, not a technical default. The "safe default if undecided" column is the conservative technical behaviour that protects data; it is not a substitute for a decision.

| ID | Decision | Technical impact | Phase blocked | Safe default if undecided |
|---|---|---|---|---|
| **D-1** | **Phase-1 scope**: proposal inventory-only vs PRD foundation (IAM+master+inventory+audit) — both, or which governs | Determines B1 inclusion and approval depth | B3 (and shapes B1) | Build T1+T2 (both), since IAM/audit is a prerequisite for trustworthy inventory either way; label provisional |
| **D-2** | **Deployment model**: hosted multi-tenant vs single-customer controlled deployment | Tenancy isolation (schema/DB vs RLS), backup/restore, RPO/RTO | B0 (schema tenancy), B4 | Single-tenant schema with `companyId` columns retained; RLS can be added later |
| **D-3** | **Currency & company/plant identity** (ETB "br" hardcoded in `src/utils/currency.ts`; "Aster Manufacturing Group" seed) | Currency fields, costing method, branding on exports | B2 | Single currency (ETB), single company; no FX model yet |
| **D-4** | **Approval thresholds** (POs, adjustments, write-offs, reversals) | Approval service behaviour; above/below-threshold flows | B1 | Fail-safe: approval required for all sensitive postings until thresholds configured |
| **D-5** | **Amharic localization** (PRD CFG-003) — in/out of Phase 1 | Content model, date/number formats | B2 | English only; localization model reserved, not built |
| **D-6** | **Opening stock & master-data migration** (proposal §10 excludes migration "beyond expressly agreed scope") | Opening-balance import design; AT-015 | B3 | No migration; system starts empty; opening balances loaded via validated import when agreed |
| **D-7** | **HCM/payroll integration assessment** (vendor, APIs, read-only?, SSO, network) | Any HCM endpoint is out of Phase 1 until assessed | Phase 2+ | No integration code; roster/departments remain demonstration-only |
| **D-8** | **RPO/RTO, retention, backup frequency** (PRD NFR-005/011) | Backup automation, restore drill targets | B4 | Conservative defaults (daily full + PITR); targets to be confirmed |
| **D-9** | **Hardware** (scanners, label printers, scales) per PRD UX-004/CFG-007 | Barcode/scan workflows, label output | Phase 3+ | Simulated/manual entry (current BarcodeModal behaviour); no device integration |
| **D-10** | **Costing method** (standard / FIFO / weighted average — `CompanySettings.costingMethod` exists in types but is undefined behaviourally) | Inventory valuation, WIP, variance | Phase 3+ (fields reserved in B2/B3) | Store `costingMethod` but do not enforce valuation layers until costing phase |

**Rule:** D-1 and D-2 materially change B1/B3/B4 sequencing and must be resolved before B3. D-3…D-5 before B2. D-6…D-10 may be resolved during their phase if flagged early. None of these may be "decided" by the implementation team.

---

## 9. Recommended implementation readiness status

| Dimension | Readiness | Basis |
|---|---|---|
| Overall architecture (stack, module layout, phase skeleton) | **Ready with corrections** | §1.1 |
| Data model (entities, relationships, tenancy) | **Not ready — corrections required** | REV-01/02/03/10/11/12; §3 |
| Inventory status representation | **Not ready — must adopt Model B (§4)** | REV-01/02; missing damaged/expired |
| Transaction integrity specification | **Not ready — §5 contract must be adopted** | REV-04/05/14/16/19 |
| IAM & security | **Not ready — permission model + audit enforcement + session policy required** | REV-06/07/15/23/24 |
| Frontend integration | **Partially ready — mock-data honesty policy (§6.4) required** | REV-17/18/29 |
| Testing & acceptance | **Not ready — traceability matrix + volume profile required** | REV-20/21 |
| Deployment/backup | **Partially ready — D-2/D-8 must be resolved** | §7.4 |
| Client decisions | **Open** | D-1…D-10 |

**Readiness verdict:** The plan is a valid architecture and a strong start, but **not implementation-ready** in its current form for the inventory-critical phases. Adopting §2–§7 corrections and resolving D-1…D-5 moves it to ready. B0 may begin immediately after D-1/D-2/D-3 are recorded (or explicitly defaulted), because B0 does not pre-commit the corrected model.

---

## 10. Ordered actions required before implementation

### Before B0 (blocking B0)

1. Record decisions **D-1, D-2, D-3** (or explicit safe-default acknowledgement with the client).
2. Acknowledge the schedule reconciliation (§7.4 / C-2) in writing.
3. Adopt the corrected inventory model (§4, Model B) as the B3a target schema — no B0 schema work should pre-commit the old column model.
4. Confirm the `server/` layout does not disturb the existing SPA build (vite config, tsconfig, bun/npm scripts untouched).

### Before B1

5. Adopt the normalised permission model (REV-06) and define the action vocabulary.
6. Resolve **D-4** (approval thresholds) or accept the fail-safe default.
7. Mandate append-only audit at the DB privilege + trigger level (REV-15).
8. Specify session/refresh rotation, reuse detection, and revocation triggers (REV-24).
9. Decide the CSRF strategy for cookie-based refresh tokens (REV-23).
10. Produce the negative-permission test matrix (test fixtures first).

### Before B2

11. Resolve **D-3** (currency/plant identity) and **D-5** (Amharic).
12. Normalise unit conversions (REV-10) and lot model (REV-11); confirm `LotRestriction` design.
13. Define `DocumentSequence` (REV-12) and the business-clock service (REV-25).
14. Prepare conversion parity test vectors for FBE-005 (frontend + server).
15. Decide the `companyId` tenancy column (applies to every table from B2 onward).

### Before B3a/B3b

16. Resolve **D-6** (opening stock / migration) or confirm "start empty".
17. Adopt the §5 global posting contract (G1–G10) and the per-workflow specifications.
18. Produce the traceability matrix (REV-21) mapping requirement IDs → endpoints → test IDs.
19. Build the invariant test harness (I-1…I-9) and concurrency fixtures (AT-002).
20. Implement and verify the §6.4 route-disposition banner/labels in the SPA (mock-data honesty) — a disclosure/content change, not a redesign.

### Before B4

21. Resolve **D-2/D-8** (hosting, RPO/RTO) and adopt the PRD §10 performance profile (REV-20).
22. Plan backup/restore drill and release checklist (REV-30 handover docs).
23. Confirm export volume threshold and server-side streaming need (REV-28).

---

## Appendix A — Review issue index (quick reference)

- **Critical:** REV-01, REV-02, REV-03, REV-04, REV-05, REV-06, REV-07, REV-08, REV-09
- **High:** REV-10, REV-11, REV-12, REV-13, REV-14, REV-15, REV-16, REV-17, REV-18, REV-19, REV-20, REV-21, REV-22, REV-23, REV-24, REV-25
- **Medium:** REV-26, REV-27, REV-28, REV-29, REV-30, REV-31, REV-32
- **Client decisions:** D-1…D-10 (§8)
- **Document conflicts:** C-1…C-4 (§1.4)
- **Invariants:** I-1…I-9 (§3.6)
- **Global posting rules:** G1…G10 (§5.1)

## Appendix B — Evidence index

| Claim | Evidence |
|---|---|
| No backend / no persistence | `docs/audits/PROJECT_AUDIT_REPORT.md` §1.1; grep for `fetch/axios/localStorage` in `src/` returns nothing |
| 7 statuses declared, only 5 represented | `src/types/erp.ts:4` vs `:52-68` |
| `expired` never supplied to availability formula | `src/services/inventoryService.ts:12,18` — no caller passes `expired` |
| Negative clamping (FIND-C-04) | `ErpContext.tsx:1412,1517,1887` (audit §1.3) |
| Polymorphic references | `src/types/erp.ts:96` `referenceDocType`, `:505` (RolePermission), plan §3 `Reservation.ownerRefType` |
| No authentication | `TopBar.tsx:294-319` persona switcher; `ErpContext.tsx:319` pre-set user; `ErpContext.tsx:2457` tempPassword discarded |
| Permissions never enforced | `UsersApprovalsPage.tsx` edits matrix; no page checks it (audit §6.3) |
| Approval limits ignored | `approvePurchaseOrder` (`ErpContext.tsx:1957`) |
| WORM claim is false in-memory | audit FIND-H-05; `AuditTrailPage.tsx` "WORM Protected" badge |
| Self-attesting roadmap | `ImplementationRoadmapPage.tsx` "11/11 Passed" (audit screen #13) |
| Kiosk false success | `ShopFloorKioskPage.tsx` ignores `{success,message}` (subagent audit) |
| Formula engine is tested and reusable | `src/services/formulaEngine.test.ts` (8 tests), audit §8 |
| PRD volume/performance targets | [`../reference/Factory_ERP_Manufacturing_PRD_v1.0.md`](../reference/Factory_ERP_Manufacturing_PRD_v1.0.md) §10 |
| 10-day vs 7-11 week schedule | proposal §7 vs plan §10 |
| Zip export is byte-identical duplicate | hash comparison: 71/71 files identical (§8 of `docs/DIRECTORY_ORGANIZATION_REPORT.md`) |

*End of review. This document corrects and validates the plan; it does not implement it. B0 must not begin during this review task.*
