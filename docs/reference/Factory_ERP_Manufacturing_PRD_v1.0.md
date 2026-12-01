# Factory ERP & Manufacturing Management System

**Product Requirements Specification (PRD)**  
**Document ID:** FEMS-PRD-001  
**Version:** 1.0  
**Date:** 11 October 2026  
**Status:** Baseline candidate — prepared for formal lock-in

> **Baseline rule:** All 20 functional modules and the Formula & Batch Manufacturing Engine are included in product scope. Phases define delivery sequence, not removal from scope. Once approved, scope changes require formal change control.

## 1. Executive summary and product vision

The product is a configurable Factory ERP and Manufacturing Management System for businesses that buy, store, transform, assemble, inspect, package and sell physical products. It must handle both discrete manufacturing and process/batch manufacturing using configurable product definitions, formulas, routes, quality gates and stock policies.

The system connects procurement, inventory, production planning, shop-floor execution, quality, waste, traceability, costing, dispatch, maintenance, analytics and administration so every material balance is explainable.

### Product outcomes

- Reduce stock discrepancies, duplicate issues and unrecorded inventory loss.
- Plan purchasing and production using demand, definitions, reservations, lead times and capacity.
- Calculate theoretical raw-material and packaging requirements for target production quantities.
- Record actual consumption, output, WIP, quality and waste by operation and batch.
- Trace inputs to outputs and finished lots to customer shipments.
- Reconcile inventory value, WIP value, production cost and variances.
- Support executives, purchasers, storekeepers, operators, quality, maintenance and finance.

### Product principles

- **Ledger-first:** balances derive from controlled movements, not silent edits.
- **Configuration over hard-coding:** industry rules are configured through approved formulas, BOMs, routes, units and quality requirements.
- **Plan versus actual:** theoretical requirements are not confused with physically measured consumption.
- **Approval before commitment:** recommendations do not bypass authorization.
- **Traceable by design:** source documents, user, timestamp, revision, lots and correction history are retained.
- **One coherent data model:** inventory, production, quality and costing reconcile.

## 2. Scope and product decisions

### Locked scope intent

- All 20 modules in this document are included in the overall roadmap.
- The Formula & Batch Manufacturing Engine is mandatory, not an optional plugin.
- Support BOM-driven discrete manufacturing and recipe/formula-driven process manufacturing.
- Soap and detergent is a required design-validation industry but not the only industry.
- The system calculates from factory-approved recipes and specifications; it must not invent chemical formulas or safety limits.
- Inventory valuation and manufacturing costing are included; accounting depth and statutory integrations may be native or connected but must be reconciled.

### Delivery stages

| Phase | Purpose | Illustrative contents |
|---|---|---|
| 1 — Foundation | Trustworthy master data, permissions and stock | Company setup, roles, items, units, locations, inventory ledger, audit, import/export |
| 2 — Plan and procure | Demand-to-material planning | Purchasing, versioned formulas/BOMs, formula simulation, MRP, shortages, dashboards |
| 3 — Manufacture and assure | Shop-floor execution, quality and cost | Work orders, WIP, actual consumption, lot genealogy, inspections, waste and cost variance |
| 4 — Deliver and optimize | Customer dispatch and maintenance | Sales, dispatch, returns, maintenance, enhanced finance and reports |
| 5 — Advanced capabilities | Automation and scale | Advanced scheduling, selected hardware, offline workflow, explainable forecasting, multi-site optimization |

**Phasing is sequencing, not scope removal.**

## 3. User roles

Administrator; factory/operations manager; production planner; production supervisor; operator; storekeeper; purchasing officer; quality inspector/manager; maintenance technician/planner; cost accountant/finance; sales/dispatch; auditor/read-only analyst. Permissions must be configurable by module, action, company, factory, warehouse and data scope. High-risk actions must support separation of duties.

## 4. End-to-end workflows

1. **Procure-to-stock:** requisition → supplier comparison → approval → PO → GRN → inspection/hold/acceptance → stock posting → invoice/landed cost → discrepancy closure.
2. **Plan-to-produce:** demand → approved BOM/formula → material and capacity calculation → net against usable stock/reservations/receipts → shortage resolution → approved production release.
3. **Batch production:** pick/issue by lot → verify formula calculations → execute operations → record actual quantities/time → quality checks → record WIP/output/waste → reconcile → final QC → finished stock receipt.
4. **Quality exception:** fail → hold → nonconformance → authorized disposition → corrective action/evidence → controlled state update.
5. **Dispatch-to-customer:** demand → reserve released stock → pick/pack → lot/quantity verification → dispatch → delivery/invoice integration → return inspection/disposition.
6. **Maintenance:** scheduled/breakdown request → plan downtime → parts issue → work → inspection → cost/parts/time capture → equipment status update.
7. **Stocktake:** count → compare → investigate → approve → adjust → retain count and audit history.

## 5. Functional modules and requirements

Requirement IDs are stable references for backlog items, tests, defects and change requests. “Shall” statements are mandatory within the agreed scope.

### 5.1 Dashboard and factory overview

**Scope:** Role-aware operational cockpit, alerts and drill-through dashboards.  
**Target delivery:** Phase 2

| Requirement ID | The system shall… |
|---|---|
| `DASH-001` | Display inventory value and quantities separated into raw materials, work-in-progress, finished goods, consumables and spare parts. |
| `DASH-002` | Show usable, reserved, quarantined, damaged, blocked, in-transit and incoming stock as distinct states; do not combine them into one ambiguous figure. |
| `DASH-003` | Show low-stock alerts, stockouts, overdue purchase orders, upcoming material shortages and production orders at risk. |
| `DASH-004` | Show planned versus actual output, yield, scrap, quality holds, rejected output and completed production by selected period. |
| `DASH-005` | Show machine downtime, maintenance due, pending approvals and exceptions relevant to the signed-in user. |
| `DASH-006` | Filter dashboard data by company, factory, warehouse, product category, production line, date range and permitted scope. |
| `DASH-007` | Allow each dashboard metric to open the authorized underlying transaction or report; totals must reconcile to source records. |
| `DASH-008` | Support role-specific dashboards and configurable KPI tiles without exposing data outside the user's permissions. |

### 5.2 Product, material and master data

**Scope:** Structured master data for items, parties, units, attributes and documents.  
**Target delivery:** Phase 1

