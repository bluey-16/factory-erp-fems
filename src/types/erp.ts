// Factory ERP & Manufacturing Management System - Comprehensive Domain Types
// Aligned with FEMS-PRD-001 (PRD v1.0)

export type StockStatus = 'usable' | 'quarantined' | 'reserved' | 'damaged' | 'blocked' | 'in_transit' | 'expired';

export type ItemType = 
  | 'raw_material' 
  | 'packaging' 
  | 'semi_finished' 
  | 'finished_good' 
  | 'consumable' 
  | 'spare_part';

export type ItemLifecycleStatus = 'draft' | 'active' | 'blocked' | 'obsolete' | 'discontinued';

export interface UnitConversion {
  fromUnit: string;
  toUnit: string;
  factor: number; // e.g. 1 drum = 200 kg
  isDensityDependent?: boolean;
  densityValue?: number; // g/cm³ or kg/L
  effectiveDate?: string;
}

export interface ItemMaster {
  id: string;
  code: string;
  name: string;
  type: ItemType;
  category: string;
  description: string;
  baseUnit: string;
  secondaryUnit?: string;
  conversions?: UnitConversion[];
  lifecycleStatus: ItemLifecycleStatus;
  reorderPoint: number;
  safetyStock: number;
  minOrderQty: number;
  leadTimeDays: number;
  shelfLifeDays?: number;
  batchTracking: 'mandatory' | 'optional' | 'none';
  standardCost: number;
  preferredSupplierId?: string;
  storageWarehouseId?: string;
  storageLocation?: string;
  activeConcentration?: number; // e.g., 70% active SLES
  density?: number; // kg/L
  substituteItemIds?: string[];
  specVersion: string;
}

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
  status: StockStatus;
  supplierLotNumber?: string;
}

export type MovementType = 
  | 'goods_receipt' 
  | 'production_issue' 
  | 'production_return'
  | 'production_output' 
  | 'warehouse_transfer_out' 
  | 'warehouse_transfer_in' 
  | 'inventory_adjustment_pos' 
  | 'inventory_adjustment_neg' 
  | 'scrap_writeoff' 
  | 'sales_dispatch' 
  | 'customer_return' 
  | 'reversal';

export interface StockMovement {
  id: string;
  timestamp: string;
  movementType: MovementType;
  itemId: string;
  itemCode: string;
  itemName: string;
  warehouseId: string;
  locationId: string;
  lotNumber?: string;
  quantity: number;
  unit: string;
  referenceDocType: 'PO' | 'WO' | 'GRN' | 'SO' | 'ADJ' | 'TRF' | 'REV' | 'MNT' | 'WST' | 'CC';
  referenceDocId: string;
  actor: string;
  notes?: string;
  reversalOfMovementId?: string;
  costPerUnit: number;
  totalCost: number;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  factoryId: string;
  type: 'raw_materials' | 'finished_goods' | 'packaging' | 'quarantine' | 'general' | 'spares';
  totalCapacityM2: number;
  manager: string;
  locationsCount: number;
}

export interface WarehouseLocation {
  id: string;
  warehouseId: string;
  code: string; // e.g. R-01-A-03
  zone: string;
  aisle: string;
  rack: string;
  shelf: string;
  bin: string;
  maxWeightKg: number;
  isQuarantineArea?: boolean;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  rating: number; // 1-5
  status: 'approved' | 'under_review' | 'blocked';
  paymentTerms: string;
  currency: string;
  suppliedItemIds: string[];
}

export type PurchaseOrderStatus = 
  | 'draft' 
  | 'pending_approval' 
  | 'approved' 
  | 'sent_to_supplier' 
  | 'partially_received' 
  | 'received' 
  | 'cancelled';

export interface PurchaseOrderLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  orderedQty: number;
  receivedQty: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  needByDate: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  factoryId: string;
  status: PurchaseOrderStatus;
  createdDate: string;
  deliveryDate: string;
  approvedBy?: string;
  approvalDate?: string;
  totalAmount: number;
  currency: string;
  lines: PurchaseOrderLine[];
  notes?: string;
  grnNumbers: string[];
}

export interface GoodsReceiptNote {
  id: string;
  grnNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  receivedDate: string;
  receivedBy: string;
  status: 'draft' | 'inspected' | 'posted_to_inventory' | 'rejected';
  lines: {
    id: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    orderedQty: number;
    deliveredQty: number;
    acceptedQty: number;
    rejectedQty: number;
    unit: string;
    lotNumber: string;
    expiryDate?: string;
    qcStatus: 'passed' | 'pending' | 'failed';
    discrepancyNote?: string;
  }[];
}

export type FormulaStatus = 'draft' | 'under_review' | 'approved' | 'retired';

export interface FormulaLine {
  id: string;
  sequence: number;
  itemId: string;
  itemCode: string;
  itemName: string;
  componentType: 'raw_material' | 'process_input' | 'packaging';
  referenceQuantity: number; // based on referenceBatchSize
  unit: string;
  additionStage: string; // e.g. "Premix Tank", "Main Reactor", "Packaging Line"
  permittedTolerancePercent: number; // e.g. 1.5%
  isOptional?: boolean;
  notes?: string;
  activeConcentrationRequired?: number; // e.g. 70%
}

