# PROJECT AUDIT REPORT — Factory ERP & Manufacturing Management System

**Document ID:** FEMS-AUDIT-BACKEND-001
**Audit date:** 31 October 2026
**Auditor:** Senior Software Architect / ERP-MES Business Analyst / Full-Stack Engineer / Database Architect / QA Engineer
**Audit type:** Pre-backend implementation baseline (read-only audit)
**Scope authority:** [`../reference/Factory_ERP_Manufacturing_PRD_v1.0.md`](../reference/Factory_ERP_Manufacturing_PRD_v1.0.md) (FEMS-PRD-001) + [`../reference/smart_lab_solutions_implementation_proposal.md`](../reference/smart_lab_solutions_implementation_proposal.md)

> **One-line verdict:** This is a visually complete, well-architected, single-user React SPA prototype whose *entire* state is held in React memory. There is **no backend, no database, no persistence, and no real authentication**. Every rule of system-wide correctness (atomicity, concurrency, duplicate protection, server-side authorization) is currently unenforceable, because there is no server on which to enforce it.

---

## 1. Executive summary

### 1.1 What was found

The repository contains a Google AI Studio export of a factory ERP/MES **frontend prototype** built with React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4. It implements 28 routes covering all 20 PRD modules plus a Smart-Lab-Solutions "Phase 1" inventory set, driven by a single 3,498-line React Context (`src/context/ErpContext.tsx`) that mutates ~25 in-memory entity collections seeded from a 2,661-line mock dataset (`src/data/initialData.ts`).

Key facts, each verified against source:

| Fact | Evidence |
|---|---|
| No backend server exists | No `listen(`/`createServer` anywhere in `src/`; `express` (v4.21.2) is declared in `package.json` but imported nowhere; `package.json clean` script deletes `server.js` |
| No database, no ORM, no migrations, no SQL of any kind | No schema, config or migration files in the project |
| No persistence: a reload resets the entire ERP | Zero `localStorage`/`sessionStorage`/`IndexedDB`/`fetch`/`axios` calls in `src/` |
| No authentication & no authorization | No login flow, no tokens, no route guards; "current user" is a stateful persona switcher (`setCurrentUser`) in TopBar/Users page; passwords are never stored (a `tempPassword` parameter is accepted and discarded — `ErpContext.tsx:2457`) |
| No AI integration despite `@google/genai` dependency | Zero imports of `@google/genai` in `src/`; `.env.example` expects `GEMINI_API_KEY` that no code reads |
| No HTTP client or API abstraction | No `fetch`/`axios`/TanStack Query; pages call `useErp()` handlers directly |
| Business logic engines are real, pure and unit-tested | `formulaEngine.ts`, `mrpEngine.ts`, `traceabilityEngine.ts`, `inventoryService.ts`, plus `formulaEngine.test.ts` (8 acceptance tests) |
| Mock acceptance suite is superficial | `inventoryAcceptance.test.ts` verifies arithmetic on hardcoded sample numbers, not the actual context handlers |

### 1.2 Functional posture