| Requirement ID | The system shall… |
|---|---|
| `MD-001` | Maintain raw materials, ingredients, components, packaging, consumables, spare parts, subassemblies, semi-finished goods, co-products, by-products and finished products. |
| `MD-002` | Assign unique, configurable item codes and prevent accidental duplicate records using configurable matching rules. |
| `MD-003` | Store descriptions, category, specifications, images, attachments, technical documents and safety data where applicable. |
| `MD-004` | Support product families, variants, sizes, grades, colors, strengths, pack sizes and configurable attribute sets. |
| `MD-005` | Support multiple units of measure and controlled conversion rules; distinguish exact conversions from density- or condition-dependent conversions. |
| `MD-006` | Store preferred and approved suppliers, supplier item codes, lead times, MOQ, purchasing pack size, standard price and currency. |
| `MD-007` | Configure reorder point, safety stock, min/max levels, lead time, shelf life, expiry tracking and batch/serial tracking policy per item. |
| `MD-008` | Maintain approved substitute materials with validity dates, equivalence rules, restrictions and approval history. |
| `MD-009` | Support item lifecycle statuses including draft, active, blocked, obsolete and discontinued, with safeguards against use in new transactions. |
| `MD-010` | Import and export master data using validated CSV/XLSX templates, preview errors before commit, and produce an import error report. |
| `MD-011` | Maintain versioned specifications and item documents; transactions must retain references to the versions that governed them. |

### 5.3 Core inventory and stock ledger

**Scope:** Auditable inventory movement, availability, valuation inputs and count controls.  
**Target delivery:** Phase 1

| Requirement ID | The system shall… |
|---|---|
| `INV-001` | Maintain stock balances by item, company, factory, warehouse, location, stock status, lot/batch and serial number as applicable. |
| `INV-002` | Calculate available stock as usable on-hand quantity less active reservations and allocations; exclude quality-held, blocked, expired or otherwise unusable quantities. |
| `INV-003` | Record every receipt, issue, transfer, return, consumption, output, adjustment, scrap and reversal as a traceable stock movement. |
| `INV-004` | Prevent direct silent editing or deletion of posted movements; correct mistakes through authorized reversals or compensating adjustments linked to the original. |
| `INV-005` | Support opening balances, controlled positive/negative adjustments, stocktake counts, cycle counting and approved variance posting. |
| `INV-006` | Configure negative-stock prevention by company/item/location; default policy is to prohibit negative usable stock. |
| `INV-007` | Support stock reservations and releases for sales orders, production orders, maintenance work orders and other authorized demand. |
| `INV-008` | Track damaged, expired, rejected, quarantined, customer-returned and scrap quantities separately from usable stock. |
| `INV-009` | Support FIFO and FEFO picking rules where relevant, with explicit override permission and recorded reason. |
| `INV-010` | Support stock valuation snapshots as of a date and reconcile report quantities to movement-ledger balances. |
| `INV-011` | Use atomic database transactions and concurrency controls so simultaneous issues cannot consume the same available quantity twice. |
| `INV-012` | Make posted movements idempotent where retries are possible, preventing duplicate posting from repeated submissions or integration retries. |
| `INV-013` | Provide item stock cards with opening balance, movement detail, closing balance and links to source documents. |

### 5.4 Warehouse and location management

**Scope:** Physical storage hierarchy and warehouse execution.  
**Target delivery:** Phase 1

| Requirement ID | The system shall… |
|---|---|
| `WH-001` | Support multiple factories, warehouses, stores, production stores, finished-goods stores and receiving/shipping areas. |
| `WH-002` | Model warehouse zones, aisles, racks, shelves, bins, staging areas, quarantine areas and other configurable locations. |
| `WH-003` | Support warehouse transfers with dispatch, in-transit status, receipt confirmation, partial receipt and discrepancy handling. |
| `WH-004` | Support directed or suggested put-away, picking lists, internal material requisitions and location-level replenishment. |
| `WH-005` | Track stock in transit independently from stock physically available at the sending or receiving location. |
| `WH-006` | Support barcode/QR scanning workflows for receiving, locating, picking, issuing, moving and counting stock. |
| `WH-007` | Generate configurable labels for items, bins, lots, serials, pallets, packages and shipments. |
| `WH-008` | Restrict stock operations to authorized warehouses and locations; enforce the user's assigned operational scope. |
| `WH-009` | Support partial fulfillment, backorders, staging and confirmation of picked quantities before dispatch. |

### 5.5 Purchasing and supplier management

**Scope:** Supplier sourcing, purchase commitments, receiving and procurement performance.  
**Target delivery:** Phase 2

| Requirement ID | The system shall… |
|---|---|
| `PUR-001` | Maintain supplier contacts, addresses, payment terms, currencies, approved-material lists, documents and status. |
| `PUR-002` | Create purchase requisitions from users, min/max replenishment, MRP shortages, maintenance needs or approved manual requests. |
| `PUR-003` | Support RFQs, supplier quotations, quotation comparison and documented supplier selection. |
| `PUR-004` | Create purchase orders with lines, quantities, prices, tax configuration, delivery dates, shipping details and approval status. |
| `PUR-005` | Apply configurable approval thresholds and prevent unauthorized commitment or amendment of purchase orders. |
| `PUR-006` | Receive against a purchase order using GRNs; support partial receipts, over/under delivery tolerances and discrepancy resolution. |
| `PUR-007` | Support incoming inspection, accepted/rejected/held quantities, supplier returns and debit/credit follow-up references. |
| `PUR-008` | Record supplier invoices or references and allocate freight, customs, insurance and other eligible landed costs to received items. |
| `PUR-009` | Calculate suggested order quantities considering shortage, MOQ, supplier pack size, approved order multiples and lead time. |
| `PUR-010` | Report purchase history, price variance, outstanding commitments, overdue deliveries, supplier on-time performance and defect rates. |

### 5.6 Product engineering, BOM and formula definitions

**Scope:** Versioned definitions for discrete products and process recipes.  
**Target delivery:** Phase 2

| Requirement ID | The system shall… |
|---|---|
| `ENG-001` | Support both BOM-based discrete manufacturing and formula/recipe-based process manufacturing through a common versioned production-definition model. |
| `ENG-002` | Support single-level and multi-level BOMs containing components, subassemblies, consumables, packaging and eligible by-products. |
| `ENG-003` | Support formula/recipe lines with quantities, units, permitted tolerances, addition stage, sequence, notes and material specifications. |
| `ENG-004` | Support multiple approved definitions for a product when justified by site, equipment, market, pack size or manufacturing method. |
| `ENG-005` | Version definitions with status, owner, change reason, approvals, effective dates and superseded-version history. |
| `ENG-006` | Lock the exact approved definition version to each released production order; later revisions must not silently rewrite work already released. |
| `ENG-007` | Define primary outputs, co-products, by-products, expected yield, planned scrap/loss assumptions and applicable calculation basis. |
| `ENG-008` | Define alternative ingredients/components only through approved substitutions with explicit quantity conversion and restrictions. |
| `ENG-009` | Define process routes, operations, work centers, expected duration, required skills/equipment, instructions and required quality checks. |
| `ENG-010` | Calculate theoretical material cost from the selected definition and effective cost basis; show assumptions and data timestamps. |
| `ENG-011` | Support formula comparison and impact analysis showing changes in ingredients, quantities, stages, expected output and estimated cost. |
| `ENG-012` | Store controlled drawings, work instructions, product specifications, safety documents and quality standards against the applicable revision. |

