-- ===========================================================================
-- B2 — Master Data (Phase B2)
-- FEMS-PLAN-BACKEND-001 §7.2 + FEMS-REVIEW-BACKEND-001 corrections
-- REV-10: Normalised UnitConversion (no JSON blob on Item)
-- REV-11: Lot holds immutable identity only; status lives on balance rows
-- REV-12: Single DocumentSequence entity
-- REV-25: CompanySettings includes timeZone for business clock
-- D-3 safe default: single currency (ETB), single company
-- D-5: English only; localisation reserved
-- ===========================================================================

-- This migration arrives ADDITIVELY on top of B1. No destructive operations.

-- ---------------------------------------------------------------------------
-- Supplier directory (PRD PUR-001/004/006 minimal — no RFQ/quotes/landed cost)
-- Created FIRST because Items references it
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
    id           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId    TEXT NOT NULL,
    code         TEXT NOT NULL,  -- unique per company
    name         TEXT NOT NULL,
    contactPerson TEXT,
    email        TEXT,
    phone        TEXT,
    address      TEXT,
    leadTimeDays INT,
    rating       INT,  -- 1-5
    status       TEXT NOT NULL DEFAULT 'approved', -- approved | under_review | blocked
    currency     TEXT,  -- e.g. "ETB" (D-3 safe default: single currency)
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT suppliers_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT suppliers_companyId_code_key UNIQUE (companyId, code)
);

CREATE INDEX IF NOT EXISTS idx_suppliers_companyId_status ON suppliers(companyId, status);

-- ---------------------------------------------------------------------------
-- Unit of measure definition (mass / volume / count families per REV-10 / FBE-005)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS unit_of_measures (
    id          TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId   TEXT NOT NULL,
    code        TEXT NOT NULL,  -- symbol, e.g. "kg", "L", "pcs", "drum"
    name        TEXT NOT NULL,  -- human label, e.g. "Kilogram", "Litre", "Pieces"
    family      TEXT NOT NULL,  -- "mass" | "volume" | "count"
    isBase      BOOLEAN NOT NULL DEFAULT FALSE, -- true if this is the base UoM for its family
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unit_of_measures_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT unit_of_measures_companyId_code_key UNIQUE (companyId, code)
);

CREATE INDEX IF NOT EXISTS idx_unit_of_measures_companyId_family ON unit_of_measures(companyId, family);