export interface Formula {
  id: string;
  code: string;
  name: string;
  targetItemId: string;
  targetItemCode: string;
  targetItemName: string;
  version: string;
  status: FormulaStatus;
  referenceBatchSize: number;
  batchUnit: string;
  expectedYieldPercent: number; // e.g. 98.5%
  permittedLossPercent: number; // e.g. 1.5%
  author: string;
  approvedBy?: string;
  approvalDate?: string;
  effectiveDate: string;
  supersededVersionId?: string;
  description: string;
  industryProfile: 'process_chemical' | 'soap_detergent' | 'food_beverage' | 'discrete_assembly';
  lines: FormulaLine[];
  packagingLines: FormulaLine[];
  laborHoursPerBatch: number;
  machineHoursPerBatch: number;
  standardBatchCost: number;
}

export type ProductionOrderStatus = 
  | 'draft' 
  | 'planned' 
  | 'approved' 
  | 'released' 
  | 'in_production' 
  | 'paused' 
  | 'quality_hold' 
  | 'completed' 
  | 'closed' 
  | 'cancelled';

export interface ProductionOrderComponent {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  theoreticalQty: number;
  reservedQty?: number;
  issuedQty: number;
  returnedQty: number;
  actualConsumedQty: number;
  unit: string;
  allocatedLotNumbers: string[];
  stage: string;
}

export interface ProductionOperation {
  id: string;
  sequence: number;
  name: string;
  workCenterId: string;
  workCenterName: string;
  status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'paused';
  plannedMinutes: number;
  actualMinutes: number;
  assignedOperator?: string;
  startedAt?: string;
  completedAt?: string;
  operatorNotes?: string;
}

export interface ProductionOrder {
  id: string;
  orderNumber: string;
  factoryId: string;
  targetItemId: string;
  targetItemCode: string;
  targetItemName: string;
  formulaId: string;
  formulaVersion: string;
  status: ProductionOrderStatus;
  plannedQuantity: number;
  targetUnit: string;
  scaleFactor: number;
  actualGoodOutputQty: number;
  rejectedQty: number;
  scrapQty: number;
  assignedLotNumber: string;
  scheduledStartDate: string;
  scheduledEndDate: string;
  actualStartDate?: string;
  actualEndDate?: string;
  components: ProductionOrderComponent[];
  operations: ProductionOperation[];
  targetWarehouseId: string;
  targetLocationId: string;
  createdBy: string;
  approvedBy?: string;
  qualityStatus: 'pending' | 'passed' | 'quarantined' | 'failed';
  notes?: string;
  standardCostEstimate: number;
  actualCostRecorded: number;
}

export interface QualityInspection {
  id: string;
  inspectionNumber: string;
  type: 'incoming_grn' | 'in_process' | 'final_product';
  referenceType: 'GRN' | 'WO' | 'LOT';
  referenceId: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  lotNumber: string;
  inspector: string;
  inspectionDate: string;
  status: 'passed' | 'failed' | 'conditional_release' | 'quarantine';
  checks: {
    id: string;
    parameter: string;
    targetValue: string;
    measuredValue: string;
    unit?: string;
    minTolerance?: number;
    maxTolerance?: number;
    passed: boolean;
  }[];
  dispositionNotes: string;
  authorizedBy?: string;
}

export interface NonConformanceRecord {
  id: string;
  ncrNumber: string;
  inspectionId: string;
  itemId: string;
  itemCode: string;
  lotNumber: string;
  severity: 'minor' | 'major' | 'critical';
  defectCategory: 'contamination' | 'viscosity' | 'packaging_defect' | 'weight_variance' | 'microbial' | 'label_error';
  description: string;
  rootCauseAnalysis: string;
  correctiveAction: string;
  assignedTo: string;
  status: 'open' | 'investigating' | 'capa_pending' | 'resolved';
  resolvedDate?: string;
}

export interface Equipment {
  id: string;
  code: string;
  name: string;
  category: 'reactor' | 'mixer' | 'extruder' | 'packaging_line' | 'boiler' | 'chiller';
  factoryId: string;
  workCenterId: string;
  status: 'operational' | 'in_use' | 'maintenance_scheduled' | 'breakdown' | 'offline';
  lastMaintenanceDate: string;
  nextMaintenanceDate: string;
  runtimeHours: number;
  oeePercent: number; // e.g. 84.5%
  availabilityPercent: number;
  performancePercent: number;
  qualityPercent: number;
  manufacturer: string;
  serialNumber: string;
  installedYear: number;
}