### 5.7 Production planning and material requirements planning

**Scope:** Demand-to-supply planning, shortages, dates, resources and rescheduling.  
**Target delivery:** Phase 2 core; Phase 5 advanced planning

| Requirement ID | The system shall… |
|---|---|
| `MRP-001` | Create production demand from sales orders, forecasts, replenishment plans or authorized manual requests. |
| `MRP-002` | Support make-to-stock and make-to-order policies by product or product family. |
| `MRP-003` | Explode approved multi-level BOMs/formulas to calculate time-phased gross component requirements. |
| `MRP-004` | Calculate net requirements from usable stock, reservations, safety stock, open purchase orders, planned receipts and existing production supply. |
| `MRP-005` | Show shortage quantity and date, affected production orders, purchase suggestions, lead-time risk and downstream impact. |
| `MRP-006` | Support production calendars, shifts, holidays, capacity calendars and target/need-by dates. |
| `MRP-007` | Plan by work center and machine capacity; identify overloads, bottlenecks and infeasible schedules. |
| `MRP-008` | Support operation sequencing and dependencies, batch-size limits, changeover considerations and planned downtime. |
| `MRP-009` | Recalculate plans after demand, supply, formula, stock, lead-time or capacity changes; show material changes before committing. |
| `MRP-010` | Distinguish planned proposals from approved and released orders; planning must not automatically create binding purchases without configured approval. |
| `MRP-011` | Support configurable demand forecasts from available sales/consumption history, seasonality and authorized manual adjustments; identify the method, assumptions, data window and forecast error. |
| `MRP-012` | Support finite-capacity scheduling that considers work-center/machine compatibility, shifts, maintenance downtime, setup/changeover time, sequence and material availability. |
| `MRP-013` | Provide what-if simulations to compare alternative quantities, start dates, sourcing, batch sizes and capacity plans without reserving stock or posting transactions. |
| `MRP-014` | Support multi-factory planning and explainable make/transfer/buy recommendations that respect site permissions, transfer lead time, local stock policies and supply constraints. |

### 5.8 Production execution and shop-floor operations

**Scope:** Released work, material usage, operation routing, WIP, output and completion.  
**Target delivery:** Phase 3

| Requirement ID | The system shall… |
|---|---|
| `SFE-001` | Release production orders only after required approvals and configurable material/quality/capacity checks. |
| `SFE-002` | Generate job cards, batch sheets, work instructions, picking lists and operation instructions from the locked definition version. |
| `SFE-003` | Record material issue against the specific production order, stage and lot/serial as required. |
| `SFE-004` | Support partial issue, material return, substitution request and reconciliation of unused material. |
| `SFE-005` | Support operator assignment, work center/machine assignment and operation states including queued, ready, running, paused, blocked and complete. |
| `SFE-006` | Record start/end time, downtime, reason, labor time, machine time, quantities processed and operator comments. |
| `SFE-007` | Track WIP and transfer quantities between operations, including rejects, rework loops and stage-specific quality holds. |
| `SFE-008` | Support partial production receipts and multiple runs against a production order without double-counting planned output. |
| `SFE-009` | Record good output, rejected output, scrap, by-products and co-products separately. |
| `SFE-010` | Support configurable manual issue and backflush consumption; backflushing must be reconciled against physical actuals and must not be treated as proof of physical consumption. |
| `SFE-011` | Receive completed output to the correct warehouse/location/status and assign lot/serial identities as required. |
| `SFE-012` | Close a production order only when required material reconciliation, output recording, quality disposition and approval checks are satisfied or explicitly waived with authorization. |

### 5.9 Quality management

**Scope:** Inspection plans, records, nonconformance, disposition and release gates.  
**Target delivery:** Phase 3

| Requirement ID | The system shall… |
|---|---|
| `QMS-001` | Define inspection plans by material, supplier, product, operation, batch, equipment or customer specification. |
| `QMS-002` | Support incoming, in-process, final, packaging and maintenance inspections with checklists and sampling rules. |
| `QMS-003` | Record numeric measurements, units, tolerances, pass/fail, comments, attachments, inspector and timestamps. |
| `QMS-004` | Place received or produced material on quality hold until required checks and authorized disposition are completed. |
| `QMS-005` | Support accept, reject, conditional accept, quarantine, rework, retest, concession and scrap dispositions with permission controls. |
| `QMS-006` | Record nonconformance, defect categories, root-cause analysis, corrective/preventive actions, owners and due dates. |
| `QMS-007` | Link quality failures to supplier, material lot, production batch, operation, machine and affected finished goods. |
| `QMS-008` | Prevent blocked lots and failed mandatory quality gates from being consumed, dispatched or released except through authorized disposition. |
| `QMS-009` | Issue inspection reports and certificates from recorded results; preserve the data and specification revision used. |
| `QMS-010` | Report defect rates, first-pass yield, supplier quality, recurring nonconformance and corrective-action status. |

### 5.10 Waste, scrap, yield and rework

**Scope:** Loss visibility and closed-loop disposition of rejected or recoverable material.  
**Target delivery:** Phase 3

| Requirement ID | The system shall… |
|---|---|
| `WST-001` | Record expected and actual process loss, handling loss, scrap, waste, rejection and rework by material, stage and production order. |
| `WST-002` | Require a configurable reason code, quantity, unit, operator and approver for material loss beyond defined thresholds. |
| `WST-003` | Calculate yield, scrap percentage, rejection percentage and material variance using clearly documented denominators. |
| `WST-004` | Allow recoverable scrap and by-products to be received into defined stock categories only after authorized classification and quality checks. |
| `WST-005` | Track rework quantities, materials, labor/time, additional operations, retest and final disposition. |
| `WST-006` | Calculate the cost of waste, scrap, defects and rework and show trends by product, batch, stage, line, supplier and period. |
| `WST-007` | Prevent waste records from reducing stock twice when the same quantity has already been posted in a production or inventory transaction. |

### 5.11 Batch, serial and genealogy traceability

**Scope:** End-to-end traceability from receipt through manufacturing to dispatch.  
**Target delivery:** Phase 3

| Requirement ID | The system shall… |
|---|---|
| `TRC-001` | Configure lot/batch and serial tracking at item level, including mandatory, optional and non-tracked policies. |
| `TRC-002` | Record supplier lot, internal lot, date received, manufacturing date, expiry date and applicable certificates. |
| `TRC-003` | Link each production batch to input lots, consumed quantities, intermediate lots, formula revision, output lots and quality records. |
| `TRC-004` | Provide backward traceability from a finished lot to the raw-material lots used and forward traceability from a raw-material lot to affected outputs and shipments. |
| `TRC-005` | Track lot location and state across warehouses, WIP, quality hold, finished stock, returns and customer deliveries. |
| `TRC-006` | Support expiry/shelf-life alerts and FEFO picking where relevant; block expired or recalled stock from ordinary issue. |
| `TRC-007` | Support recall/withdrawal cases, affected-quantity identification, customer/shipment lists, investigation notes and closure evidence. |
| `TRC-008` | Make genealogy queries exportable and ensure all links reconcile with inventory transactions. |

