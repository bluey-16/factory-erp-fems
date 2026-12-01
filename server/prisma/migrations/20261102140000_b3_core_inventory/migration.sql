-- ===========================================================================
-- B3 — Core Inventory Management Migration
-- Reference: FEMS-REVIEW-BACKEND-001 (Authoritative Architecture Review)
-- Models: Model B (Status-Scoped Balances, Ledger-first, Immutable Movements,
--          Reservations, GRNs, Transfers, Adjustments, Counts, Issues, Returns,
--          FG Receipts, Idempotency)
-- ===========================================================================

-- 1. Fix Lot constraint: drop single-item unique constraint and enforce unique (companyId, itemId, lotNumber)
ALTER TABLE lots DROP CONSTRAINT IF EXISTS lots_companyId_itemId_key;
ALTER TABLE lots ADD CONSTRAINT lots_companyId_itemId_lotNumber_key UNIQUE (companyId, itemId, lotNumber);
CREATE INDEX IF NOT EXISTS idx_lots_companyId_lotNumber ON lots(companyId, lotNumber);

-- 2. Idempotency Records table (REV-16, INV-012, BR-013)
CREATE TABLE IF NOT EXISTS idempotency_records (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    principalId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    method TEXT NOT NULL,
    route TEXT NOT NULL,
    idempotencyKey TEXT NOT NULL,
    requestHash TEXT NOT NULL,
    responseStatus INT NOT NULL,
    responseBody JSONB NOT NULL,
    resourceId TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT idempotency_records_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT idempotency_records_principal_key UNIQUE (principalId, method, route, idempotencyKey)
);
CREATE INDEX IF NOT EXISTS idx_idempotency_records_created_at ON idempotency_records(created_at);