export interface MaintenanceWorkOrder {
  id: string;
  workOrderNumber: string;
  equipmentId: string;
  equipmentName: string;
  type: 'preventive' | 'corrective' | 'emergency';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  description: string;
  scheduledDate: string;
  completedDate?: string;
  assignedTechnician: string;
  downtimeHours: number;
  sparePartsUsed: {
    itemId: string;
    itemName: string;
    quantity: number;
    cost: number;
  }[];
  totalCost: number;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  shippingAddress: string;
  creditLimit: number;
  paymentTerms: string;
  status: 'active' | 'on_hold';
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  orderDate: string;
  deliveryDate: string;
  status: 'draft' | 'confirmed' | 'reserved' | 'picking' | 'dispatched' | 'delivered';
  lines: {
    id: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    orderedQty: number;
    allocatedQty: number;
    unit: string;
    unitPrice: number;
    total: number;
  }[];
  totalAmount: number;
  shippingAddress: string;
}

export interface CustomerDispatch {
  id: string;
  dispatchNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  customerName: string;
  dispatchDate: string;
  carrier: string;
  trackingNumber: string;
  status: 'in_transit' | 'delivered' | 'returned';
  lines: {
    itemId: string;
    itemCode: string;
    lotNumber: string;
    shippedQty: number;
    unit: string;
  }[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: string;
  module: string;
  action: 'create' | 'update' | 'delete' | 'approve' | 'reject' | 'post' | 'reverse' | 'status_change';
  entityType: string;
  entityId: string;
  entityCode?: string;
  summary: string;
  details?: {
    field: string;
    oldValue: any;
    newValue: any;
  }[];
  ipAddress: string;
}

export interface SystemNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  module: string;
  read: boolean;
  linkUrl?: string;
}

export interface RolePermission {
  module: string;
  canRead: boolean;
  canCreate: boolean;
  canApprove: boolean;
  canPost: boolean;
  canAdmin: boolean;
}

export interface RoleDefinition {
  id: string;
  roleKey: string;
  name: string;
  description: string;
  isSystemRole: boolean;
  permissions: RolePermission[];
}

export type ModuleAccessLevel = 'none' | 'viewer' | 'editor' | 'operator' | 'approver' | 'manager';

export interface ModuleManagerAssignment {
  moduleKey: string;
  moduleName: string;
  managerUserId: string;
  managerName: string;
  managerEmail: string;
  department: string;
  approvalLimitAmount?: number;
  lastUpdated: string;
}

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  factoryId: string;
  department: string;
  avatarUrl?: string;
  status: 'active' | 'suspended';
  lastLogin?: string;
  passwordChangedAt?: string;
  emailVerified?: boolean;
  assignedManagerId?: string;
  assignedManagerName?: string;
  moduleAccess?: Record<string, ModuleAccessLevel>;
  moduleAssignedManagers?: Record<string, string>;
  emailPreferences?: {
    approvals: boolean;
    lowStock: boolean;
    qualityAlerts: boolean;
    productionDelays: boolean;
  };
}

export interface ScrapWasteRecord {
  id: string;
  recordNumber: string;
  date: string;
  productionOrderId?: string;
  workOrderNumber?: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  lotNumber?: string;
  quantity: number;
  unit: string;
  scrapReason: 'start_up_loss' | 'contamination' | 'off_spec' | 'equipment_jam' | 'packaging_defect' | 'operator_error' | 'cleaning_purge';
  costImpact: number;
  recordedBy: string;
  actionTaken: 'disposed' | 'rework' | 'regrind_reslurry' | 'salvage';
  reworkOrderId?: string;
  notes?: string;
}

export interface ReworkOrder {
  id: string;
  orderNumber: string;
  originalLotNumber: string;
  sourceScrapRecordId?: string;
  targetItemId: string;
  targetItemCode: string;
  targetItemName: string;
  quantityToRework: number;
  unit: string;
  reworkProcedure: string;
  status: 'planned' | 'in_progress' | 'completed' | 'scrapped';
  createdAt: string;
  assignedTo: string;
  goodYieldQty?: number;
  scrapResidualQty?: number;
}

export interface CycleCountRecord {
  id: string;
  countNumber: string;
  warehouseId: string;
  locationId: string;
  countDate: string;
  countedBy: string;
  status: 'draft' | 'pending_approval' | 'posted' | 'cancelled';
  items: {
    itemId: string;
    itemCode: string;
    itemName: string;
    lotNumber?: string;
    systemOnHand: number;
    countedOnHand: number;
    varianceQty: number;
    varianceCost: number;
    unit: string;
    reasonCode?: string;
  }[];
  totalVarianceCost: number;
  approvedBy?: string;
}

export interface CompanySettings {
  companyName: string;
  plantName: string;
  plantCode: string;
  address: string;
  currency: string;
  taxNumber: string;
  fiscalYearStart: string;
  timeZone: string;
  barcodeFormat: 'GS1-128' | 'Code-128' | 'QR-Code';
  costingMethod: 'standard' | 'fifo' | 'weighted_average';
  autoQuarantineOnQCFail: boolean;
  strictReservationBeforeIssue: boolean;
}

export interface DocumentNumberingSequence {
  module: string;
  prefix: string;
  nextNumber: number;
  digitLength: number;
  example: string;
}