### 5.12 Sales, customer orders and dispatch

**Scope:** Finished-goods demand, reservation, shipment and return processing.  
**Target delivery:** Phase 4

| Requirement ID | The system shall… |
|---|---|
| `SLS-001` | Maintain customer details, shipping addresses, order terms, product requirements and account status. |
| `SLS-002` | Support quotations and sales orders with requested quantity/date, line pricing, tax settings and order status. |
| `SLS-003` | Check available finished goods, expected replenishment and quality-release status before confirming availability. |
| `SLS-004` | Reserve stock against sales orders and allow authorized release/reallocation when plans change. |
| `SLS-005` | Create make-to-order production demand from approved sales orders when configured. |
| `SLS-006` | Generate pick lists, packing records, delivery notes, dispatch transactions and delivery confirmation. |
| `SLS-007` | Support partial shipment, backorders, shipment tracking references and delivery discrepancy handling. |
| `SLS-008` | Process returned goods through receiving, inspection, disposition and inventory/accounting adjustments. |
| `SLS-009` | Integrate with invoicing/accounting or expose clean interfaces so sales and finance data need not be duplicated. |

### 5.13 Product costing and financial integration

**Scope:** Inventory valuation, production cost roll-up, variance and financial handoff.  
**Target delivery:** Phase 3 core; Phase 4 extended

| Requirement ID | The system shall… |
|---|---|
| `CST-001` | Support configurable inventory valuation policies such as FIFO or weighted average where appropriate to applicable accounting rules. |
| `CST-002` | Calculate material cost from actual consumption and the configured valuation/costing method. |
| `CST-003` | Capture direct labor, machine time/rates, operation cost, packaging cost and manufacturing overhead allocations. |
| `CST-004` | Value WIP and finished output using documented costing rules and maintain a traceable cost build-up. |
| `CST-005` | Compare standard/planned cost with actual cost and explain variances from price, quantity, yield, waste, labor and overhead. |
| `CST-006` | Calculate cost per good unit and include the treatment of scrap, co-products, by-products and rework under configured policy. |
| `CST-007` | Allocate eligible freight, customs, insurance and other landed costs to stock receipts using configurable allocation bases. |
| `CST-008` | Prevent retroactive cost-method changes or closed-period edits without controlled period-close and adjustment procedures. |
| `CST-009` | Integrate or export inventory and manufacturing journal data for general ledger, accounts payable, receivables and tax systems. |
| `CST-010` | Support company currency and transaction currencies with stored exchange rate/source/date for relevant transactions. |
| `CST-011` | Report inventory valuation, WIP value, finished-goods cost, cost variance, production cost per unit and reconciliation exceptions. |

### 5.14 Equipment, maintenance and spare parts

**Scope:** Asset register, maintenance planning and equipment-impact tracking.  
**Target delivery:** Phase 4 core; Phase 5 predictive maintenance

| Requirement ID | The system shall… |
|---|---|
| `MNT-001` | Maintain equipment register with identifier, location, specifications, documents, criticality, supplier and warranty information. |
| `MNT-002` | Create preventive maintenance schedules by date, runtime, cycles, meter reading or other configured trigger. |
| `MNT-003` | Log breakdowns, maintenance requests, priority, symptoms, root cause, actions, labor and resolution. |
| `MNT-004` | Generate and track maintenance work orders, assigned technicians, checklists, parts, tools, service cost and closure. |
| `MNT-005` | Reserve and issue spare parts to maintenance work orders, and return unused parts to stock. |
| `MNT-006` | Record planned/unplanned downtime and link impacts to affected production orders and work centers. |
| `MNT-007` | Report maintenance due, overdue tasks, recurring failures, MTBF, MTTR and maintenance cost. |
| `MNT-008` | Support OEE inputs (availability, performance and quality) when the required production and downtime data is available. |
| `MNT-009` | Optionally analyze equipment readings, runtime, work history and failure patterns for predictive-maintenance recommendations; explain supporting signals and require qualified human review before work or shutdown decisions. |

### 5.15 Reports, analytics and KPIs

**Scope:** Queryable, auditable operational reporting and exports.  
**Target delivery:** Phase 2 core; enhanced through Phase 5

| Requirement ID | The system shall… |
|---|---|
| `RPT-001` | Provide stock balance, stock card, movements, valuation, aging, expiry, low-stock, excess/slow-moving and count-variance reports. |
| `RPT-002` | Provide purchase volume, price variance, outstanding PO, supplier lead time, delivery reliability and defect reports. |
| `RPT-003` | Provide production status, planned/actual output, consumption variance, yield, WIP, downtime and capacity/utilization reports. |
| `RPT-004` | Provide quality inspection, nonconformance, rejection, corrective-action, traceability and recall reports. |
| `RPT-005` | Provide product/production-order costs, scrap and rework cost, gross margin inputs and cost variance reports. |
| `RPT-006` | Support filters by date, factory, warehouse, item, category, supplier, customer, batch, production order, shift and permitted organizational scope. |
| `RPT-007` | Allow drill-through from totals to the source documents and transactions that make up each figure. |
| `RPT-008` | Export authorized data to CSV/XLSX/PDF and support saved filters and scheduled reports where enabled. |
| `RPT-009` | Document KPI formulas, units, inclusions/exclusions and denominator definitions to avoid inconsistent interpretation. |
| `RPT-010` | Reconcile report totals against the ledger or source transactions and display data refresh/as-of information where applicable. |
| `RPT-011` | Optionally flag abnormal consumption, yield, stock adjustments, supplier delays or quality patterns using transparent rules or models; show source evidence and allow users to dismiss or open an investigation. |

### 5.16 Users, roles, approvals and audit trail

**Scope:** Least-privilege access and accountable business actions.  
**Target delivery:** Phase 1

| Requirement ID | The system shall… |
|---|---|
| `IAM-001` | Support named user accounts, configurable roles, permissions and account lifecycle administration. |
| `IAM-002` | Apply permissions by module, action, company, factory, warehouse, department and data scope where configured. |
| `IAM-003` | Support separate create, submit, approve, post, reverse and view privileges for sensitive workflows. |
| `IAM-004` | Support approval thresholds for purchases, adjustments, write-offs, formulas, production releases, substitutions and quality dispositions. |
| `IAM-005` | Support separation of duties so configured high-risk transactions cannot be self-approved by the initiator. |
| `IAM-006` | Log user, timestamp, action, object, reason, source and before/after values for critical master-data and transaction changes. |
| `IAM-007` | Protect audit logs from ordinary modification/deletion and restrict audit-log access to authorized roles. |
| `IAM-008` | Support account suspension, access revocation, password/session policies and multi-factor authentication for privileged accounts. |
| `IAM-009` | Record approval decisions, comments, delegation where permitted and full approval history. |

