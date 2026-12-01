# Smart Lab Solutions — Soap Factory ERP & Inventory: Detailed Process & Workflow Manual
## System Reality Audit & Technical Operations Guide

---

## Executive Summary & System Audit Disclaimer

This manual serves as the **Definitive Technical & Operational Guide** for the Smart Lab Solutions Soap Factory ERP & Inventory System. Every process described herein is **audited directly against the active codebase** (`src/context/ErpContext.tsx`, `src/types/erp.ts`, `src/services/`, and `src/features/`).

### System Reality Audit Matrix
All features described in this document are **100% operational in code**. The system uses a centralized React Context state engine (`ErpContext`) with persistent state handlers, strict calculation engines, and real-time ledger updates.

---

## Table of Contents

1. [Core System Architecture & Global State Engine](#1-core-system-architecture--global-state-engine)
2. [Master Data Management (`/master-data`)](#2-master-data-management-master-data)
3. [Warehouse & Location Hierarchy (`/warehouses`)](#3-warehouse--location-hierarchy-warehouses)
4. [BOM & Formula Scaling Engine (`/formulas`)](#4-bom--formula-scaling-engine-formulas)
5. [Stock Balances & 7-Tier Availability Model (`/inventory`)](#5-stock-balances--7-tier-availability-model-inventory)
6. [Goods Receiving & Inwarding (GRN) (`/receiving`)](#6-goods-receiving--inwarding-grn-receiving)
7. [Warehouse Location Transfers (`/transfers`)](#7-warehouse-location-transfers-transfers)
8. [Stocktake Reconciliation & Adjustments (`/reconciliation`)](#8-stocktake-reconciliation--adjustments-reconciliation)
9. [Production Material Issues & Unused Returns (`/material-issues`)](#9-production-material-issues--unused-returns-material-issues)
10. [Manufacturing & Production Execution (`/production`)](#10-manufacturing--production-execution-production)
11. [Finished Goods Receipts (`/fg-receipts`)](#11-finished-goods-receipts-fg-receipts)
12. [Batch, Lot & FEFO Expiry Tracking (`/batch-tracking`)](#12-batch-lot--fefo-expiry-tracking-batch-tracking)
13. [Quality Assurance & Inspection Hub (`/quality`)](#13-quality-assurance--inspection-hub-quality)
14. [Procurement & Purchase Requisitions (`/procurement`)](#14-procurement--purchase-requisitions-procurement)
15. [Planning & MRP Calculation Engine (`/planning`)](#15-planning--mrp-calculation-engine-planning)
16. [Sales Orders & FEFO Dispatch (`/sales`)](#16-sales-orders--fefo-dispatch-sales)
17. [Waste, Scrap & Environmental Yield (`/waste`)](#17-waste-scrap--environmental-yield-waste)
18. [Equipment & Maintenance Management (`/maintenance`)](#18-equipment--maintenance-management-maintenance)
19. [Costing & Inventory Valuation (`/costing`)](#19-costing--inventory-valuation-costing)
20. [Shop Floor Touch Kiosk Terminal (`/kiosk`)](#20-shop-floor-touch-kiosk-terminal-kiosk)
21. [HCM & Systems Integration Hub (`/hcm-integration`)](#21-hcm--systems-integration-hub-hcm-integration)
22. [Immutable Audit Trail & System Security (`/audit`, `/users`, `/settings`)](#22-immutable-audit-trail--system-security-audit-users-settings)

---

## 1. Core System Architecture & Global State Engine

### Technical Implementation Status
- **Central Context**: `/src/context/ErpContext.tsx` manages all domain state.
- **Ledger Model**: Double-entry style stock movements recorded in `StockMovement` array.
- **Audit Logging**: Every mutation invokes `logAudit()` which prepends an immutable `AuditLogEntry`.

### Data Types & State Structures
```typescript
// Core Inventory Balance Structure (src/types/erp.ts)
export interface InventoryBalance {
  id: string;
  itemId: string;
  warehouseId: string;
  locationId: string;
  lotNumber?: string;
  onHand: number;
  reserved: number;
  quarantined: number;
  blocked: number;
  inTransit: number;
  unit: string;
  expiryDate?: string;
  receiptDate?: string;
  status: StockStatus; // 'usable' | 'quarantined' | 'reserved' | 'damaged' | 'blocked' | 'in_transit' | 'expired'
  supplierLotNumber?: string;
}
```

---

## 2. Master Data Management (`/master-data`)

### Code Audit
- **Primary Source**: `src/features/master-data/MasterDataPage.tsx`
- **Context Handlers**: `createItem()`, `updateItem()`
- **Data Model**: `ItemMaster` (in `src/types/erp.ts`)

### Detailed Process Workflow
1. **Item Categorization**: Items are classified into 6 domain types:
   - `raw_material` (e.g., SLES, LABSA, Caustic Soda, Palm Oil)
   - `packaging` (e.g., 1L Bottles, Caps, Cartons, Labels)
   - `semi_finished` (e.g., Unscented Soap Noodle Paste)
   - `finished_good` (e.g., Dishwashing Liquid 1L, Antibacterial Bar 125g)
   - `consumable` (e.g., Laboratory Reagents, Filter Pads)
   - `spare_part` (e.g., Plodder Cutter Blades, Pump Seals)
2. **Active Concentration Balancing Parameter**:
   - `activeConcentration`: Stores the purity or active matter percentage (e.g. `70` for SLES 70%). This field is consumed directly by `formulaEngine.ts` to automatically adjust raw chemical dosage requirements during batch scaling.
3. **Safety Stock & Reorder Points**:
   - `reorderPoint`: Minimum net available threshold that triggers automated purchase requisitions in MRP.
   - `safetyStock`: Buffer stock level subtracted from net available for safety warning indicators.
4. **Item Lifecycle Governance**:
   - Status transitions: `draft` $\rightarrow$ `active` $\rightarrow$ `blocked` $\rightarrow$ `obsolete` $\rightarrow$ `discontinued`.
   - Blocked/obsolete items cannot be added to new BOMs or Purchase Orders.

---

## 3. Warehouse & Location Hierarchy (`/warehouses`)

### Code Audit
- **Primary Source**: `src/features/warehouses/WarehousePage.tsx`
- **Context Handlers**: `createWarehouse()`, `createLocation()`
- **Data Model**: `Warehouse`, `WarehouseLocation`

### Detailed Process Workflow
1. **3-Tier Location Naming Architecture**:
   - Format: `[Aisle]-[Rack]-[Shelf]-[Bin]` (e.g., `R-01-A-03`).
2. **Warehouse Types & Segregation**:
   - `raw_materials`: Chemical drums, bulk lye tanks, dry powder silos.
   - `packaging`: Empty bottles, corrugated boxes, caps.
   - `finished_goods`: Palletized finished soap cases ready for shipping.
   - `quarantine`: Dedicated isolation yard (`WH-QUAR-01`) for uninspected or failed lots.
   - `spares`: Maintenance spares and boiler consumables.
3. **Capacity & Constraint Checks**:
   - `maxWeightKg`: Bin-level weight limit.
   - `isQuarantineArea`: Flag enforcing automatic quarantine status on any stock transferred to or received in this location.

---

## 4. BOM & Formula Scaling Engine (`/formulas`)

### Code Audit
- **Primary Source**: `src/features/formulas/FormulasPage.tsx`, `CreateFormulaModal.tsx`
- **Engine File**: `src/services/formulaEngine.ts`
- **Context Handlers**: `createFormulaDraft()`, `updateFormula()`, `approveFormula()`

### Detailed Process Workflow & Mathematical Formulas
1. **Formula Structure & Lines**:
   - Each `Formula` contains `lines` (Raw Materials/Inputs) and `packagingLines` (Bottles, Caps, Cartons).
   - Lines specify `referenceQuantity` based on `referenceBatchSize` (e.g. 2,500 kg reference basis).
2. **Formula State Machine & Approval Policy**:
   - Statuses: `draft` $\rightarrow$ `under_review` $\rightarrow$ `approved` $\rightarrow$ `retired`.
   - **Enforced Business Rule**: The system strictly blocks Work Order release (`handleCreateDraftOrder`) if the selected formula status is not `approved`.
3. **Batch Scaling Engine (`calculateBatchRequirements`)**:
   - **Scale Factor**:
     $$\text{Scale Factor} = \frac{\text{Target Batch Size (kg)}}{\text{Reference Batch Size (kg)}}$$
   - **Active Concentration Correction**:
     If a formula line requires an active concentration $C_{\text{req}}$ (e.g. 70% active) and the assigned item master has active concentration $C_{\text{actual}}$ (e.g. 28% active), the required mass is corrected:
     $$\text{Scaled Qty} = (\text{Reference Qty} \times \text{Scale Factor}) \times \frac{C_{\text{req}}}{C_{\text{actual}}}$$
   - **Yield Output Calculation**:
     $$\text{Expected Gross Yield} = \text{Target Batch Size} \times \left( \frac{\text{Expected Yield \%}}{100} \right)$$
   - **Shortage Netting**:
     Calculates required vs net available for each component line. Shortages populate `isShortage: true` and calculate `suggestedPurchaseQty`.

---

## 5. Stock Balances & 7-Tier Availability Model (`/inventory`)

### Code Audit
- **Primary Source**: `src/features/inventory/InventoryLedgerPage.tsx`
- **Service Logic**: `src/services/inventoryService.ts` (`calculateAvailableStock`)
- **Data Model**: `InventoryBalance`, `StockMovement`

### The 7-Tier Availability State Model
The system computes stock availability dynamically per item across all warehouse locations using the canonical formula:

$$\text{Net Available} = \text{Physical On-Hand} - \text{Quarantined} - \text{Reserved} - \text{Blocked} - \text{Expired} + \text{In-Transit}$$

### State Definitions
| State Tier | Field in Code | Description |
| :--- | :--- | :--- |
| **Physical On-Hand** | `b.onHand` | Total physical stock physically located inside the bin |
| **Quarantine** | `b.quarantined` | Stock awaiting QC lab testing or non-conformance disposition |
| **Reserved** | `b.reserved` | Staged and allocated to released production orders or sales orders |
| **Blocked / Damaged** | `b.blocked` | Stock flagged for damage, contamination, or legal hold |
| **In-Transit** | `b.inTransit` | Stock in transit between internal factory warehouses |
| **Expired** | `b.expiryDate < Today` | Stock past shelf-life date; excluded from production issue eligibility |
| **Net Available** | Derived | Net usable stock immediately available for new allocation |

---

## 6. Goods Receiving & Inwarding (GRN) (`/receiving`)

### Code Audit
- **Primary Source**: `src/features/inventory/GoodsReceivingPage.tsx`
- **Context Handlers**: `recordGoodsReceipt()`, `postGrnToInventory()`
- **Data Model**: `GoodsReceiptNote`

### Detailed Process Workflow
1. **GRN Entry**:
   - Operator selects Purchase Order number or enters direct delivery data.
   - Enters delivered quantities, supplier lot number, manufacture date, and expiration date.
2. **Quarantine Routing**:
   - If `requiresQcInspection: true` (or if target location is a quarantine warehouse like `WH-QUAR-01`), the newly created balance sets `quarantined = deliveredQty` and `onHand = deliveredQty`.
3. **Inventory & PO Ledger Posting**:
   - Generates unique GRN Number (e.g. `GRN-2026-1089`).
   - Inserts positive `StockMovement` of type `goods_receipt`.
   - Updates PO line `receivedQty`. If all lines are received, PO status moves to `received`.

---

## 7. Warehouse Location Transfers (`/transfers`)

### Code Audit
- **Primary Source**: `src/features/inventory/TransfersPage.tsx`
- **Context Handlers**: `createStockTransfer()`, `completeInTransitTransfer()`

### Detailed Process Workflow
1. **Direct Transfers**:
   - Instantly decrements stock from source location (`warehouse_transfer_out`) and increments target location (`warehouse_transfer_in`).
2. **Two-Step In-Transit Transfers**:
   - When `inTransit: true` is passed:
     - Decrements `onHand` from source bin.
     - Creates/updates an `in_transit` balance record at destination warehouse (`inTransit = qty`, `onHand = 0`).
   - When goods physically arrive, operator calls `completeInTransitTransfer()`:
     - Converts `inTransit` balance into active `onHand` balance at destination bin.

---

## 8. Stocktake Reconciliation & Adjustments (`/reconciliation`)

### Code Audit
- **Primary Source**: `src/features/inventory/ReconciliationPage.tsx`
- **Context Handlers**: `createStockAdjustment()`, `postCycleCountVariance()`
- **Data Model**: `CycleCountRecord`

### Detailed Process Workflow
1. **Manual Single-Item Stock Adjustments**:
   - Input item, location, lot, and adjustment quantity (+ or -) and reason code (*Spill*, *Evaporation*, *Audit Variance*, *Lab Sample*).
   - Posts `inventory_adjustment_pos` or `inventory_adjustment_neg` stock movement.
2. **Full Cycle Count Audits**:
   - Physical count vs System On-Hand comparison.
   - Calculates `varianceQty = countedOnHand - systemOnHand` and `varianceCost = varianceQty * standardCost`.
   - Generates structured `CycleCountRecord`. Upon posting, updates balances and logs audit event.

---

## 9. Production Material Issues & Unused Returns (`/material-issues`)

### Code Audit
- **Primary Source**: `src/features/inventory/ProductionIssuesReturnsPage.tsx`
- **Context Handlers**: `issueComponentMaterial()`, `issueAllEligibleComponents()`, `recordMaterialReturn()`
- **Eligibility Rule**: `isLotEligibleForIssue()` in `inventoryService.ts`

### Detailed Process Workflow
1. **Issuing Raw Chemicals to Work Orders**:
   - Verifies that lot is non-quarantined, non-blocked, non-expired, and has positive stock.
   - Decrements raw store balance (`onHand`, `reserved`).
   - Increments component `issuedQty` on the work order (`ProductionOrderComponent`).
   - Creates `production_issue` stock movement record.
2. **Returning Unused Raw Materials**:
   - Decrements component `issuedQty` on work order and increments `returnedQty`.
   - Restores raw material balance in raw store bin.
   - Creates `production_return` stock movement.

---

## 10. Manufacturing & Production Execution (`/production`)

### Code Audit
- **Primary Source**: `src/features/production/ProductionPage.tsx`, `VisualProductionScheduler.tsx`
- **Context Handlers**: `createDraftProductionOrder()`, `approveProductionOrder()`, `releaseProductionOrder()`, `reserveOrderComponents()`, `updateOperationStatus()`, `recordProductionOutput()`
- **Data Model**: `ProductionOrder`, `ProductionOperation`

### Work Order Lifecycle & State Machine
$$\text{Draft} \longrightarrow \text{Approved} \longrightarrow \text{Released} \longrightarrow \text{In Production} \longrightarrow \text{Completed} \longrightarrow \text{Closed}$$

### Step-by-Step Operations Execution
1. **Draft Order Generation**:
   - Order created from formula with target quantity and scale factor. Components exploded automatically.
2. **Approval & Staging**:
   - Production Manager approves order.
3. **Material Reservation (`reserveOrderComponents`)**:
   - Scans available inventory balances and flags stock as `reserved` up to theoretical component requirement.
4. **Work Order Release (`releaseProductionOrder`)**:
   - Order transitions to `released`. Work order traveler becomes active.
5. **Shop Floor Execution (`updateOperationStatus`)**:
   - Operations tracked sequentially (e.g. 10: Saponification Kettle Charging $\rightarrow$ 20: Lye Neutralization & pH Check $\rightarrow$ 30: Vacuum Drying $\rightarrow$ 40: Plodder Extrusion & Cutting $\rightarrow$ 50: Stamping & Wrapping).
6. **Batch Yield Output Recording (`recordProductionOutput`)**:
   - Inputs Good Yield Qty (kg/units), Rejected Qty, and Scrap Qty.
   - System auto-generates Finished Goods Lot Number (e.g., `LOT-FG-20261029-01`).
   - Posts finished output to target warehouse (`WH-FG-01`).

---

## 11. Finished Goods Receipts (`/fg-receipts`)

### Code Audit
- **Primary Source**: `src/features/inventory/FinishedGoodsReceiptsPage.tsx`
- **Context Link**: Connected directly to production completion and `recordProductionOutput()` ledger entries.

### Detailed Process Workflow
1. Operator reviews completed production receipts.
2. Displays batch lot number, target SKU, good yield, case pack count, and target warehouse location.
3. Updates FG warehouse balance and logs `production_output` stock movement.

---

## 12. Batch, Lot & FEFO Expiry Tracking (`/batch-tracking`)

### Code Audit
- **Primary Source**: `src/features/inventory/BatchExpiryPage.tsx`
- **Traceability Engine**: `src/services/traceabilityEngine.ts`

### FEFO (First-Expired, First-Out) Priority Logic
1. Sorts active inventory balances by `expiryDate` in ascending chronological order.
2. Highlights lots nearing shelf-life expiration (e.g. $< 30$ days remaining).
3. **Traceability Tree Resolution**:
   - **Forward Genealogy**: Raw Chemical Lot Number $\rightarrow$ Production Work Order $\rightarrow$ Finished Goods Batch Lot $\rightarrow$ Sales Order Dispatch.
   - **Backward Genealogy**: Customer Finished Goods Lot $\rightarrow$ Work Order $\rightarrow$ Component Raw Material Lots & Supplier GRNs.

---

## 13. Quality Assurance & Inspection Hub (`/quality`)

### Code Audit
- **Primary Source**: `src/features/quality/QualityPage.tsx`
- **Context Handlers**: `recordInspectionResult()`, `recordBatchInspection()`, `logNonConformance()`
- **Data Model**: `QualityInspection`, `NonConformanceRecord`

### Inspection Gates & Test Protocols
1. **Incoming GRN Quality Gate**:
   - Parameter checks: Chemical Purity %, Specific Gravity, Moisture Content, Appearance.
   - Decision: `passed` (transfers stock from quarantine to usable bin) or `failed`/`quarantine`.
2. **In-Process Saponification Lab Checks**:
   - Parameter checks: Free Alkali %, Unsaponified Fat %, pH (target 8.0 - 9.5), Temperature (°C).
3. **Non-Conformance Records (NCR)**:
   - Severity: `minor`, `major`, `critical`.
   - Defines Root Cause Analysis (RCA) and Corrective & Preventive Action (CAPA).

---

## 14. Procurement & Purchase Requisitions (`/procurement`)

### Code Audit
- **Primary Source**: `src/features/procurement/ProcurementPage.tsx`
- **Context Handlers**: `createPurchaseOrder()`, `approvePurchaseOrder()`, `createPurchaseRequisition()`, `createBulkReplenishmentOrders()`
- **Data Model**: `PurchaseOrder`, `Supplier`

### Detailed Process Workflow
1. **Purchase Requisition (PR)**:
   - Triggered manually or by MRP stock deficit calculation.
2. **PO Generation & Approval**:
   - Requisitions consolidated into vendor Purchase Orders.
   - Manager approves PO; status moves to `approved` and `sent_to_supplier`.
3. **GRN Matching**:
   - As deliveries arrive, GRNs link to PO ID, updating line received quantities.

---

## 15. Planning & MRP Calculation Engine (`/planning`)

### Code Audit
- **Primary Source**: `src/features/production-planning/PlanningPage.tsx`
- **Engine File**: `src/services/mrpEngine.ts` (`calculateMRP`)

### Dependent Requirements Explosion Algorithm
1. Reads Master Production Schedule (MPS) forecast quantities for target finished goods.
2. Explodes approved formulas for each finished good into raw material & packaging gross requirements.
3. **Net Requirement Formula**:
   $$\text{Net Deficit} = \text{Gross Requirement} - \text{Physical On-Hand} - \text{Existing Open PO Qty} + \text{Safety Stock}$$
4. Auto-generates recommended purchase requisitions with required lead-time offset dates.

---

## 16. Sales Orders & FEFO Dispatch (`/sales`)

### Code Audit
- **Primary Source**: `src/features/sales/SalesPage.tsx`
- **Context Handlers**: `createSalesOrder()`, `allocateSalesOrderStock()`, `dispatchSalesOrder()`
- **Data Model**: `SalesOrder`, `CustomerDispatch`

### Detailed Process Workflow
1. **Sales Order Entry**:
   - Selects customer, delivery date, shipping address, and finished soap SKUs.
2. **FEFO Stock Allocation (`allocateSalesOrderStock`)**:
   - Scans usable finished goods balances in `WH-FG-01` sorted by `expiryDate`.
   - Allocates stock to sales order lines and updates balance `reserved` quantity.
3. **Dispatch & Shipping (`dispatchSalesOrder`)**:
   - Generates `CustomerDispatch` record with carrier and tracking number.
   - Decrements finished goods balance and logs `sales_dispatch` stock movement.

---

## 17. Waste, Scrap & Environmental Yield (`/waste`)

### Code Audit
- **Primary Source**: `src/features/waste/WastePage.tsx`
- **Context Handlers**: `logScrapWasteRecord()`, `createReworkOrder()`, `updateReworkOrderStatus()`
- **Data Model**: `ScrapWasteRecord`, `ReworkOrder`

### Process Mass Balance & Scrap Rework Workflow
1. **Scrap Logging**:
   - Logs start-up loss, off-spec soap trim, or packaging defects.
   - Selects action: `disposed`, `rework`, or `regrind_reslurry`.
2. **Rework Orders (`createReworkOrder`)**:
   - Off-spec soap plodder trimmings are converted into a Rework Order to be re-introduced into the saponification kettle.
   - Tracks recovered good yield vs residual scrap.

---

## 18. Equipment & Maintenance Management (`/maintenance`)

### Code Audit
- **Primary Source**: `src/features/maintenance/MaintenancePage.tsx`
- **Context Handlers**: `scheduleMaintenanceOrder()`, `completeMaintenanceOrder()`, `logEquipmentBreakdown()`
- **Data Model**: `Equipment`, `MaintenanceWorkOrder`

### OEE (Overall Equipment Effectiveness) Model
$$\text{OEE \%} = \text{Availability \%} \times \text{Performance \%} \times \text{Quality \%}$$

### Operational Workflow
1. Equipment roster tracks reactors, plodder extruders, cutters, and boilers.
2. Schedules preventive maintenance orders and logs spare parts consumed.
3. Breakdown logging changes status to `breakdown` and records downtime hours.

---

## 19. Costing & Inventory Valuation (`/costing`)

### Code Audit
- **Primary Source**: `src/features/costing/CostingPage.tsx`

### Valuation Methods & Variance Analysis
1. **Standard Costing**: Standard cost defined on Item Master (`standardCost`).
2. **Moving Average Valuation**: Real-time recalculation based on GRN purchase order unit prices.
3. **Batch Variance Analysis**:
   - **Material Usage Variance**: Actual Chemical Mass Consumed vs Theoretical Scaled Formula Mass.
   - **Cost Rollup**: Direct Raw Material Cost + Packaging Cost + Direct Labor + Machine Overhead.

---

## 20. Shop Floor Touch Kiosk Terminal (`/kiosk`)

### Code Audit
- **Primary Source**: `src/features/kiosk/KioskTerminalPage.tsx`

### Features
- Large touch targets designed for shop floor tablet devices.
- Direct operation start/pause/complete actions.
- Quick issue of staged chemical lots and batch output logging.

---

## 21. HCM & Systems Integration Hub (`/hcm-integration`)

### Code Audit
- **Primary Source**: `src/features/hcm/HcmIntegrationHubPage.tsx`

### Integration Capabilities
- Synchronizes employee roster and department roles.
- Verifies operator qualifications (e.g. *Boiler Operator License*, *Chemical Safety Training*) before assigning equipment operations.

---

## 22. Immutable Audit Trail & System Security (`/audit`, `/users`, `/settings`)

### Code Audit
- **Primary Source**: `src/features/audit/AuditPage.tsx`, `src/features/users/UsersPage.tsx`, `src/features/settings/SettingsPage.tsx`
- **Context Handlers**: `logAudit()`, `createUser()`, `updateRolePermissions()`, `updateCompanySettings()`

### Security & Governance
1. **Immutable Audit Ledger**:
   - Automatically logs timestamp, user ID, role, module, action (`create`, `update`, `approve`, `post`, `reverse`), entity ID, and summary.
2. **Role-Based Access Control (RBAC)**:
   - Matrix configures `canRead`, `canCreate`, `canApprove`, `canPost`, and `canAdmin` per module.
3. **Company Configuration**:
   - Sets plant name, base currency, document numbering sequences, costing method, and strict reservation policies.

---

*Document Reference: Smart Lab Solutions Soap Factory ERP & Inventory Audit Manual (v3.8)*