- **Frontend design/interactivity:** largely complete. Nearly every module now exposes working create/approve/issue/dispatch mutations into in-memory state (a February audit's read-only modules — Sales, Maintenance, Warehouse, Settings, Users — were since wired up; verification details in §5).
- **Backend-relevant functionality:** **0%.** No multi-user capability, no persistence, no concurrency control, no idempotency, no server-side validation or authorization. A single browser tab is the only "deployment" that works.
- **Production readiness:** suitable as a design baseline and calculation reference — not as a product.

### 1.3 Highest-priority findings

| ID | Severity | Finding |
|---|---|---|
| FIND-C-01 | **Critical** | No persistence or backend: all ~25 ERP entities vanish on reload; concurrent users impossible |
| FIND-C-02 | **Critical** | No real authentication/authorization: persona switching masquerades as login; no password storage; no route guards; no server-side permission checks (PRD NFR-001/IAM-001 unmet) |
| FIND-C-03 | **Critical** | Transaction writes are non-atomic and non-idempotent: e.g. `recordGoodsReceipt`, `approvePurchaseOrder`, `recordProductionOutput` perform multiple `setState` calls (movement + balance + order) with no transaction, no duplicate-submission guard, and no rollback on partial failure (PRD INV-011/INV-012/BR-003/BR-013 unmet) |
| FIND-C-04 | **Critical** | Stock-balance updates diverge from the movement ledger in edge cases: e.g. negative adjustments are silently clamped with `Math.max(0, ...)` (ErpContext.tsx:1414) instead of failing per negative-stock policy (PRD INV-006/BR-002); adjustments match balances on warehouse+lot but ignore `locationId` |
| FIND-H-01 | High | Ledger–balance drift risk: dispatch, transfers and adjustments hardcode GIDs/locations; `dispatchSalesOrder` always posts to `WH-FG-01`/`LOC-FG-01` regardless of the SO's source warehouse and does not verify that shipped qty ≤ reservation |
| FIND-H-02 | High | `recordProductionOutput` "reconciles" consumption with a **computed** completion fraction (backflush-style estimate), not physically recorded consumption — acceptable per PRD SFE-010 only if labeled backflush and reconciled; currently neither flagged nor reconciled against actuals |
| FIND-H-03 | High | No duplicate-prevention on any posting: number sequences derived from array lengths (e.g. `DSP-2026-${dispatches.length + 46}`) collide and double-submits double-post |
| FIND-H-04 | High | TypeScript `strict` mode disabled in `tsconfig.json` — the ~33.5k-line codebase is compiled loose |
| FIND-H-05 | High | Audit log claims "WORM protected" in the UI but is an in-memory array, user-actable, and reset on reload (false security claim in the UI) |

### 1.4 Document-hierarchy findings

1. **PRD (FEMS-PRD-001, v1.0):** full multi-year, 5-phase ERP/MES vision with 20 modules and 5 delivery phases. Found in `.md`, `.docx`, `.pdf` (all present).
2. **Proposal (Smart Lab Solutions):** a **10-day, Phase 1, inventory-only** implementation for a soap factory, explicitly excluding full ERP, production planning, formulation management, purchasing beyond receiving, sales beyond dispatch workflows, advanced accounting, and unassessed integrations. Found in `.md` (plus `SMART LAB SOLUTIONS inventory management.docx/pdf`, which appear to be renditions of the same proposal).
3. **`FEATURES.md` / `FEATURES_One_Week_Finalization_Plan.md`:** **not found anywhere in the project.** Reported as mandated; nothing was substituted for them.
4. **Conflict to resolve (not silently resolved):** the PRD's Phase 1 (foundation: IAM + master data + inventory + audit) and the proposal's Phase 1 (inventory-only, Days 1–10) **differ materially in scope**. The frontend was built to the PRD's full 20-module vision while the deliverable contract appears to be the proposal's inventory scope. This mismatch must be resolved by the client before backend scope lock (**see open question Q-1**).
5. Prior internal audit exists at [`../archive/historical-audits/factory_erp_current_progress_audit.md`](../archive/historical-audits/factory_erp_current_progress_audit.md) (2026-10-13). It is **stale**: several of its open defects (sales module read-only, maintenance `alert()` placeholder) have since been fixed; its module statuses are superseded by this report.

---

## 2. Project structure and technology stack

### 2.1 Stack (verified from source, not assumed)

| Layer | Technology | Version | Evidence |
|---|---|---|---|
| UI framework | React | 19.0.1 | `package.json` |
| Language | TypeScript | ^7.0.2 (`strict` **off**) | `tsconfig.json` |
| Bundler / dev server | Vite (+ `@vitejs/plugin-react`) | 8.3.x | `vite.config.ts` |
| CSS | Tailwind CSS v4 (via `@tailwindcss/vite`) | 4.3.3 | `vite.config.ts`, `index.css` |
| Routing | react-router-dom | 7.18.4 | `src/app/router.tsx` |
| Charts | recharts | 3.10.1 | package.json |
| Icons / animation | lucide-react; motion | 0.546.0 / 12.23.24 | package.json |
| Documents | jspdf, jspdf-autotable, xlsx | — | `src/services/exportService.ts` |
| Dates | date-fns | 4.4.0 | package.json |
| Package manager | bun (bun.lock present) / npm scripts | — | `bun.lock` |
| Runtime for tests | tsx (no test runner framework) | 4.21.0 | `package.json` scripts |
| Declared but **unused** | express, dotenv, @google/genai, @types/express | — | no imports found in `src/` |

**No backend framework, ORM, database driver, auth library, or HTTP client is installed.**

### 2.2 Project layout

```
.
├── Factory_ERP_Manufacturing_PRD_v1.0.{md,docx,pdf}   # mandatory doc #1
├── smart_lab_solutions_implementation_proposal.md     # mandatory doc #2
├── SMART LAB SOLUTIONS inventory management.{docx,pdf}# renditions of doc #2
├── WORKFLOW_MANUAL.md                                 # in-code operations manual (claims code audit)
├── docs/factory_erp_current_progress_audit.md         # prior internal audit (stale)
├── factory-erp-&-manufacturing-management-system.zip  # AI Studio export archive (unreferenced duplicate)
├── index.html, vite.config.ts, tsconfig.json, package.json, bun.lock, metadata.json, .env.example
└── src/
    ├── main.tsx                 # entry: <ErpProvider><App/></ErpProvider>
    ├── App.tsx                  # RouterProvider wrapper
    ├── app/router.tsx           # 28 routes (createBrowserRouter), wildcard → /, NO guards
    ├── index.css                # Tailwind v4 entry
    ├── context/ErpContext.tsx   # 3,498 lines: all state + ~40 mutation handlers
    ├── data/initialData.ts      # 2,661 lines: mock seed data for every entity
    ├── types/erp.ts             # 644 lines: canonical domain types (excellent)
    ├── services/                # pure logic: formulaEngine, mrpEngine, traceabilityEngine,
    │                            # inventoryService, exportService + 2 *.test.ts
    ├── components/layout/       # AppShell, Sidebar, TopBar, GlobalSearchModal, QuickCreateModal
    ├── components/shared/       # Confirm/Export/Barcode modals, KpiCard, StatusBadge, DemoBanner
    ├── features/<module>/       # 28 feature pages (dashboards, inventory, production, ...)
    └── utils/                   # currency (ETB "br"), exportEvents
```

> **Post-audit reorganization note (documentation only):** the documentation files shown at the top of this tree have since been moved under `docs/` — mandatory doc #1/#2 now live in `docs/reference/` (with `.docx`/`.pdf` renditions in `docs/reference/originals/`), `WORKFLOW_MANUAL.md` in `docs/operations/`, the prior internal audit in `docs/archive/historical-audits/`, and the export zip in `docs/archive/original-exports/`. See [`../README.md`](../README.md) for the current documentation index. **No source file listed below this note was moved, renamed, or modified by the reorganization.** The tree above is preserved as the structure observed at audit time.

### 2.3 Build/run/test scripts (non-verified execution)

| Script | Command | Status in this audit |
|---|---|---|
| `dev` | `vite --port=3000 --host=0.0.0.0` | Not run (deps not installed) |
| `build` | `vite build` | Not run (deps not installed) |
| `lint` | `tsc --noEmit` | Not run (deps not installed) |
| `test` | `tsx src/services/formulaEngine.test.ts && tsx src/services/inventoryAcceptance.test.ts` | Not run (deps not installed) |

> **Verification limitation:** `node_modules/` is absent and audit rules prohibit installing/altering dependencies, so no compile/test execution could be performed in this audit. All findings are from static code inspection. The prior in-repo audit (2026-10-13) recorded `tsc` and 8/8 engine tests passing at that time; the code has changed since.

### 2.4 Architecture overview (current)

```
Browser (single tab)
 └─ React 19 SPA (Vite)
     ├─ main.tsx → ErpProvider (ErpContext) → App → RouterProvider (react-router v7)
     ├─ 28 feature pages: read state via useErp(); mutate via context handlers
     ├─ pure engines: formulaEngine / mrpEngine / traceabilityEngine / inventoryService
     └─ exportService → client-side PDF (jspdf) / Excel (xlsx)
 State: ~25 useState collections seeded from initialData.ts (in-memory only)
 Communication: synchronous function calls within one JS context. No network at all.
```

Consequences:

- Module modules "communicate" through shared context state, which is good for this prototype and maps cleanly to future service layering.
- All entity IDs are string literals (`MOV-…`, `BAL-…`, `POC-…`), often generated from `Date.now()`/array lengths — acceptable for mock screens, unsafe as persistent keys.
- The single 3,498-line context causes whole-app re-renders per mutation and concentrates all business rules in one file.

---

## 3. Data model and business-logic assessment (evidence basis for blueprint)

`src/types/erp.ts` is the strongest asset in the codebase and aligns closely with PRD §7 entity groups:

| PRD entity group | Type(s) present | Quality notes |
|---|---|---|
| Organization | `Warehouse`, `WarehouseLocation`, factories (seed) | Multi-warehouse with quarantine type + `isQuarantineArea` |
| Inventory | `InventoryBalance`, `StockMovement`, `MovementType` (12 types incl. reversal) | Ledger-first design; movement carries doc ref + actor + cost |
| Items | `ItemMaster` (+ conversions, concentration, density, MOQ, reorder, lifecycle) | Full MD-001…MD-009 field coverage for prototype |
| Purchasing | `Supplier`, `PurchaseOrder`, `PurchaseOrderLine`, `GoodsReceiptNote` | PO approval + GRN posting flows exist |
| Manufacturing definition | `Formula` (+ lines, packagingLines, stages, tolerance, yield) | FBE-aligned scaling engine |
| Planning/execution | `ProductionOrder`, `ProductionOrderComponent`, `ProductionOperation` | Explodes formula → components; reservation → issue → output |
| Quality/loss | `QualityInspection`, `NonConformanceRecord`, `ScrapWasteRecord`, `ReworkOrder` | Quarantine lock on QC failure |
| Traceability | engine over movements/lots/dispatches (`traceabilityEngine.ts`) | Bidirectional genealogy + recall containment |
| Sales | `Customer`, `SalesOrder`, `CustomerDispatch` | Full in-memory order→allocate→dispatch flow exists |
| Maintenance | `Equipment`, `MaintenanceWorkOrder` | Scheduling + spare-parts context fields |
| Admin/IAM | `UserAccount`, `RoleDefinition`, `RolePermission`, `ModuleManagerAssignment`, `AuditLogEntry`, `CompanySettings`, `DocumentNumberingSequence`, `SystemNotification` | Frontend-only RBAC matrices |

**Pragmatic gaps between types and PRD invariants:**

- **Version lock (BR-006):** `ProductionOrder` stores `formulaVersion` as a string; the `Formula` version history/supersede chain and a locked snapshot of the definition are not modeled — approved-version drift is possible in a mutable store.
- **Valuation layers (CST-001):** no FIFO/w_avg cost layers; every movement carries a point-in-time `costPerUnit` from `item.standardCost`.
- **Serial tracking, stocktook count sheets, period close:** not modeled.
- **Multi-tenant/company model:** `CompanySettings` is a single-company singleton.

---

## 4. Requirements coverage matrix (PRD + proposal)

Statuses: **I&V** implemented in-memory and verified by code+tests · **UI-only** screen exists, no durable backend function · **Partial** some logic exists · **Missing** none found · **Future** outside the agreed current (proposal) scope. Backend functionality is the deciding criterion — *nothing* can be "implemented and verified" at system level, because no server exists. "I&V" therefore means *prototype-verified logic prepared for backend port*.

### 4.1 PRD 20 modules

| PRD § / Module | Claim in README | Actual status | Key gaps |
|---|---|---|---|
| 5.1 Dashboard | ✅ Complete | **Partial (UI-only)** | Role-aware? No role filtering. DASH-004 period selector doesn't filter. `productionComparisonData` hardcoded (DashboardPage:210). Drill-through DASH-007 partial. |
| 5.2 Master data | ✅ Complete | **Partial** | createItem/updateItem mutations exist + forms wired; import/export CSV template machinery (MD-010) missing; substitute governance (MD-008) partial |
| 5.3 Inventory ledger | ✅ Complete | **Partial (best of the app)** | Ledger-first flows real; negative-stock rule silently clamps (FIND-C-04); no stocktake sheet workflow beyond single cycle-count posting; no reservation release tracking per demand; valuation snapshots (INV-010) absent |
| 5.4 Warehouse | ✅ Complete | **Partial** | createWarehouse/createLocation exist; directed put-away/picking (WH-004), barcode scanning validation (WH-006), print labels real (WH-007 mock preview) |
| 5.5 Purchasing | ✅ Complete | **Partial** | PO create/approve/cancel + multi-line POs + GRN posting exist; RFQ/quotes (PUR-003), landed costs (PUR-008), tolerances (PUR-006) missing |
| 5.6 BOM/Formulas | ✅ Complete | **Partial (engine is strongest)** | Scaling/yield/concentration/explode real + tested; revision drafting, comparison, ECO approval (ENG-005/011), stage loss rules (FBE-004) missing; density conversions read from item master only partially (hardcoded ternaries persist) |
| 5.7 MRP | ✅ Complete | **Partial** | Netting engine w/ open-PO offset, MOQ, lead time real; CTP/finite capacity (MRP-007/012), calendars (MRP-006), multi-factory (MRP-014) missing |
| 5.8 Production execution | ✅ Complete | **Partial (operationally complete in prototype)** | Draft→approve→release→reserve→issue→return→operate→output→close machine exists; backflush vs actual (SFE-010) unresolved (FIND-H-02); SFE-012 close-order reconciliation partial |
| 5.9 Quality | ✅ Complete | **Partial** | Incoming/in-process inspection, quarantine lock, NCR creation, CoA viewer real; sampling rules (QMS-002), stability, CAPA lifecycle partial; `WEEKLY_DEFECT_DATA` hardcoded (QualityPage:60) |
| 5.10 Waste/scrap/yield | ✅ Complete | **Partial** | logScrapWasteRecord/createReworkOrder now exist and wire to page; WST-007 double-count prevention logic thin; static summary cards remain |
| 5.11 Traceability | ✅ Complete | **Partial** | Bidirectional trace + recall containment real; recall case records/customer letters (TRC-007) missing |
| 5.12 Sales & dispatch | ✅ Complete | **Partial** | createSalesOrder/allocate/dispatch now exist; SLS-003 availability check is partial (uses usable only, no incoming SC-003 consideration per line); returns (SLS-008) movement type exists but no workflow; invoicing integration n/a |
| 5.13 Costing | ✅ Complete | **Partial** | Unit-cost calculator (1,464 lines) + standard-cost save real; FIFO layers (CST-001), landed cost (CST-007), period control (CST-008), GL export hardcoded (`journalEntries`, CostingPage:33) |
| 5.14 Maintenance | ✅ Complete | **Partial** | scheduleMaintenanceOrder/complete/log breakdown now exist; MTBF/MTTR reporting (MNT-007) partial; OEE inputs present |
| 5.15 Reports | ✅ Complete | **Partial (client-only)** | 4 report domains + real PDF/XLSX export; server-authoritative reconciliation (RPT-010) impossible; saved filters/scheduled reports (RPT-008) missing |
| 5.16 IAM | ✅ Complete | **UI-only** | Users/roles/approvals/persona switching UI-complete; no auth, no login, no password storage, no server enforcement (FIND-C-02) |
| 5.17 Notifications | ✅ Complete | **Partial** | In-app notifications generated by actions, read/unread works; email/SMS (WFA-003), rules engine, delivery records (WFA-006) missing |
| 5.18 Admin/CFG | ✅ Complete | **Partial** | Company settings + numbering sequence update handlers exist with forms; per-user/role config-change audit partial; no localization layer (CFG-003) |
| 5.19 UX | — | **Partial** | Kiosk touch mode real (output + operations work); Quick QC persists via recordBatchInspection now; barcode scanner is manual-entry simulation; nothing offline |
| 5.20 NFR | — | **Missing (structural)** | None of NFR-001…NFR-012 can hold client-side; drives the entire backend plan |

### 4.2 Proposal (Smart Lab Solutions) acceptance-critical items

| Proposal § | Status | Evidence |
|---|---|---|
| 3.1 Item management | UI-only | Screens + mutations, no persistence |
| 3.2 Warehouse/location | UI-only | Real create flows, no persistence |
| 3.3 Goods receiving | UI-only | GRN modal posts balances + movement + PO line updates; quarantine routing works in memory |
| 3.4 Stock status/availability | Partial | `calculateAvailableStock` implements proposal §3.4 formula exactly; but status transitions beyond quarantine not controlled per workflow |
| 3.5 Transfers | UI-only | Direct + in-transit two-step flows implemented |
| 3.6 Adjustments & reconciliation | Partial | Adjustment + cycle count variance posting exist; approval-threshold controls (§3.6 authorization) absent |
| 3.7 Production issues/returns | UI-only | Issue-lot eligibility checks real (`isLotEligibleForIssue`); returns implemented |
| 3.8 Finished goods | UI-only | FG receipt via production output + FG receipts page |
| 3.9 Batch/lot/expiry | Partial | Lot records + FEFO ordering page; expiry blocking on issue only |
| 3.10 Reporting | Partial | Real client-side exports; report totals not reconciled to a durable ledger (impossible client-side) |
| 4.2 Stock integrity (duplicate-submission etc.) | **Missing** | No idempotency anywhere (proposal §4.2 explicitly requires duplicate-submission protection) |
| 4.3 Access/audit | **Missing** | Frontend-only audit log; no permissions model |
| 5 HCM integration | **Not integrated (as designed)** | HCM Integration Hub page is an informational architecture/roster view only; no HCM APIs contacted. Concords with proposal §5.2 — correct, not a defect |

### 4.3 Explicitly out-of-scope items (do NOT treat as defects)

Per proposal §10: full ERP; HCM/payroll rebuild; payroll-to-inventory costing; full MRP/ scheduling; formulation management; full purchasing/sales; GL/accounting postings; unassessed integrations; data migration. Per PRD Phases 4–5: dispatch optimization, hardware connectors, offline mode, forecasting, multi-site. These are captured as **future** in the coverage table and the plan.

---

## 5. Screen and component inventory

28 routes (`src/app/router.tsx`), all under `AppShell` (Sidebar + TopBar + GlobalSearch + Barcode + QuickCreate + GlobalExport + DemoBanner). The `DemoBanner` correctly labels the app as demo data. Mutation wiring verified by static scan (§4 of evidence list). Data source is uniformly `ErpContext` in-memory state; "API integration point" column identifies the natural future endpoint.

| # | Module | Screen (route) | Key components | Business purpose | Mutations wired | Data source | Functional status | Backend dependency / API point | Audit findings |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Dashboard | `/` | KPI cards, recharts, stock-state cards, alerts lists | Factory cockpit; PRD DASH-001…007 | nav to modules; metric drill partial | Context (mock seed) | UI-only | `GET /dashboards/*` aggregations | Period filter decorative; `productionComparisonData` hardcoded; no role scoping |
| 2 | Inventory | `/inventory` | Tabs (SKU/balances/ledger/stock card), adjustment modal, transfer modal | Core ledger + stock card; INV-003/013 | createStockAdjustment, createStockTransfer | Context | Prototype-complete | `POST /inventory/{adjustments,transfers}`, `GET /stock-cards` | Negative adjustment silently clamped (FIND-C-04); adjustment matches warehouse+lot, ignores locationId; no approval threshold |
| 3 | Goods receiving | `/receiving` | Receipt ledger table, GRN modal (item, qty, warehouse/location, PO ref, lot/expiry, QC flag) | Proposal §3.3 receiving; PUR-006/007 adjacent | recordGoodsReceipt | Context | UI-only (prototype-real) | `POST /grns` (+ `POST /grns/{id}/post`) | Does not verify PO line over-delivery tolerance; supplier linkage optional (per proposal "where available") — OK |
| 4 | Warehouses | `/warehouses` | Warehouse cards, bin hierarchy view, picking simulation, GS1-128 label preview | WH-001…007 | createWarehouse, createLocation | Context | Partial | `POST /warehouses|locations`, `GET /bins` | No bin capacity enforcement (maxWeightKg display only); label printing = simulated |
| 5 | Transfers | `/transfers` | Transfer form + in-transit pipeline table | Proposal §3.5; WH-003/005 | createStockTransfer, completeInTransitTransfer | Context | Prototype-complete | `POST /transfers`, `POST /transfers/{id}/complete` | Solid two-step in-transit logic; no partial receipt (WH-003 discrepancy handling) |
| 6 | Reconciliation | `/reconciliation` | Adjustment form, cycle-count form, reversal tool | Proposal §3.6; INV-004/005 | createStockAdjustment, postCycleCountVariance, reverseStockMovement | Context | Prototype-complete | `POST /counts`, `POST /movements/{id}/reversal` | Reversal is linked/traceable (good); no count-sheet multi-line capture; approval gates absent |
| 7 | Production issues/returns | `/material-issues` | Issue modal (lot pick w/ eligibility), issue-all, return form | Proposal §3.7; SFE-003/004 | issueComponentMaterial, issueAllEligibleComponents, recordMaterialReturn | Context | Prototype-complete | `POST /work-orders/{id}/issues|returns` | Eligibility excludes quarantine/blocked/expired (matches BR-005); reserved decrement logic implicit |
| 8 | FG receipts | `/fg-receipts` | FG receipts ledger + completion modal | Proposal §3.8; SFE-008/011 | recordProductionOutput | Context | UI-only | `POST /work-orders/{id}/outputs` | Reuses production completion; consumption is estimated (FIND-H-02) |
| 9 | Batch & expiry | `/batch-tracking` | FEFO table, expiry badges | TRC-006; proposal §3.9 | none (read) | Context | Partial | `GET /lots?expiring=` | Expiry enforced at issue (good); no expiry status job transitions |
| 10 | Master data | `/master-data` | Tabs by item type, search, spec drawer, item forms | MD-001…009 | createItem, updateItem | Context | Partial | `GET/POST/PATCH /items` | No import/export templates; duplicates prevented informally |
| 11 | Reports | `/reports` | Report domain tabs, table, export modal | RPT-001…010 | export via exportService | Context | Partial | `GET /reports/*` | Real client-side PDF/XLSX (legit UI capability); totals not ledger-reconciled |
| 12 | HCM integration | `/hcm-integration` | Architecture diagram, roster filter, dept cost centers, principles tabs | Proposal §5 — relation to existing HCM/payroll | none | Context (mock roster) | Mock-only | `GET /hcm/*` (requires assessment) | Correctly non-integrated; roster/departments are seeded mock data |
| 13 | Roadmap | `/proposal-roadmap` | 10-day plan cards + demo action shortcuts | Project plan presentation | calls demo shortcuts | static | Mock-only | n/a | Informational; useful for client walkthrough |
| 14 | Kiosk | `/kiosk` | Touch buttons, line control, output modal, barcode modal | UX-002/004; shop-floor terminal | recordProductionOutput, updateOperationStatus | Context | Partial | `POST /work-orders/{id}/outputs`, scanner API | Operator identity is persona (not authenticated!); Quick QC records via inspect modal |
| 15 | Procurement | `/procurement` | PO table w/ approval, PO builder modal, GRN posting, suppliers | PUR-001…010 | createPurchaseOrder, approvePurchaseOrder, cancelPurchaseOrder, postGrnToInventory | Context | Prototype-complete | `/pos`, `/grns` | Approval thresholds not enforced (PUR-005); no 3-way match |
| 16 | Formulas | `/formulas` | Version cards, scaling calculator, tolerance table, create-draft modal; CreateFormulaModal | FBE engine UI; ENG-003…006 | createFormulaDraft, updateFormula, approveFormula, createDraftProductionOrder | Context | Engine-complete | `/formulas`, `POST /production-orders` | Draft approval trust model = click; formula version-lock on release not snapshotted (BR-006 gap) |
| 17 | Planning/MRP | `/planning` (+`/mrp` alias) | MRP suggestion table (pegged orders, netting), bulk PO creation, what-if panel | MRP-004/005/009/013; FBE-009/011 | createBulkReplenishmentOrders | Context | Engine-complete | `POST /mrp/runs`, `POST /pos` | Suggested POs auto-create POs (MRP-010 approval nuance); no capacity dimension |
| 18 | Production | `/production` | Order list, job traveler, reserve/issue/output modals, VisualProductionScheduler (Gantt+Kanban) | SFE-001…012 | all lifecycle handlers | Context | Prototype-complete | `/production-orders`, ops endpoints | Strongest module; still in-memory; consumption estimate issue |
| 19 | Quality | `/quality` | Inspection queue, inspection modal w/ tolerances, NCR form, CoA drawer | QMS-002…009 | recordInspectionResult, recordBatchInspection, logNonConformance | Context | Prototype-complete | `/inspections`, `/ncrs` | `WEEKLY_DEFECT_DATA` static; disposition matrix (QMS-005) partial |
| 20 | Waste & yield | `/waste` | KPI cards, waste log, scrap modal, rework orders | WST-001…007 | logScrapWasteRecord, createReworkOrder, updateReworkOrderStatus | Context | Partial | `/waste-records`, `/rework-orders` | Summary cards still partly static; no auto-derivation from output scrap |
| 21 | Traceability | `/traceability` | Genealogy tree, recall simulator, containment action | TRC-003…007 | containment (sets quarantine) | Context + traceabilityEngine | Prototype-complete | `GET /trace/{lot}`, `POST /recalls` | String-lot matching across seeded datasets; recall case records missing |
| 22 | Sales | `/sales` | SO table, SO builder, allocation + dispatch modals, customers, dispatches | SLS-001…008 | createSalesOrder, allocateSalesOrderStock, dispatchSalesOrder | Context | Prototype-complete | `/sales-orders`, `/dispatches` | Dispatch hardcodes FG warehouse (FIND-H-01); no returns workflow; credit checks (SLS-001) mock |
| 23 | Costing | `/costing` | Cost calculator (big), variance tab, GL export tab, standard-cost save | CST-001…011 | updateItem (standard cost) | Context + local params | Partial | `/costing/*`, `/gl-exports` | `journalEntries` hardcoded; no valuation layers |
| 24 | Maintenance | `/maintenance` | Equipment cards w/ OEE, order table, scheduling modal, breakdown log | MNT-001…007 | scheduleMaintenanceOrder, completeMaintenanceOrder, logEquipmentBreakdown | Context | Prototype-complete | `/maintenance-orders` | Spare parts reservation from stock not implemented (MNT-005) |
| 25 | Users & approvals | `/users` | User CRUD, role permission matrix, module access, approvals inbox, password modal, persona switch | IAM-001…009 | createUser, updateUser*, toggleUserStatus, updateRolePermissions, createRole, updateModuleManager | Context | UI-only | `/auth`, `/users`, `/roles` | No login; "password reset" discards password value (findings above); approvals lack thresholds & SoD enforcement |
| 26 | Audit trail | `/audit` | Filter + search table, export | IAM-006/007 | none (read) | Context | Mock-only | `GET /audit-trail` | "WORM Protected" claim is false in current implementation (FIND-H-05) |
| 27 | Notifications | `/notifications` | Severity filter, unread counts, deep links | WFA-001/002 | mark read, add (internal) | Context | Partial | `GET /notifications`, WS/SSE | No external channel; in-memory |
| 28 | Settings | `/settings` | Company profile, numbering sequences, architecture doc tab | CFG-001/002 | updateCompanySettings, updateNumberingSequence | Context | Partial | `/settings`, `/numberings` | Plant/factory create not implemented |

Shared components: `DemoBanner` (demo disclosure — accurate), `ConfirmationModal` (used for irreversible actions — good UX), `BarcodeModal` (manual/pseudo-scan), `ExportModal`/`GlobalExportModal` (PDF/XLSX), `QuickCreateModal` (contextual creation hub), `KpiCard`, `StatusBadge`, `GlobalSearchModal` (navigation).

### 5.1 Cross-cutting frontend functionality issues

1. **No loading/empty-state standardization.** Because all data is synchronous, no page has ever needed a loading state; async backend integration will surface this gap across all pages.
2. **Validation is ad-hoc.** Forms rely on `required` attributes plus handler-side guards (e.g. grants like `quantityToIssue > 0`, observed in handlers). No schema validation (Zod/Yup) anywhere.
3. **Error feedback is via `addNotification`/alerts**, with success/failure result objects — serviceable, uneven.
4. **Number generation is array-length based** (`DSP-2026-${dispatches.length + 46}`, `USR-${10+allUsers.length}`) — will fail as real sequences (collision/reuse).
5. **Timezone/date handling naive:** `new Date().toISOString().split('T')[0]` used for "today" comparisons in expiry logic — correct only for UTC.
6. **Every tab/panel renders from one context** — fine, but backend caching layers must preserve the single coherent-state UX without 20 modules refetching independently all the time.

---

## 6. Backend readiness assessment

### 6.1 Database readiness

- **Existing DB config:** none.
- **Schemas/migrations:** none.
- **Entity relationships:** implied in `erp.ts` + context; not enforced anywhere.
- **Keys/uniqueness/indexing/soft-delete/reconciliation:** none.
- **What exists:** an unusually complete conceptual model — `types/erp.ts` maps near 1:1 onto relational tables and has been declared "aligned 1:1 with PostgreSQL" by the README. The backend can inherit field names to minimize frontend churn.

### 6.2 API readiness

- **Existing API clients:** none. No fetch layer at all.
- **Required connections:** every page. The context handler signatures (§2.2) define the *exact* functional API surface the frontend needs — a strong basis for endpoint design (visible in [`../architecture/BACKEND_IMPLEMENTATION_PLAN.md`](../architecture/BACKEND_IMPLEMENTATION_PLAN.md) §5).

### 6.3 Authentication & authorization

| Capability | Status |
|---|---|
| Login/logout | **Missing** (no login screen; persona switcher instead) |
| Session/token mgmt | Missing |
| User mgmt | Frontend-only |
| RBAC | Matrices exist in UI; no enforcement anywhere |
| Protected routes | None |
| API-level authorization | n/a (no API) |
| Password security | Passwords never stored; `tempPassword` discarded |
| Account status | `status` toggled in memory only |
| MFA | Missing (PRD IAM-008) |
| Separation of duties | Missing (PRD IAM-005, AT-013) |

### 6.4 Business logic & transaction integrity

Implemented in the prototype and **must be rebuilt server-side** (these handlers are the specification):

- Ledger-first postings: relocation, transfer (incl. two-step in-transit), adjustment (+/−), issue/return, output, scrap, dispatch, reversal — all movement types enumerated and used consistently.
- `isLotEligibleForIssue` enforces BR-005 at issue time.
- `calculateAvailableStock` implements proposal §3.4 exactly (including clamping ≥ 0).
- Approval chain semantics on formulas (release requires `approved`), POs, WOs.

**Structural gaps that only a backend can close** (per PRD §8 / proposal §4.2): atomicity across writes (BR-003), concurrency (INV-011), idempotency keys (INV-012/BR-013), negative-stock failing policy (INV-006), reservation integrity vs simultaneous demand (BR-004), server authorization (NFR-001), durable WORM audit (IAM-007), versioned formula lock (BR-006), duplicate-submission protection.

### 6.5 Integration readiness

- **HCM/payroll (Smart Lab Solutions):** not integrated — *by design* in this phase (proposal §5.2: "no specific data exchange is assumed"; "interfaces to be confirmed"). The HCM page is informational only. **Status: requires technical assessment.** Needed before any interface: HCM system vendor/version, available APIs/DB interfaces (read-only?), employee/department master fields, SSO capability, network connectivity/access permissions, agreed data sets (worker → operator auth, dept → cost center), duplicate-posting rules for inbound references. Do not assume readiness.
- **Other integrations (GL, e-mail/SMS, barcode hardware, IoT):** none exist; PRD places most in later phases.

---

## 7. Code quality, security and performance findings

### 7.1 Code quality

| ID | Severity | Finding |
|---|---|---|
| FIND-M-01 | Medium | `ErpContext.tsx` is 3,498 lines mixing entities, business rules, notifications and audit — separation of concerns suffers; needs service-layer extraction during backend port |
| FIND-M-02 | Medium | Hardcoded analytics datasets remain: DashboardPage:210, QualityPage:60, CostingPage:33 (defective for reconciliation RPT-010) |
| FIND-M-03 | Medium | Hardcoded conversion ternaries by product name (`code.includes('SOAP') ? ...`) survive in FormulasPage; FBE-005 requires conversion definitions |
| FIND-M-04 | Medium | Inconsistent ID/time generation patterns across handlers (Date.now().slice vs array length); no central sequence/mint function |
| FIND-M-05 | Medium | Number-precision handling is inconsistent (`toFixed` at various stages vs raw) — FBE-007 rounding policy not systematically applied |
| FIND-L-01 | Low | `strict` off (also FIND-H-04), `noEmit` TS lint is the only check; no ESLint, no Prettier config |
| FIND-L-02 | Low | Two navigation-adjacent duplicates: `/mrp` → same PlanningPage instance; roadmaps duplicated between page and docs |
| FIND-L-03 | Low | Unused code paths: `jest`-less test scripts; `bun.lock` with npm scripts; `factory-erp...zip` archive duplicate of app files |

### 7.2 Security

| ID | Severity | Finding |
|---|---|---|
| FIND-C-02 | Critical | Simulated security surface: no login, no tokens, no password storage, no protected routes, no server-side authorization |
| FIND-M-06 | Medium | Default temp password `Aster@2026` hardcoded in UI state default (UsersApprovalsPage:127). It is never stored, but it publishes an expected credential and must not leak into a real deployment |
| FIND-M-07 | Medium | No secret management for the AI-studio env (`GEMINI_API_KEY` template in `.env.example`; unused — low risk today), but a CI/deploy pipeline must not carry the template values |
| FIND-L-04 | Low | No upload handling; no injection surface client-side; export logic is client-only (no server file exposure) |

No secrets or credential values are reproduced in this report beyond the non-stored default noted above.

### 7.3 Frontend quality / performance

- **Responsive:** Tailwind + AppShell handles mobile menu; kiosk mode exists. Accessibility (labels, focus rings in places) is inconsistent — audit tables rely on keyboard trap exits (Observed in UsersApprovalsPage ESC handling — good, but not systematic).
- **Rendering performance:** full-context re-renders per mutation across ~25 collections; large tables unvirtualized (some hundreds of seeded rows).
- **Assets/bundle (from prior audit, still plausible):** monolithic ~2.5 MB JS bundle (xlsx + jspdf + recharts in one chunk); no `React.lazy` route-splitting. Not re-measured because build could not run here.

---

## 8. Testing readiness assessment

| Layer | Present | Gap |
|---|---|---|
| Unit (pure engines) | `formulaEngine.test.ts` — 8 acceptance tests incl. PRD AT-003/004/006; deterministic, runnable via tsx | No runner/framework, no CI; mrpEngine/traceabilityEngine have no dedicated tests |
| "Acceptance" | `inventoryAcceptance.test.ts` verifies proposal §8.1 criteria **arithmetically on hardcoded scenarios**, not against actual handlers | Superficial; must be replaced with integration tests exercising real endpoints |
| API / DB / Auth / concurrency | none | Entirely missing — the largest QA risk area |
| E2E / component testing | none | Would have caught current stale issues earlier |
| UAT | [`../operations/WORKFLOW_MANUAL.md`](../operations/WORKFLOW_MANUAL.md) provides per-workflow walkthroughs (useful UAT script base) | Needs controlled test data above the mock seed |

**Business-critical scenarios currently untestable** (these become the must-pass suite): negative-stock prevention, double-submission/duplicate postings, concurrent concurrent-issues (AT-002), QC-held lot consumption block (AT-008), failure-rollback atomicity, and server-side permission enforcement.

---

## 9. Risks, dependencies and unresolved questions

| ID | Type | Item |
|---|---|---|
| Q-1 | Clarification needed | Phase-1 scope conflict: PRD Phase 1 (IAM + master data + inventory + audit) vs proposal (inventory-only, 10 days). Which contract governs backend build order? |
| Q-2 | Clarification needed | Deployment model per PRD §13: hosted multi-company or single-customer controlled deployment? (affects tenancy NFR-010 and DST/backup design) |
| Q-3 | Clarification needed | Language/localization: PRD CFG-003 (English + Amharic option) — in/out of Phase 1 UI/backend? |
| Q-4 | Clarification needed | Currency: `currency.ts` hard-pins ETB («br»); proposal is for an Ethiopian soap factory — is multi-currency needed now (CST-010)? |
| Q-5 | Technical assessment | HCM/payroll integration (§6.5): vendor system, API surface, data ownership — no assumptions permitted |
| Q-6 | Clarification needed | Approval thresholds and thresholds' amounts for POs, adjustments, write-offs (IAM-004) — must be configured, no defaults |
| Q-7 | Dependency | Hardware (scanners/labels) per PRD UX-004/CFG-007 — confirmed device models |
| Q-8 | Dependency | `FEATURES*.md` documents referenced by auditor instructions do not exist → confirm requirements context |
| R-1 | Risk | Client expectation: UI looks complete ("every button works") vs zero durability. Must be pre-sold |
| R-2 | Risk | Frontend contract churn: context handler signatures (25 entities, 40 handlers) must be preserved or wrapped in adapters to avoid design-baseline rework |
| R-3 | Risk | Mock seed data is *also* the demo dataset — mixing what should be test fixtures into demo UAT can hide integrity gaps |

---

## 10. Overall readiness assessment

| Dimension | Score | Comment |
|---|---|---|
| Frontend design completeness | **High (85–90%)** | 28 screens, 20 modules, working in-memory flows across nearly all modules |
| Domain modeling | **High** | 644-line type model near-1:1 to relational backend |
| Business logic (prototype correctness) | **High** | Engines pure and tested; integrity rules coherent |
| Persistence / transactions | **0%** | None |
| AuthNZ | **0%** (UI-only) | Must be rebuilt |
| Test infrastructure | **Low** | 2 ad-hoc test files, no runner/CI/env |
| Security posture | **Low** | Client-only; false WORM claim |
| Documentation | **Medium-High** | Excellent PRD/proposal/manual; stale internal audit doc |

**Verdict:** A well-built design-validating prototype and an outstanding specification asset — **not** a production ERP. With the PRD + proposal + in-code engines as the source of truth, the backend gap is large but sharply defined (blueprint in [`../architecture/BACKEND_IMPLEMENTATION_PLAN.md`](../architecture/BACKEND_IMPLEMENTATION_PLAN.md)).

### 11. Priority findings index

- **Critical:** FIND-C-01 persistence/backend, FIND-C-02 authNZ, FIND-C-03 non-atomic/non-idempotent postings, FIND-C-04 balance-policy violations (silent clamping, adjustment location matching)
- **High:** FIND-H-01 hardcoded movement targets, FIND-H-02 estimated consumption presented as reconciliation, FIND-H-03 sequence collisions, FIND-H-04 strict off, FIND-H-05 false WORM claim
- **Medium:** FIND-M-01…M-07 (context monolith, hardcoded analytics, conversions, sequence, precision, default temp password, template env keys)
- **Low:** FIND-L-01…L-04

---

## 12. Deliverable cross-check

- Supplementary blueprint, entity design, and integration plan: see [`../architecture/BACKEND_IMPLEMENTATION_PLAN.md`](../architecture/BACKEND_IMPLEMENTATION_PLAN.md).
- No files other than these two report documents were created or modified; no dependencies or project configurations were touched.