### 5.17 Notifications and workflow automation

**Scope:** Configurable events, assignment, reminders and bounded automation.  
**Target delivery:** Phase 2 core; advanced recommendations in Phase 5

| Requirement ID | The system shall… |
|---|---|
| `WFA-001` | Notify relevant users of low stock, material shortage, delayed supply, production delay, quality hold, expiring lot and maintenance due. |
| `WFA-002` | Notify approvers of pending work, aging approval requests and configurable escalations. |
| `WFA-003` | Support in-app and email notifications, with optional SMS or messaging connectors. |
| `WFA-004` | Configure recipients, threshold, severity, aggregation and quieting rules to prevent duplicate alert storms. |
| `WFA-005` | Allow workflow rules to trigger recommendations or draft actions but preserve approvals for commitments and sensitive postings. |
| `WFA-006` | Record notification delivery attempts, failures and retries where the provider permits. |
| `WFA-007` | AI/forecast/anomaly-driven actions may create recommendations or drafts with supporting evidence, but must not release production, place orders, post inventory, change formulas or authorize maintenance shutdown without configured human approval. |

### 5.18 Administration, configuration and integrations

**Scope:** Cross-company setup, APIs, imports, configuration and operation.  
**Target delivery:** Phase 1 foundation; integrations across Phases 2-5

| Requirement ID | The system shall… |
|---|---|
| `CFG-001` | Configure companies, factories, branches, warehouses, shifts, business calendars, document numbering and fiscal periods. |
| `CFG-002` | Configure units, currencies, date/number formats, taxes, languages, stock states, reason codes and approval policies. |
| `CFG-003` | Support English and an extensible localization model; provide Amharic localization when selected for deployment. |
| `CFG-004` | Provide validated bulk import templates for products, suppliers, customers, opening stock, BOMs/formulas and other approved records. |
| `CFG-005` | Provide a documented, versioned API and authenticated integration patterns for accounting, ERP, sales, payroll, messaging and equipment systems. |
| `CFG-006` | Log integration requests/results with correlation identifiers, safe retries, failure queues and duplicate-posting protection. |
| `CFG-007` | Support barcode/QR printers and scanners, scales or shop-floor equipment through supported interfaces where selected hardware is available. |
| `CFG-008` | Allow the same functional product to be deployed as a hosted multi-company service or controlled customer deployment, subject to the chosen delivery model. |
| `CFG-009` | Maintain configuration-change audit history and avoid silently applying global changes to in-progress transactions. |
| `CFG-010` | Support selected machine/IoT connectors for readings or events with validated units, timestamps, equipment identity, source and production context; sensor events must not silently create inventory postings. |
| `CFG-011` | Support integration monitoring, device heartbeat/status where available, mapping/version control and replay of eligible events with duplicate protection. |

### 5.19 Usability, mobile and factory-floor experience

**Scope:** Fast and understandable workflows for office, warehouse and shop-floor users.  
**Target delivery:** Phase 1 baseline; execution scanning in Phase 3/4; offline in Phase 5

| Requirement ID | The system shall… |
|---|---|
| `UX-001` | Provide responsive layouts for desktop, tablet and mobile form factors. |
| `UX-002` | Provide simplified role-based operator screens with clear next actions and visible transaction status. |
| `UX-003` | Support search by SKU, description, barcode, lot, serial, supplier and production order according to permissions. |
| `UX-004` | Support scan-driven receiving, picking, issuing, transfer, counting, production identification and dispatch where scanner hardware is available. |
| `UX-005` | Provide printable purchase orders, GRNs, requisitions, job cards, batch sheets, labels, inspection reports, pick lists and delivery notes. |
| `UX-006` | Support keyboard access, validation before posting, clear actionable errors and confirmation for irreversible/high-impact actions. |
| `UX-007` | Allow authorized users to save report filters and personalize dashboards without altering business rules or permissions. |
| `UX-008` | If offline operation is introduced, queue transactions visibly and reconcile server-side; never silently overwrite conflicting stock movements. |
| `UX-009` | For enabled offline workflows, give queued transactions unique client identifiers and visible queued/synced/conflict/failed states; server-side validation remains authoritative and conflicts require resolution. |

### 5.20 Security, reliability, backup and performance

**Scope:** Platform-wide nonfunctional, operational and release requirements.  
**Target delivery:** All phases; gates throughout

| Requirement ID | The system shall… |
|---|---|
| `NFR-001` | Enforce server-side authorization for every protected read and write; UI hiding alone is not a security control. |
| `NFR-002` | Protect data in transit, manage secrets safely, validate input and apply secure authentication/session practices. |
| `NFR-003` | Maintain referential integrity between stock movements, source documents, production orders, lots and cost entries. |
| `NFR-004` | Post related stock and production changes atomically, or use a recoverable workflow that cannot leave silent partial results. |
| `NFR-005` | Provide automated backups, documented retention, restore tests and a disaster-recovery procedure. |
| `NFR-006` | Provide system health checks, structured error logs, actionable alerts and trace identifiers for support. |
| `NFR-007` | Use repeatable database migrations, versioned releases, rollback plans and separate development/test/production configuration. |
| `NFR-008` | Provide automated tests for inventory calculations, concurrent posting, formula scaling, conversions, quality holds, authorization and costing. |
| `NFR-009` | Set and test measurable performance/load targets for agreed item counts, ledger volumes, report ranges and concurrent users before production launch. |
| `NFR-010` | Maintain data separation between companies/tenants wherever the chosen deployment model hosts more than one company. |
| `NFR-011` | Define operational recovery targets, backup frequency, permitted data loss, recovery time and availability objectives before go-live. |
| `NFR-012` | Support data export, retention/deletion policy and audit access consistent with applicable legal, contractual and customer requirements. |

## 6. Formula & Batch Manufacturing Engine — detailed behavior

The engine calculates requirements from approved definitions and turns them into traceable planning and execution data. It supports recipe/process manufacturing alongside discrete BOMs and routings.

### 6.1 Mandatory engine requirements