-- 3. Purchase Orders & Lines (Minimal receiving reference per proposal §3.3)
CREATE TABLE IF NOT EXISTS purchase_orders (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    poNumber TEXT NOT NULL,
    supplierId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    orderDate TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expectedDeliveryDate TIMESTAMP(3),
    status TEXT NOT NULL DEFAULT 'APPROVED', -- DRAFT | APPROVED | PARTIALLY_RECEIVED | RECEIVED | CANCELLED
    currency TEXT NOT NULL DEFAULT 'ETB',
    totalAmount DECIMAL(14, 2),
    overReceiptTolerance DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
    approvedBy TEXT,
    approvedAt TIMESTAMP(3),
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT purchase_orders_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_orders_supplierId_fkey FOREIGN KEY (supplierId) REFERENCES suppliers(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_orders_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_orders_approvedBy_fkey FOREIGN KEY (approvedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT purchase_orders_companyId_poNumber_key UNIQUE (companyId, poNumber)
);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_companyId_status ON purchase_orders(companyId, status);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    purchaseOrderId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    orderedQuantity DECIMAL(14, 4) NOT NULL,
    receivedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitPrice DECIMAL(12, 4),
    totalPrice DECIMAL(14, 2),
    unitId TEXT NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT purchase_order_lines_purchaseOrderId_fkey FOREIGN KEY (purchaseOrderId) REFERENCES purchase_orders(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT purchase_order_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_order_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_order_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT purchase_order_lines_order_line_key UNIQUE (purchaseOrderId, lineNumber)
);

-- 4. Goods Receipt Notes & Lines (REV-03, PUR-006/007)
CREATE TABLE IF NOT EXISTS goods_receipt_notes (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    grnNumber TEXT NOT NULL,
    supplierId TEXT NOT NULL,
    purchaseOrderId TEXT,
    warehouseId TEXT NOT NULL,
    deliveryNoteNumber TEXT,
    receivedDate TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    receivedBy TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT | INSPECTED | POSTED | CANCELLED
    qcStatus TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | PASSED | FAILED | WAIVED
    idempotencyKey TEXT,
    postedAt TIMESTAMP(3),
    postedBy TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT goods_receipt_notes_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_notes_supplierId_fkey FOREIGN KEY (supplierId) REFERENCES suppliers(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_notes_purchaseOrderId_fkey FOREIGN KEY (purchaseOrderId) REFERENCES purchase_orders(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT goods_receipt_notes_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_notes_receivedBy_fkey FOREIGN KEY (receivedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_notes_postedBy_fkey FOREIGN KEY (postedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT goods_receipt_notes_companyId_grnNumber_key UNIQUE (companyId, grnNumber)
);
CREATE INDEX IF NOT EXISTS idx_goods_receipt_notes_companyId_status ON goods_receipt_notes(companyId, status);

CREATE TABLE IF NOT EXISTS goods_receipt_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    grnId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    toWarehouseId TEXT NOT NULL,
    toLocationId TEXT NOT NULL,
    receivedQuantity DECIMAL(14, 4) NOT NULL,
    acceptedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    rejectedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    heldQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitId TEXT NOT NULL,
    unitPrice DECIMAL(12, 4),
    totalPrice DECIMAL(14, 2),
    lotId TEXT,
    supplierLotNumber TEXT,
    internalLotNumber TEXT,
    manufacturingDate TIMESTAMP(3),
    expiryDate TIMESTAMP(3),
    requiresInspection BOOLEAN NOT NULL DEFAULT FALSE,
    qcInspectionId TEXT,
    remarks TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT goods_receipt_lines_grnId_fkey FOREIGN KEY (grnId) REFERENCES goods_receipt_notes(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT goods_receipt_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_lines_toWarehouseId_fkey FOREIGN KEY (toWarehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_lines_toLocationId_fkey FOREIGN KEY (toLocationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT goods_receipt_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT goods_receipt_lines_grn_line_key UNIQUE (grnId, lineNumber)
);

-- 5. Stock Transfers & Lines (REV-03, REV-13, WH-003/005)
CREATE TABLE IF NOT EXISTS stock_transfers (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    transferNumber TEXT NOT NULL,
    fromWarehouseId TEXT NOT NULL,
    toWarehouseId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT | DISPATCHED | PARTIALLY_RECEIVED | RECEIVED | CANCELLED
    inTransit BOOLEAN NOT NULL DEFAULT FALSE,
    requestedBy TEXT NOT NULL,
    dispatchedBy TEXT,
    dispatchedAt TIMESTAMP(3),
    receivedBy TEXT,
    receivedAt TIMESTAMP(3),
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_transfers_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfers_fromWarehouseId_fkey FOREIGN KEY (fromWarehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfers_toWarehouseId_fkey FOREIGN KEY (toWarehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfers_requestedBy_fkey FOREIGN KEY (requestedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfers_dispatchedBy_fkey FOREIGN KEY (dispatchedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_transfers_receivedBy_fkey FOREIGN KEY (receivedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_transfers_companyId_transferNumber_key UNIQUE (companyId, transferNumber)
);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_companyId_status ON stock_transfers(companyId, status);

CREATE TABLE IF NOT EXISTS stock_transfer_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    transferId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    lotId TEXT,
    fromLocationId TEXT NOT NULL,
    toLocationId TEXT NOT NULL,
    dispatchedQuantity DECIMAL(14, 4) NOT NULL,
    receivedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    shortfallQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitId TEXT NOT NULL,
    discrepancyReason TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_transfer_lines_transferId_fkey FOREIGN KEY (transferId) REFERENCES stock_transfers(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT stock_transfer_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfer_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfer_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_transfer_lines_fromLocationId_fkey FOREIGN KEY (fromLocationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfer_lines_toLocationId_fkey FOREIGN KEY (toLocationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfer_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_transfer_lines_transfer_line_key UNIQUE (transferId, lineNumber)
);

-- 6. Stock Adjustments & Lines (REV-03, REV-07, INV-005, IAM-004)
CREATE TABLE IF NOT EXISTS stock_adjustments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    adjustmentNumber TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    adjustmentType TEXT NOT NULL DEFAULT 'QUANTITY', -- QUANTITY | STATUS_CHANGE | WRITE_OFF | CYCLE_COUNT_VARIANCE
    reasonCode TEXT NOT NULL, -- DAMAGE | SHRINKAGE | FOUND | CYCLE_COUNT | EXPIRY | OTHER
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT | PENDING_APPROVAL | APPROVED | POSTED | REJECTED
    requestedBy TEXT NOT NULL,
    approvedBy TEXT,
    approvedAt TIMESTAMP(3),
    postedBy TEXT,
    postedAt TIMESTAMP(3),
    approvalRequestId TEXT,
    idempotencyKey TEXT,
    totalValue DECIMAL(14, 2),
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_adjustments_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustments_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustments_requestedBy_fkey FOREIGN KEY (requestedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustments_approvedBy_fkey FOREIGN KEY (approvedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_adjustments_postedBy_fkey FOREIGN KEY (postedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_adjustments_approvalRequestId_fkey FOREIGN KEY (approvalRequestId) REFERENCES approval_requests(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_adjustments_companyId_adjustmentNumber_key UNIQUE (companyId, adjustmentNumber)
);
CREATE INDEX IF NOT EXISTS idx_stock_adjustments_companyId_status ON stock_adjustments(companyId, status);

CREATE TABLE IF NOT EXISTS stock_adjustment_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    adjustmentId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    fromStatus TEXT NOT NULL DEFAULT 'usable',
    toStatus TEXT,
    quantity DECIMAL(14, 4) NOT NULL, -- signed quantity delta
    unitId TEXT NOT NULL,
    unitCost DECIMAL(12, 4),
    totalCost DECIMAL(14, 2),
    reason TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_adjustment_lines_adjustmentId_fkey FOREIGN KEY (adjustmentId) REFERENCES stock_adjustments(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT stock_adjustment_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustment_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustment_lines_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustment_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_adjustment_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_adjustment_lines_adjustment_line_key UNIQUE (adjustmentId, lineNumber)
);

-- 7. Stock Counts / Cycle Counts (REV-03, INV-005)
CREATE TABLE IF NOT EXISTS stock_counts (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    countNumber TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT | COUNTING | PENDING_APPROVAL | POSTED | CANCELLED
    plannedDate TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    countedBy TEXT,
    countedAt TIMESTAMP(3),
    approvedBy TEXT,
    approvedAt TIMESTAMP(3),
    postedBy TEXT,
    postedAt TIMESTAMP(3),
    adjustmentId TEXT,
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_counts_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_counts_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_counts_countedBy_fkey FOREIGN KEY (countedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_counts_approvedBy_fkey FOREIGN KEY (approvedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_counts_postedBy_fkey FOREIGN KEY (postedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_counts_adjustmentId_fkey FOREIGN KEY (adjustmentId) REFERENCES stock_adjustments(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_counts_companyId_countNumber_key UNIQUE (companyId, countNumber)
);
CREATE INDEX IF NOT EXISTS idx_stock_counts_companyId_status ON stock_counts(companyId, status);

CREATE TABLE IF NOT EXISTS stock_count_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    countId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    status TEXT NOT NULL DEFAULT 'usable',
    systemQuantityAtStart DECIMAL(14, 4) NOT NULL,
    countedQuantity DECIMAL(14, 4),
    varianceQuantity DECIMAL(14, 4),
    unitId TEXT NOT NULL,
    reconciled BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_count_lines_countId_fkey FOREIGN KEY (countId) REFERENCES stock_counts(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT stock_count_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_count_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_count_lines_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_count_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_count_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_count_lines_count_line_key UNIQUE (countId, lineNumber)
);

-- 8. Reservations (REV-02, REV-14, INV-002/007, BR-004)
CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    reservationNumber TEXT NOT NULL,
    itemId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    locationId TEXT,
    lotId TEXT,
    quantity DECIMAL(14, 4) NOT NULL,
    consumedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | RELEASED | CONSUMED | CANCELLED
    demandType TEXT NOT NULL, -- PRODUCTION_ORDER | SALES_ORDER | MAINTENANCE | MANUAL
    demandId TEXT,
    demandNumber TEXT,
    createdBy TEXT NOT NULL,
    releasedBy TEXT,
    releasedAt TIMESTAMP(3),
    releaseReason TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT reservations_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT reservations_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT reservations_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT reservations_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT reservations_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT reservations_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT reservations_createdBy_fkey FOREIGN KEY (createdBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT reservations_releasedBy_fkey FOREIGN KEY (releasedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT reservations_companyId_reservationNumber_key UNIQUE (companyId, reservationNumber),
    CONSTRAINT chk_reservations_qty CHECK (quantity > 0 AND consumedQuantity >= 0 AND consumedQuantity <= quantity)
);
CREATE INDEX IF NOT EXISTS idx_reservations_companyId_status ON reservations(companyId, status);
CREATE INDEX IF NOT EXISTS idx_reservations_active_lookup ON reservations(companyId, itemId, warehouseId, status);

-- 9. Lot Restrictions (REV-11, TRC-006, QMS-008)
CREATE TABLE IF NOT EXISTS lot_restrictions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    lotId TEXT NOT NULL,
    reasonCode TEXT NOT NULL, -- RECALL | QC_HOLD | EXPIRY_HOLD | SUPPLIER_HOLD | SUSPECT
    scope TEXT NOT NULL DEFAULT 'COMPANY', -- COMPANY | WAREHOUSE | LOCATION
    warehouseId TEXT,
    locationId TEXT,
    effectiveFrom TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    effectiveTo TIMESTAMP(3),
    createdBy TEXT NOT NULL,
    releasedBy TEXT,
    releasedAt TIMESTAMP(3),
    releaseReason TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT lot_restrictions_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT lot_restrictions_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT lot_restrictions_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT lot_restrictions_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT lot_restrictions_createdBy_fkey FOREIGN KEY (createdBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT lot_restrictions_releasedBy_fkey FOREIGN KEY (releasedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_lot_restrictions_active ON lot_restrictions(companyId, lotId, effectiveFrom);

-- 10. Material Issues & Lines (Phase 1 Material issues to production)
CREATE TABLE IF NOT EXISTS material_issues (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    issueNumber TEXT NOT NULL,
    productionOrderId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'POSTED', -- DRAFT | POSTED | CANCELLED
    issuedBy TEXT NOT NULL,
    issuedAt TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT material_issues_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issues_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issues_issuedBy_fkey FOREIGN KEY (issuedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issues_companyId_issueNumber_key UNIQUE (companyId, issueNumber)
);
CREATE INDEX IF NOT EXISTS idx_material_issues_companyId_status ON material_issues(companyId, status);

CREATE TABLE IF NOT EXISTS material_issue_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    issueId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    itemId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    quantity DECIMAL(14, 4) NOT NULL,
    unitId TEXT NOT NULL,
    reservationId TEXT,
    returnedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT material_issue_lines_issueId_fkey FOREIGN KEY (issueId) REFERENCES material_issues(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT material_issue_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issue_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issue_lines_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issue_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT material_issue_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_issue_lines_reservationId_fkey FOREIGN KEY (reservationId) REFERENCES reservations(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT material_issue_lines_issue_line_key UNIQUE (issueId, lineNumber),
    CONSTRAINT chk_issue_lines_qty CHECK (quantity > 0 AND returnedQuantity >= 0 AND returnedQuantity <= quantity)
);

-- 11. Material Returns & Lines
CREATE TABLE IF NOT EXISTS material_returns (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    returnNumber TEXT NOT NULL,
    originalIssueId TEXT NOT NULL,
    productionOrderId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'POSTED',
    returnedBy TEXT NOT NULL,
    returnedAt TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT material_returns_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_returns_originalIssueId_fkey FOREIGN KEY (originalIssueId) REFERENCES material_issues(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_returns_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_returns_returnedBy_fkey FOREIGN KEY (returnedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_returns_companyId_returnNumber_key UNIQUE (companyId, returnNumber)
);

CREATE TABLE IF NOT EXISTS material_return_lines (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    returnId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    lineNumber INT NOT NULL,
    originalIssueLineId TEXT NOT NULL,
    itemId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    quantity DECIMAL(14, 4) NOT NULL,
    unitId TEXT NOT NULL,
    reason TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT material_return_lines_returnId_fkey FOREIGN KEY (returnId) REFERENCES material_returns(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT material_return_lines_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_return_lines_originalIssueLineId_fkey FOREIGN KEY (originalIssueLineId) REFERENCES material_issue_lines(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_return_lines_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_return_lines_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_return_lines_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT material_return_lines_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT material_return_lines_return_line_key UNIQUE (returnId, lineNumber),
    CONSTRAINT chk_return_lines_qty CHECK (quantity > 0)
);

-- 12. Finished Goods Receipts
CREATE TABLE IF NOT EXISTS finished_goods_receipts (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    receiptNumber TEXT NOT NULL,
    productionOrderId TEXT,
    itemId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT NOT NULL,
    lotNumber TEXT NOT NULL,
    goodQuantity DECIMAL(14, 4) NOT NULL,
    rejectedQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    scrapQuantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitId TEXT NOT NULL,
    unitCost DECIMAL(12, 4),
    totalCost DECIMAL(14, 2),
    status TEXT NOT NULL DEFAULT 'POSTED',
    receivedBy TEXT NOT NULL,
    receivedAt TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    idempotencyKey TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT finished_goods_receipts_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_receivedBy_fkey FOREIGN KEY (receivedBy) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT finished_goods_receipts_companyId_receiptNumber_key UNIQUE (companyId, receiptNumber),
    CONSTRAINT chk_fg_receipts_qty CHECK (goodQuantity >= 0 AND rejectedQuantity >= 0 AND scrapQuantity >= 0 AND (goodQuantity + rejectedQuantity + scrapQuantity) > 0)
);

-- 13. Inventory Balances (Model B: Status-Scoped Balance rows, REV-01/02, §4.1)
CREATE TABLE IF NOT EXISTS inventory_balances (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    itemId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    status TEXT NOT NULL DEFAULT 'usable', -- usable | quarantined | blocked | damaged | expired | in_transit | rejected | customer_returned
    quantity DECIMAL(14, 4) NOT NULL DEFAULT 0,
    unitId TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT inventory_balances_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT inventory_balances_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT inventory_balances_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT inventory_balances_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT inventory_balances_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT inventory_balances_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_inventory_balance_qty CHECK (quantity >= 0),
    CONSTRAINT inventory_balances_dimension_key UNIQUE NULLS NOT DISTINCT (companyId, itemId, warehouseId, locationId, lotId, status)
);
CREATE INDEX IF NOT EXISTS idx_inventory_balances_item_wh ON inventory_balances(companyId, itemId, warehouseId);
CREATE INDEX IF NOT EXISTS idx_inventory_balances_lot ON inventory_balances(companyId, lotId);
CREATE INDEX IF NOT EXISTS idx_inventory_balances_status ON inventory_balances(companyId, status);

-- 14. Stock Movements (Authoritative Append-Only Ledger, REV-04, INV-003/004, NFR-003)
CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    movementNumber TEXT NOT NULL,
    movementType TEXT NOT NULL, -- goods_receipt | warehouse_transfer_out | warehouse_transfer_in | inventory_adjustment_pos | inventory_adjustment_neg | stock_count_variance | production_issue | production_return | production_output | reversal | qc_quarantine | qc_release | opening_balance
    occurredAt TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actorId TEXT NOT NULL,
    actorName TEXT NOT NULL,
    itemId TEXT NOT NULL,
    warehouseId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    lotId TEXT,
    status TEXT NOT NULL DEFAULT 'usable',
    quantity DECIMAL(14, 4) NOT NULL, -- signed (+ for credit, - for debit)
    unitId TEXT NOT NULL,
    unitCost DECIMAL(12, 4),
    totalCost DECIMAL(14, 2),
    referenceDocType TEXT NOT NULL, -- GRN | TRF | ADJ | CNT | ISS | RET | FGR | REV | OPN | PO
    referenceDocId TEXT,
    referenceDocNumber TEXT,
    goodsReceiptId TEXT,
    goodsReceiptLineId TEXT,
    transferId TEXT,
    transferLineId TEXT,
    adjustmentId TEXT,
    adjustmentLineId TEXT,
    stockCountId TEXT,
    stockCountLineId TEXT,
    reservationId TEXT,
    purchaseOrderId TEXT,
    reversalOfMovementId TEXT,
    reversalReason TEXT,
    notes TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT stock_movements_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_actorId_fkey FOREIGN KEY (actorId) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_locationId_fkey FOREIGN KEY (locationId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_lotId_fkey FOREIGN KEY (lotId) REFERENCES lots(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_unitId_fkey FOREIGN KEY (unitId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_goodsReceiptId_fkey FOREIGN KEY (goodsReceiptId) REFERENCES goods_receipt_notes(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_transferId_fkey FOREIGN KEY (transferId) REFERENCES stock_transfers(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_adjustmentId_fkey FOREIGN KEY (adjustmentId) REFERENCES stock_adjustments(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_stockCountId_fkey FOREIGN KEY (stockCountId) REFERENCES stock_counts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_reservationId_fkey FOREIGN KEY (reservationId) REFERENCES reservations(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_purchaseOrderId_fkey FOREIGN KEY (purchaseOrderId) REFERENCES purchase_orders(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT stock_movements_reversalOfMovementId_fkey FOREIGN KEY (reversalOfMovementId) REFERENCES stock_movements(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT stock_movements_companyId_movementNumber_key UNIQUE (companyId, movementNumber),
    CONSTRAINT chk_stock_movement_qty CHECK (quantity <> 0)
);

-- At most one reversal per movement (BR-001, REV-04)
CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_movements_reversal_unique ON stock_movements(reversalOfMovementId) WHERE reversalOfMovementId IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stock_movements_query_item ON stock_movements(companyId, itemId, occurredAt DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_query_wh ON stock_movements(companyId, warehouseId, occurredAt DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_query_lot ON stock_movements(companyId, lotId) WHERE lotId IS NOT NULL;

-- 15. Append-only WORM Trigger for stock_movements (REV-15 / INV-004: Never edit or delete posted movements)
CREATE OR REPLACE FUNCTION fn_stock_movements_append_only()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'stock_movements is append-only: updates and deletes are prohibited. Use linked compensating reversals.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_stock_movements_append_only ON stock_movements;
CREATE TRIGGER trg_stock_movements_append_only
BEFORE UPDATE OR DELETE ON stock_movements
FOR EACH ROW EXECUTE FUNCTION fn_stock_movements_append_only();