-- ---------------------------------------------------------------------------
-- Item master (PRD MD-001…007/009; types/erp.ts ItemMaster aligned)
-- Created AFTER unit_of_measures and suppliers (which it references)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS items (
    id                TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId         TEXT NOT NULL,
    code              TEXT NOT NULL,  -- unique per company
    name              TEXT NOT NULL,
    description       TEXT,
    type              TEXT NOT NULL,  -- raw_material | packaging | semi_finished | finished_good | consumable | spare_part
    category          TEXT,
    baseUomId         TEXT NOT NULL,
    secondaryUomId    TEXT,
    lifecycleStatus   TEXT NOT NULL DEFAULT 'draft', -- draft | active | blocked | obsolete | discontinued
    reorderPoint      DECIMAL(12, 4),
    safetyStock       DECIMAL(12, 4),
    minOrderQty       DECIMAL(12, 4),
    leadTimeDays      INT,
    shelfLifeDays     INT,
    batchTracking     TEXT NOT NULL DEFAULT 'none', -- mandatory | optional | none
    standardCost      DECIMAL(12, 2),
    preferredSupplierId TEXT,
    storageWarehouseId  TEXT,
    storageLocationId   TEXT,
    activeConcentration   DECIMAL(6, 4), -- e.g. 70% active SLES
    density               DECIMAL(6, 4), -- kg/L — used for density-dependent conversions
    specVersion         TEXT,
    created_at          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT items_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT items_baseUomId_fkey FOREIGN KEY (baseUomId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT items_secondaryUomId_fkey FOREIGN KEY (secondaryUomId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT items_preferredSupplierId_fkey FOREIGN KEY (preferredSupplierId) REFERENCES suppliers(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT items_companyId_code_key UNIQUE (companyId, code)
);

CREATE INDEX IF NOT EXISTS idx_items_companyId_type ON items(companyId, type);
CREATE INDEX IF NOT EXISTS idx_items_companyId_lifecycleStatus ON items(companyId, lifecycleStatus);

-- ---------------------------------------------------------------------------
-- Warehouse (PRD WH-001…008; MD-009 lifecycle — soft status, no hard delete)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS warehouses (
    id           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId    TEXT NOT NULL,
    factoryId    TEXT,
    code         TEXT NOT NULL,  -- unique per company
    name         TEXT NOT NULL,
    type         TEXT NOT NULL,  -- raw_materials | finished_goods | packaging | quarantine | general | spares
    totalCapacityM2 DECIMAL(10, 2),
    manager      TEXT,
    status       TEXT NOT NULL DEFAULT 'active', -- active | blocked
    isQuarantine BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT warehouses_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT warehouses_factoryId_fkey FOREIGN KEY (factoryId) REFERENCES factories(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT warehouses_companyId_code_key UNIQUE (companyId, code)
);

CREATE INDEX IF NOT EXISTS idx_warehouses_companyId_factoryId ON warehouses(companyId, factoryId);
CREATE INDEX IF NOT EXISTS idx_warehouses_companyId_status ON warehouses(companyId, status);

-- ---------------------------------------------------------------------------
-- Warehouse location / bin (corrected hierarchy per REVIEW §3.1)
-- A location belongs to exactly one warehouse; parentLocation enables aisle/rack/shelf/bin tree.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS locations (
    id            TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId     TEXT NOT NULL,
    warehouseId   TEXT NOT NULL,
    code          TEXT NOT NULL,  -- e.g. "R-01-A-03" - unique within warehouse
    parentId      TEXT,
    zone          TEXT,
    aisle         TEXT,
    rack          TEXT,
    shelf         TEXT,
    bin           TEXT,
    maxWeightKg   DECIMAL(10, 3),
    isQuarantineArea BOOLEAN NOT NULL DEFAULT FALSE,
    status        TEXT NOT NULL DEFAULT 'active', -- active | blocked
    created_at    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT locations_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT locations_warehouseId_fkey FOREIGN KEY (warehouseId) REFERENCES warehouses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT locations_parentId_fkey FOREIGN KEY (parentId) REFERENCES locations(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT locations_companyId_warehouseId_code_key UNIQUE (companyId, warehouseId, code)
);

CREATE INDEX IF NOT EXISTS idx_locations_companyId_warehouseId ON locations(companyId, warehouseId);
CREATE INDEX IF NOT EXISTS idx_locations_companyId_parentId ON locations(companyId, parentId);

-- ---------------------------------------------------------------------------
-- Normalised unit conversion (REV-10: replaces the JSON blob on Item)
-- Density-dependent conversions (isDensityDependent = true) use the item's
-- density rather than a fixed factor — they are NOT ordinary fixed factors.
-- Created AFTER unit_of_measures and items (which it references)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS unit_conversions (
    id                 TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId          TEXT NOT NULL,
    itemId             TEXT,  -- null = standard conversion applicable to all items; set = item-specific
    fromUomId          TEXT NOT NULL,
    toUomId            TEXT NOT NULL,
    factor             DECIMAL(12, 6) NOT NULL, -- multiplier: toUom = fromUom * factor
    isDensityDependent BOOLEAN NOT NULL DEFAULT FALSE,
    densityValue       DECIMAL(6, 4), -- density used when isDensityDependent (kg/L)
    effectiveFrom      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    effectiveTo        TIMESTAMP(3),
    status             TEXT NOT NULL DEFAULT 'active', -- active | suspended | retired
    created_at         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unit_conversions_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT unit_conversions_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT unit_conversions_fromUomId_fkey FOREIGN KEY (fromUomId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT unit_conversions_toUomId_fkey FOREIGN KEY (toUomId) REFERENCES unit_of_measures(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_unit_conversions_companyId_fromUomId_toUomId ON unit_conversions(companyId, fromUomId, toUomId);
CREATE INDEX IF NOT EXISTS idx_unit_conversions_companyId_itemId ON unit_conversions(companyId, itemId);

-- ---------------------------------------------------------------------------
-- Document sequence (REV-12: single entity, replaces duplicated NumberingSequence/DocumentSequence)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS document_sequences (
    id          TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId   TEXT NOT NULL,
    documentType TEXT NOT NULL,  -- e.g. "item", "warehouse", "grn", "transfer", "adjustment"
    prefix      TEXT NOT NULL,
    nextValue   INT NOT NULL DEFAULT 1,
    digitLength INT NOT NULL DEFAULT 4,
    periodKey   TEXT,  -- e.g. "2026-11" for monthly reset
    created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT document_sequences_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT document_sequences_companyId_documentType_periodKey_key UNIQUE (companyId, documentType, periodKey)
);

-- ---------------------------------------------------------------------------
-- Company settings (REV-25 business clock; D-3 currency)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_settings (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId       TEXT NOT NULL,
    timeZone        TEXT NOT NULL DEFAULT 'UTC',
    businessDayStart TEXT,  -- HH:MM
    defaultCurrencyId TEXT,  -- D-3: e.g. "ETB"
    costingMethod   TEXT,    -- standard | fifo | weighted_average — reserved, not enforced
    numberingPeriodPolicy TEXT,  -- monthly | yearly | none
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT company_settings_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT company_settings_companyId_key UNIQUE (companyId)
);

-- ---------------------------------------------------------------------------
-- Fiscal period (BR-011 closed-period posting validation; configured even if not enforced yet)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fiscal_periods (
    id        TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId TEXT NOT NULL,
    periodKey TEXT NOT NULL,  -- e.g. "2026-11"
    startDate TIMESTAMP(3) NOT NULL,
    endDate   TIMESTAMP(3) NOT NULL,
    status    TEXT NOT NULL DEFAULT 'open', -- open | closed
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fiscal_periods_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fiscal_periods_companyId_periodKey_key UNIQUE (companyId, periodKey)
);

-- ---------------------------------------------------------------------------
-- Lot - immutable identity only (REV-11). Status lives on balance rows;
-- lot-wide blocks live in LotRestriction (B3a). certificateRef etc. are
-- receipt-time attributes, not mutable status.
-- Created AFTER items (which it references)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lots (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId        TEXT NOT NULL,
    itemId           TEXT NOT NULL,
    lotNumber        TEXT NOT NULL,  -- unique per (company, item)
    supplierLotNumber TEXT,
    receiptDate      TIMESTAMP(3),
    manufacturingDate TIMESTAMP(3),
    expiryDate       TIMESTAMP(3),
    certificateRef   TEXT,
    created_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT lots_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT lots_itemId_fkey FOREIGN KEY (itemId) REFERENCES items(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT lots_companyId_itemId_key UNIQUE (companyId, itemId)
);

CREATE INDEX IF NOT EXISTS idx_lots_companyId_expiryDate ON lots(companyId, expiryDate);

-- ===========================================================================
-- End of B2 migration
-- ===========================================================================