| Requirement ID | The engine shall… |
|---|---|
| `FBE-001` | Scale each approved recipe line from reference batch size to requested target using an explicit batch basis and scale factor. |
| `FBE-002` | Support formulas expressed on input mass, target output mass, volume, count, concentration or other defined basis, and display the basis to the user. |
| `FBE-003` | Calculate expected output and required input using approved yield rules; prevent double-counting yield loss and stage-specific loss. |
| `FBE-004` | Support stage-specific loss/yield rules and distinguish process loss, handling loss, packaging loss, quality rejection and rework. |
| `FBE-005` | Support controlled conversions among mass, volume and count units. Density-based conversions must reference an approved density value, conditions and effective date. |
| `FBE-006` | Support concentration/active-content correction only where an approved material specification and formula rule require it; record target active amount, actual grade/concentration and calculated as-received quantity. |
| `FBE-007` | Apply rounding only at configured stages and precision; preserve unrounded calculation values for audit and explain rounding differences. |
| `FBE-008` | Calculate packaging requirements from saleable target quantity, configured pack sizes and approved packaging allowances; apply pack/MOQ rounding as appropriate. |
| `FBE-009` | Calculate gross material requirement, usable current stock, already-reserved quantity, net available quantity, eligible incoming quantity by need date and shortage separately. |
| `FBE-010` | Generate a material availability report for a proposed batch, including material, required quantity, available quantity, shortage, unit, lot constraints and expected delivery impact. |
| `FBE-011` | Suggest purchase quantities from shortage using approved vendor, MOQ, pack multiple, safety stock and lead-time settings; recommendations require appropriate approval before ordering. |
| `FBE-012` | Support batch-size constraints including minimum/maximum batch size, vessel capacity, allowed increments, number of sub-batches and machine capacity. |
| `FBE-013` | Support production of intermediate outputs that can become inputs to a later formula or routing operation, with independent quantity, lot, quality and cost records. |
| `FBE-014` | Record theoretical quantity, quantity issued, quantity returned, actual quantity consumed, actual output, rejected output, waste, rework and yield variance. |
| `FBE-015` | Compare actual with theoretical usage by material and stage; flag configurable tolerance breaches and require reason/approval where configured. |
| `FBE-016` | Keep formula calculation inputs, formula version, conversions, yield rules, stock snapshot, rounding and overrides reproducible for audit. |
| `FBE-017` | Require authorized approval for formula changes, substitutions, out-of-tolerance execution and release of nonconforming batches. |
| `FBE-018` | Never generate or approve chemical formulations autonomously; the engine calculates only from controlled, factory-approved formulas and specifications. |
| `FBE-019` | Support soap bars, liquid soap, liquid detergent, powder detergent, bulk intermediates and configurable process routes without hard-coding ingredient lists. |
| `FBE-020` | Provide a formula simulation mode that does not reserve stock or post inventory movements until an authorized production order is released. |

### 6.2 Calculation sequence

1. Identify product, approved definition revision, site, target quantity, output unit and batch constraints.
2. Confirm the formula basis: reference input, expected output, mass, volume, count, concentration or other explicit basis.
3. Calculate scale factor and theoretical line quantities.
4. Apply approved yield/loss and stage rules once, showing basis and sequence.
5. Apply approved unit, density, concentration/active-content and rounding rules where applicable.
6. Calculate packaging requirements based on saleable output and pack configuration.
7. Compare requirements with usable stock, reservations, lot eligibility and eligible incoming supply by need date.
8. Show current shortage separately from projected shortage; prepare replenishment suggestions but do not place orders automatically.
9. On release, lock formula version, calculations and expected inputs/outputs to the production order.
10. Reconcile actual issues, returns, consumption, output, rejects, waste, rework and by-products against the plan.

### 6.3 Canonical calculation rules

| Calculation | Baseline rule | Safeguard |
|---|---|---|
| Scale factor | requested basis quantity ÷ reference basis quantity | Units/basis must match or be converted by approved rules. |
| Scaled quantity | reference line quantity × scale factor | Preserve precision; round only at configured stages. |
| Yield | If Y = usable output ÷ defined input basis, input basis for target good output = target ÷ Y | No double-counting with separate losses. |
| Stage loss | Apply stage-specific rule on its defined basis and sequence | Distinguish process loss, rejection and rework. |
| Concentration | as-received quantity = required active amount ÷ approved active fraction, when applicable | Use approved grade data and record the correction. |
| Mass/volume | volume = mass ÷ density; mass = volume × density | Store density, conditions and source when applicable. |
| Packaging | Derive pack/component needs from target saleable output and pack size; apply configured allowances/multiples | Exclude rejected output; explain whole-pack rounding. |
| Available stock | usable on-hand − reservations/allocations, excluding held/blocked/expired stock | Show states separately; prevent double reservation. |
| Current shortage | max(0, gross requirement − net usable stock) | Respect warehouse and lot restrictions. |
| Projected shortage | evaluate eligible confirmed/planned receipts by need date | Never present expected supply as on-hand. |
| Purchase suggestion | apply MOQ/order multiples/vendor pack size to shortage | Suggestion is not a PO; approval still applies. |
| Actual variance | actual vs theoretical on declared unit/basis | Require reason for tolerance breach and avoid duplicate loss. |

### 6.4 Illustrative detergent batch arithmetic (not a manufacturing recipe)

The following are invented generic placeholders used only to demonstrate scaling; they are not a recommended formulation or process instruction.

| Generic component | Reference batch (1,000 kg basis) | Scaled for 2,500 kg basis |
|---|---:|---:|
| Component A | 400 kg | 1,000 kg |
| Component B | 250 kg | 625 kg |
| Component C | 50 kg | 125 kg |
| Component D | 300 kg | 750 kg |
| **Total** | **1,000 kg** | **2,500 kg** |

Scale factor = 2,500 ÷ 1,000 = 2.5. In real manufacturing, yield, density, concentration, loss and tolerance rules apply only when the approved definition specifies them.

### 6.5 Required manufacturing profiles

- **Bar soap:** purchased soap base/noodles or in-house base; blending, milling/extrusion/cutting/stamping or site-specific operations; wrapping/cartoning.
- **Liquid soap/detergent:** batch formula, liquid additions, mixing, in-process tests, bulk holding/transfer and filling/packing.
- **Powder detergent:** configured powder/solid handling and blending process; relevant process and quality records; bulk output and packing.
- **Intermediate/base production:** a semi-finished lot has its own order, yield, quality status and cost, and is linked to downstream consumption.

### 6.6 Formula governance and safety boundary

- Draft definitions may be simulated but cannot release production.
- Formula revisions, supplier-grade corrections, conversions and substitutions must be authorized and versioned.
- Production orders retain the exact definition and calculation evidence used at release.
- The product records process parameters; it does not invent chemical ratios, safety limits or operating instructions.
- Customers supply validated recipes, specifications, safety procedures and applicable regulatory rules.

## 7. Core data model and relationships

| Entity group | Minimum records/relationships |
|---|---|
| Organization | Company, site, department, warehouse, location, shift, fiscal period, calendar. |
| Identity and access | User, role, permission, scope, approval rule, security event, audit event. |
| Items and parties | Item, category, unit/conversion, attributes, supplier, customer, approved source, price/lead-time. |
| Inventory | Stock movement, balance projection, reservation, lot, serial, status, transfer, count, adjustment, return. |
| Purchasing | Requisition, RFQ, quote, PO/lines, GRN/lines, return, invoice reference, landed cost. |
| Manufacturing definition | BOM/formula/revision, component line, basis, route, operation, work center, yield/loss, quality gate, alternative. |
| Planning/execution | Demand, MRP run, planned order, production order, operation execution, issue/return, consumption, output, WIP, downtime. |
| Quality/loss | Inspection, sample/result, nonconformance, disposition, corrective action, waste/scrap, rework, by-product. |
| Traceability | Input-to-output genealogy, shipment line, recall case, affected-customer mapping. |
| Finance/cost | Cost component, valuation layer/average, WIP cost, output roll-up, variance, journal/export batch, reconciliation. |
| Maintenance | Equipment, meter, plan, request, work order, spare-part issue/return, downtime. |
| Integration/files | API scope, integration event, idempotency key, retry status, attachment, import batch/error. |

A stock balance may be cached for speed, but the authoritative balance must be reconstructible from posted movements and controlled reservations/statuses. Corrections preserve history.

## 8. Business rules and system invariants

| Rule ID | Invariant |
|---|---|
| BR-001 — Posted history | Posted business transactions are immutable to ordinary users. Corrections use a linked reversal or compensating transaction. |
| BR-002 — Stock integrity | A transaction that would violate configured availability or negative-stock policy must fail or enter an explicitly authorized exception workflow. |
| BR-003 — Atomicity | The business posting and its stock/cost/traceability consequences commit atomically or are recovered through a visible, idempotent workflow. |
| BR-004 — Reservation integrity | Reserved stock is not available to unrelated demand; reservation allocation cannot exceed eligible stock. |
| BR-005 — Quality status | Quarantined, held, blocked, expired or rejected stock cannot be consumed or dispatched unless an authorized disposition changes its state. |
| BR-006 — Version lock | A released production order retains its selected formula/BOM and routing version; later changes apply only according to effective-date policy. |
| BR-007 — Formula authority | The engine calculates from approved definitions and controlled input data; it does not autonomously formulate, approve or certify products. |
| BR-008 — Units | Every quantity has a unit. Conversion uses explicit conversion definitions, and mass-volume conversions require appropriate density data. |
| BR-009 — Lot lineage | Where traceability is mandatory, production cannot complete the relevant posting without required input/output lot relationships. |
| BR-010 — Segregation of duties | Configured high-risk transactions require approvals separate from the initiator where the workflow policy demands it. |
| BR-011 — Period controls | Closed periods cannot be silently edited; authorized adjustments are dated, linked and accounted for under approved policy. |
| BR-012 — Reconciliation | Dashboards and reports must reconcile to source transactions under an identified as-of time and documented calculation. |
| BR-013 — Duplicate protection | Retries, repeated button submissions and integration redeliveries must not duplicate financial or inventory effects. |
| BR-014 — Time and identity | Business actions record the actor and reliable timestamps; time zone and transaction date policy are explicit. |
| BR-015 — Controlled override | Overrides to tolerance, substitution, lot selection, quality gate or approval policy record who, why, what changed and who approved. |

## 9. Reports, analytics and KPIs

| KPI/report | Definition or interpretation |
|---|---|
| Inventory value | Value under configured valuation policy and included stock states as of a stated time. |
| Material availability | Usable on-hand less reservations; show held/blocked/expired separately. |
| Material shortage | Requirements not covered by net stock; show projected supply separately. |
| Purchase price variance | Actual price versus chosen reference after unit/currency and landed-cost treatment. |
| Schedule attainment | Actual completion versus a defined production plan and period. |
| Yield | Good output divided by declared input/output basis. |
| Material usage variance | Actual usage/cost minus theoretical/standard usage/cost on the same basis. |
| Scrap/rejection rate | Rejected/scrapped quantity divided by a stated total input/output basis. |
| First-pass yield | Quantity passing without rework divided by quantity entering checkpoint. |
| Supplier OTIF | Orders delivered on time and in full under documented tolerances. |
| OEE | Availability × performance × quality when underlying data and definitions exist. |
| Cost per good unit | Configured cost pool divided by good output with defined by-product/scrap treatment. |
| Traceability coverage | Share of applicable lots with complete required genealogy links. |
| Count accuracy | Quantity/value discrepancy under the defined stock-count policy. |

## 10. Security, reliability and nonfunctional requirements

### Security and data protection

- Server-side authorization on every protected read/write; deny by default.
- Secure authentication/session handling, privileged MFA where enabled, encrypted transport and safe secret storage.
- Prevent cross-company exposure in hosted/multi-company deployments.
- Validate input, protect uploads/exports/API endpoints, and restrict sensitive export/audit access.
- Define retention and deletion rules against applicable customer/legal requirements.

### Reliability and operations

- Automated backups plus tested restore, not just configured backup jobs.
- Documented migrations, environment settings, health checks, monitoring and rollback.
- Observable, safe integration retries protected from duplicate effects.
- Production logs with correlation IDs and without secrets.
- Agree performance/load targets, transaction volumes, retention, RPO/RTO and availability before go-live.

### Proposed verification targets

| Dimension | Proposed target for confirmation in technical design |
|---|---|
| Common operations | At agreed test load, p95 ≤ 2 seconds for common reads and ≤ 3 seconds for ordinary writes, excluding provider latency. |
| Load | Initial profile of 100 concurrent active sessions, raised if expected customer size requires it. |
| Ledger volume | Test representative queries with at least 1 million inventory movement lines and demonstrate a scale path beyond that volume. |
| Correctness | Concurrency tests prove stock is not consumed twice and negative-stock controls hold. |
| Recovery | Set and demonstrate agreed RPO/RTO through restore exercises. |
| Availability | Set target appropriate to hosting and support model before offering an SLA. |

## 11. Phased delivery roadmap

| Stage | Scope | Exit gate |
|---|---|---|
| Phase 0 — Discovery | Validate processes, data model, risks, regulatory/hardware/integration dependencies and test strategy. | Approved baseline, architecture/design decisions, risk register, traceability and test strategy. |
| Phase 1 — Foundation | Organization, IAM, master data, units, warehouse, ledger, transactions, audit, import/export. | Transactions reconcile; roles, concurrency and stocktake tests pass. |
| Phase 2 — Plan/procure | Suppliers, purchasing, formulas/BOM, formula scaling, MRP, shortages, core reports. | Calculation tests pass; approvals and shortages are correct. |
| Phase 3 — Produce/assure | Execution, WIP, actuals, QC, waste, genealogy, costing. | End-to-end quantity, lot, status and cost reconcile; quality gates hold. |
| Phase 4 — Deliver/maintain | Sales, dispatch, returns, maintenance, extended finance/reports. | Only released stock dispatches; returns and maintenance reconcile. |
| Phase 5 — Advanced | Advanced scheduling, hardware, offline, explainable forecasting, multi-site optimization. | Each capability has recovery/security/performance tests and measurable value. |
| Go-live | Data migration, training, UAT, restore, support and rollback. | Signed go-live checklist and known-issue/support plan. |

## 12. Acceptance test scenarios

| Test ID | Scenario | Pass condition |
|---|---|---|
| AT-001 | Receive, issue, transfer and reverse an error | Balances match posted movement ledger; history preserved. |
| AT-002 | Two users issue against same limited stock | No double-consumption; policy violation is blocked or controlled. |
| AT-003 | Scale a 1,000 kg test formula to 2,500 kg | Factor 2.5 and all quantities/units/version evidence are correct. |
| AT-004 | Apply yield plus a distinct stage loss | Rules are displayed and applied once on correct bases. |
| AT-005 | Use approved density/concentration conversion | Correct output; missing/outdated data blocks or flags calculation. |
| AT-006 | Plan with reserved, held and late incoming stock | Held/reserved excluded; late supply shown separately; shortage explained. |
| AT-007 | Complete batch with issue, return, consumption, scrap and output | Quantity ledger, yield and cost variance reconcile. |
| AT-008 | Try to issue or dispatch a QC-held lot | Blocked until authorized disposition; audit exists. |
| AT-009 | Trace finished batch back to input lots and forward to shipments | Genealogy and affected shipment quantities are accurate. |
| AT-010 | Change formula after order release | Released order retains old revision; eligible future orders use new one. |
| AT-011 | Receive short/over delivery against PO | GRN, discrepancy, stock and open PO remain correct. |
| AT-012 | Cost batch with materials, packaging, labor, machine and waste | Cost per good unit and variance follow policy and source evidence. |
| AT-013 | Initiator tries to self-approve sensitive transaction | Blocked if separation is configured; approvals are logged. |
| AT-014 | Retry same integration transaction | Business effect occurs once; retry state is observable. |
| AT-015 | Import malformed/duplicate master data | Invalid values are rejected/reported without corrupting data. |
| AT-016 | Restore backup and check balances/genealogy | Recovery meets agreed RPO/RTO and key records reconcile. |
| AT-017 | Advanced planning simulation | Scenarios show assumptions, bottlenecks, shortages and differences without posting or reservations. |
| AT-018 | Predictive recommendation governance | Evidence is visible; recommendations cannot bypass approval or post operational effects. |
| AT-019 | Offline and machine-event integrity | Duplicates have no repeated effect, conflicts remain visible, and sensor signals do not silently post stock. |

### Release gates

- Every release requirement maps to an implementation item and test evidence.
- Critical inventory, formula, permission, concurrency and integrity tests pass.
- No unresolved critical/high defect that could corrupt stock, production, traceability, costing or access control.
- Restore, monitoring, migration and rollback are exercised.
- UAT acceptance/exceptions are recorded.
- Known limitations and configuration decisions are documented.

## 13. Lock-in governance and change control

This is the proposed v1.0 baseline. Formal lock-in occurs when the product owner records approval. After approval, requirements may not be silently removed, materially changed or weakened.

### Lock-in procedure

1. Version the approved source under version control.
2. Map each requirement ID to implementation work and acceptance tests.
3. Record owner and customer-specific configuration before the relevant module begins.
4. Approve the baseline and record approver/date/scope boundaries.
5. Use a change request for scope, behavior, priority or compatibility changes.

### Change-request fields

- Change ID, requester and date.
- Affected requirement IDs and exact proposed change.
- Business reason and supporting evidence.
- Impact on inventory, formulas, migration, reports, roles, security, integrations, tests and compatibility.
- Cost, schedule and dependency impact.
- Decision, approver, target release and verification updates.

### Items to confirm during delivery (not scope exclusions)

- First reference factory and target customer segments.
- Deployment model, tenant/company separation, hosting and support service levels.
- Country-specific tax, invoicing, currency, accounting and statutory integration duties.
- Industry-specific validation, traceability, licenses and safety/quality procedures.
- Customer-provided formulas, conversions, density/concentration data, tolerances and alternatives.
- Supported scanner, printer, scale, PLC and machine models.
- Concurrency, data growth, retention, recovery and performance targets.
- Language, timezone, calendar, units and date/number formats.

## Appendix A. Glossary

| Term | Definition |
|---|---|
| Available stock | Usable on-hand stock less active reservations/allocations, excluding quantities in unusable states. |
| BOM (Bill of Materials) | Versioned list of components and quantities needed to manufacture or assemble a product. |
| Backflush | System-generated consumption posting based on a production quantity or rule; must be reconciled with physical actuals. |
| Batch / lot | A quantity of material or product tracked as a production/receipt lot with related origin, quality and movement history. |
| FEFO | First Expired, First Out; picking priority based on earliest expiry among eligible stock. |
| FIFO | First In, First Out; a flow/picking or valuation policy based on oldest eligible receipt, depending on context. |
| Formula / recipe | Versioned definition of ingredients, quantities, sequence, basis and controls for process manufacturing. |
| GRN | Goods Received Note documenting actual receipt against a purchase order or other authorized receipt. |
| MRP | Material Requirements Planning: time-phased calculation of net material requirements and suggested supply. |
| MOQ | Minimum Order Quantity imposed by a supplier or purchasing rule. |
| OEE | Overall Equipment Effectiveness; commonly based on availability, performance and quality. |
| WIP | Work in progress: material that has entered production but is not yet a released finished good. |
| Yield | Output relative to a clearly defined input or process basis. The basis and treatment of waste/rework must be explicit. |
| Genealogy | Traceable relationship between input lots, production operations, output lots and downstream shipments. |
| Idempotency key | Identifier that lets a retried operation be recognized as the same logical request, preventing duplicate effects. |

## Appendix B. Implementation readiness checklist

- [ ] Product owner approves this PRD baseline and records sign-off.
- [ ] Every requirement ID is mapped to implementation work and acceptance tests; the core data model and ledger rules have been reviewed.
- [ ] At least one target factory validates its procure-to-stock and plan-to-produce workflows.
- [ ] An approved test formula/BOM is available; sensitive recipes remain customer-controlled, and unit/conversion/yield/loss rules are documented and testable.
- [ ] Permissions and separation of duties are approved; concurrency, idempotency, traceability and reversal tests are defined.
- [ ] Report/KPI formulas and reconciliation rules are documented.
- [ ] Deployment, backup/restore, monitoring and disaster recovery have named owners.
- [ ] External integration and device compatibility assumptions are written and validated.
- [ ] Phase exit criteria, UAT owner and release approval process are agreed.

## Baseline approval record

- **Product owner / approver:** ______________________________
- **Decision:** Approved as baseline v1.0 / Approved with exceptions / Returned for revision
- **Exceptions / change requests:** ______________________________
- **Approval date:** ______________________________
- **Baseline source-control location:** ______________________________
