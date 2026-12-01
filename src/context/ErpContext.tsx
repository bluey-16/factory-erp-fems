// ERP Global State & Reactive Service Layer
// Manages coherent demo state, auditable mutations, and role-based views

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  AuditLogEntry,
  Customer,
  CustomerDispatch,
  Equipment,
  Formula,
  GoodsReceiptNote,
  InventoryBalance,
  ItemMaster,
  MaintenanceWorkOrder,
  NonConformanceRecord,
  ProductionOrder,
  ProductionOrderComponent,
  ProductionOrderStatus,
  PurchaseOrder,
  PurchaseOrderLine,
  QualityInspection,
  SalesOrder,
  RoleDefinition,
  RolePermission,
  StockMovement,
  Supplier,
  SystemNotification,
  UserAccount,
  Warehouse,
  WarehouseLocation,
  ModuleManagerAssignment,
  ModuleAccessLevel,
  ScrapWasteRecord,
  ReworkOrder,
  CycleCountRecord,
  CompanySettings,
  DocumentNumberingSequence,
} from '../types/erp';
import { explodeFormulaToOrderComponents } from '../services/formulaEngine';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_CUSTOMERS,
  INITIAL_DISPATCHES,
  INITIAL_EQUIPMENT,
  INITIAL_FACTORIES,
  INITIAL_FORMULAS,
  INITIAL_GRNS,
  INITIAL_INVENTORY_BALANCES,
  INITIAL_ITEMS,
  INITIAL_LOCATIONS,
  INITIAL_MAINTENANCE_ORDERS,
  INITIAL_MODULE_MANAGERS,
  INITIAL_NCRS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTION_ORDERS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_QUALITY_INSPECTIONS,
  INITIAL_ROLES,
  INITIAL_SALES_ORDERS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_SUPPLIERS,
  INITIAL_USERS,
  INITIAL_WAREHOUSES,
  INITIAL_SCRAP_RECORDS,
  INITIAL_REWORK_ORDERS,
  INITIAL_CYCLE_COUNTS,
  INITIAL_COMPANY_SETTINGS,
  INITIAL_NUMBERING_SEQUENCES,
} from '../data/initialData';

interface ErpContextType {
  // Context scope
  currentFactoryId: string;
  setCurrentFactoryId: (id: string) => void;
  currentWarehouseId: string;
  setCurrentWarehouseId: (id: string) => void;
  currentUser: UserAccount;
  setCurrentUser: (user: UserAccount) => void;
  allUsers: UserAccount[];

  // Entities
  items: ItemMaster[];
  itemsMap: Map<string, ItemMaster>;
  inventoryBalances: InventoryBalance[];
  stockMovements: StockMovement[];
  warehouses: Warehouse[];
  locations: WarehouseLocation[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  grns: GoodsReceiptNote[];
  formulas: Formula[];
  productionOrders: ProductionOrder[];
  inspections: QualityInspection[];
  ncrs: NonConformanceRecord[];
  equipment: Equipment[];
  maintenanceOrders: MaintenanceWorkOrder[];
  customers: Customer[];
  salesOrders: SalesOrder[];
  dispatches: CustomerDispatch[];
  scrapRecords: ScrapWasteRecord[];
  reworkOrders: ReworkOrder[];
  cycleCounts: CycleCountRecord[];
  companySettings: CompanySettings;
  numberingSequences: DocumentNumberingSequence[];
  auditLog: AuditLogEntry[];
  notifications: SystemNotification[];
  roles: RoleDefinition[];
  moduleManagers: ModuleManagerAssignment[];

  // Master Data
  createItem: (data: Partial<ItemMaster>) => ItemMaster;
  updateItem: (id: string, data: Partial<ItemMaster>) => void;

  // Warehouses & Locations
  createWarehouse: (data: Partial<Warehouse>) => Warehouse;
  createLocation: (data: Partial<WarehouseLocation>) => WarehouseLocation;

  // Procurement
  createPurchaseOrder: (data: {
    supplierId: string;
    deliveryDate: string;
    lines: { itemId: string; orderedQty: number; unitPrice: number; needByDate: string }[];
    notes?: string;
  }) => PurchaseOrder;
  cancelPurchaseOrder: (poId: string) => void;

  // Formulas & Engineering
  createFormulaDraft: (data: Partial<Formula>) => Formula;
  updateFormula: (formulaId: string, data: Partial<Formula>) => void;
  approveFormula: (formulaId: string) => void;

  // Waste, Scrap & Rework
  logScrapWasteRecord: (data: Omit<ScrapWasteRecord, 'id' | 'recordNumber'>) => ScrapWasteRecord;
  createReworkOrder: (data: Omit<ReworkOrder, 'id' | 'orderNumber' | 'createdAt' | 'status'>) => ReworkOrder;
  updateReworkOrderStatus: (id: string, status: ReworkOrder['status'], goodYield?: number, scrapResidual?: number) => void;

  // Sales Orders & Dispatches
  createSalesOrder: (data: {
    customerId: string;
    deliveryDate: string;
    shippingAddress: string;
    lines: { itemId: string; orderedQty: number; unitPrice: number }[];
  }) => SalesOrder;
  allocateSalesOrderStock: (salesOrderId: string) => { success: boolean; message: string; allocatedLines: number };
  dispatchSalesOrder: (data: {
    salesOrderId: string;
    carrier: string;
    trackingNumber: string;
    lines: { itemId: string; lotNumber: string; shippedQty: number }[];
  }) => CustomerDispatch;

  // Equipment & Maintenance
  scheduleMaintenanceOrder: (data: {
    equipmentId: string;
    type: MaintenanceWorkOrder['type'];
    priority: MaintenanceWorkOrder['priority'];
    description: string;
    scheduledDate: string;
    assignedTechnician: string;
    sparePartsUsed?: { itemId: string; itemName: string; quantity: number; cost: number }[];
  }) => MaintenanceWorkOrder;
  completeMaintenanceOrder: (id: string, downtimeHours: number, notes?: string) => void;
  logEquipmentBreakdown: (equipmentId: string, description: string) => void;

  // Cycle Counting & Physical Inventory
  postCycleCountVariance: (data: {
    warehouseId: string;
    locationId: string;
    items: { itemId: string; countedQty: number; lotNumber?: string; reasonCode?: string }[];
  }) => CycleCountRecord;

  // System Configuration
  updateCompanySettings: (settings: Partial<CompanySettings>) => void;
  updateNumberingSequence: (module: string, prefix: string, nextNumber: number) => void;

  // User & Role Management
  createUser: (userData: Partial<UserAccount>, tempPassword?: string) => void;
  updateUser: (userId: string, data: Partial<UserAccount>) => void;
  updateUserPassword: (userId: string, newPassword: string) => boolean;
  updateUserEmail: (userId: string, newEmail: string) => void;
  toggleUserStatus: (userId: string) => void;
  updateRolePermissions: (roleId: string, permissions: RolePermission[]) => void;
  createRole: (roleData: Omit<RoleDefinition, 'id'>) => void;
  updateUserModuleAccess: (
    userId: string,
    moduleAccess: Record<string, ModuleAccessLevel>,
    moduleAssignedManagers?: Record<string, string>,
    assignedManagerId?: string,
    assignedManagerName?: string
  ) => void;
  updateModuleManager: (moduleKey: string, managerUserId: string, limitAmount?: number) => void;

  // Interactive Actions
  createDraftProductionOrder: (data: Partial<ProductionOrder>) => ProductionOrder;
  approveProductionOrder: (orderId: string) => void;
  releaseProductionOrder: (orderId: string) => void;
  updateProductionOrderStatus: (orderId: string, status: ProductionOrderStatus) => void;
  rescheduleProductionOrder: (orderId: string, scheduledStartDate: string, scheduledEndDate: string, workCenterId?: string) => void;
  updateOperationStatus: (orderId: string, opId: string, status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'paused') => void;
  reserveOrderComponents: (orderId: string) => { success: boolean; message: string; reservedCount: number };
  issueComponentMaterial: (data: {
    orderId: string;
    componentId: string;
    inventoryBalanceId: string;
    quantityToIssue: number;
  }) => { success: boolean; message: string; movementId?: string };
  issueAllEligibleComponents: (orderId: string) => { success: boolean; issuedCount: number; message: string; errors: string[] };
  recordProductionOutput: (orderId: string, goodQty: number, rejectedQty: number, scrapQty: number) => { success: boolean; message: string };
  
  createStockAdjustment: (data: {
    itemId: string;
    warehouseId: string;
    locationId: string;
    quantity: number;
    unit: string;
    reason: string;
    lotNumber?: string;
  }) => void;
  
  createStockTransfer: (data: {
    itemId: string;
    fromWarehouseId: string;
    fromLocationId: string;
    toWarehouseId: string;
    toLocationId: string;
    quantity: number;
    lotNumber?: string;
    inTransit?: boolean;
  }) => void;

  // Smart Lab Solutions Phase 1 Inventory Operations
  recordGoodsReceipt: (data: {
    itemId: string;
    quantity: number;
    unit: string;
    warehouseId: string;
    locationId: string;
    supplierId?: string;
    supplierName?: string;
    poNumber?: string;
    lotNumber?: string;
    supplierLotNumber?: string;
    expiryDate?: string;
    requiresQcInspection?: boolean;
    notes?: string;
  }) => { success: boolean; message: string; grnNumber: string; movementId: string };

  recordMaterialReturn: (data: {
    orderId: string;
    componentId: string;
    quantityToReturn: number;
    warehouseId: string;
    locationId: string;
    lotNumber?: string;
    reason?: string;
  }) => { success: boolean; message: string; movementId?: string };

  reverseStockMovement: (
    movementId: string,
    reason: string
  ) => { success: boolean; message: string; reversalMovementId?: string };

  completeInTransitTransfer: (
    balanceId: string,
    toLocationId?: string
  ) => { success: boolean; message: string };

  approvePurchaseOrder: (poId: string) => void;
  createPurchaseRequisition: (itemId: string, quantity: number, needByDate: string) => void;
  createBulkReplenishmentOrders: (
    suggestions: { itemId: string; quantity: number; needByDate: string; reason?: string }[]
  ) => number;
  postGrnToInventory: (grnId: string) => void;
  
  recordInspectionResult: (
    inspectionId: string,
    status: 'passed' | 'failed' | 'conditional_release' | 'quarantine',
    dispositionNotes: string
  ) => void;
  recordBatchInspection: (data: {
    type?: 'incoming_grn' | 'in_process' | 'final_product';
    referenceType: 'GRN' | 'WO' | 'LOT';
    referenceId: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    lotNumber: string;
    inspector: string;
    status: 'passed' | 'failed' | 'conditional_release' | 'quarantine';
    checks: QualityInspection['checks'];
    dispositionNotes: string;
    ncrDetails?: {
      severity: 'minor' | 'major' | 'critical';
      defectCategory: 'contamination' | 'viscosity' | 'packaging_defect' | 'weight_variance' | 'microbial' | 'label_error';
      description: string;
      rootCauseAnalysis: string;
      correctiveAction: string;
    };
  }) => QualityInspection;
  executeRecallContainment: (suspectLotNumber: string, reason: string) => {
    impactedBalancesCount: number;
    quarantinedQtyTotal: number;
    impactedOrdersCount: number;
    impactedDispatchesCount: number;
  };

  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  updateItemStandardCost: (itemId: string, newStandardCost: number) => void;
  resetAllDemoData: () => void;
}

const ErpContext = createContext<ErpContextType | undefined>(undefined);

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentFactoryId, setCurrentFactoryId] = useState<string>('FAC-01');
  const [currentWarehouseId, setCurrentWarehouseId] = useState<string>('ALL');
  const [allUsers, setAllUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserAccount>(INITIAL_USERS[0]);
  const [roles, setRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [moduleManagers, setModuleManagers] = useState<ModuleManagerAssignment[]>(INITIAL_MODULE_MANAGERS);

  const [items, setItems] = useState<ItemMaster[]>(INITIAL_ITEMS);
  const [inventoryBalances, setInventoryBalances] = useState<InventoryBalance[]>(INITIAL_INVENTORY_BALANCES);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(INITIAL_STOCK_MOVEMENTS);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(INITIAL_WAREHOUSES);
  const [locations, setLocations] = useState<WarehouseLocation[]>(INITIAL_LOCATIONS);
  const [suppliers, setSuppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(INITIAL_PURCHASE_ORDERS);
  const [grns, setGrns] = useState<GoodsReceiptNote[]>(INITIAL_GRNS);
  const [formulas, setFormulas] = useState<Formula[]>(INITIAL_FORMULAS);
  const [productionOrders, setProductionOrders] = useState<ProductionOrder[]>(() => {
    const initItemsMap = new Map<string, ItemMaster>(INITIAL_ITEMS.map((i) => [i.id, i]));
    return INITIAL_PRODUCTION_ORDERS.map((order) => {
      if ((!order.components || order.components.length === 0) && order.formulaId) {
        const formula = INITIAL_FORMULAS.find((f) => f.id === order.formulaId);
        if (formula) {
          try {
            const comps = explodeFormulaToOrderComponents(
              formula,
              order.plannedQuantity,
              INITIAL_INVENTORY_BALANCES,
              initItemsMap
            );
            return { ...order, components: comps };
          } catch {
            return order;
          }
        }
      }
      return order;
    });
  });
  const [inspections, setInspections] = useState<QualityInspection[]>(INITIAL_QUALITY_INSPECTIONS);
  const [ncrs, setNcrs] = useState<NonConformanceRecord[]>(INITIAL_NCRS);
  const [equipment, setEquipment] = useState<Equipment[]>(INITIAL_EQUIPMENT);
  const [maintenanceOrders, setMaintenanceOrders] = useState<MaintenanceWorkOrder[]>(INITIAL_MAINTENANCE_ORDERS);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>(INITIAL_SALES_ORDERS);
  const [dispatches, setDispatches] = useState<CustomerDispatch[]>(INITIAL_DISPATCHES);
  const [scrapRecords, setScrapRecords] = useState<ScrapWasteRecord[]>(INITIAL_SCRAP_RECORDS);
  const [reworkOrders, setReworkOrders] = useState<ReworkOrder[]>(INITIAL_REWORK_ORDERS);
  const [cycleCounts, setCycleCounts] = useState<CycleCountRecord[]>(INITIAL_CYCLE_COUNTS);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(INITIAL_COMPANY_SETTINGS);
  const [numberingSequences, setNumberingSequences] = useState<DocumentNumberingSequence[]>(INITIAL_NUMBERING_SEQUENCES);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOG);
  const [notifications, setNotifications] = useState<SystemNotification[]>(INITIAL_NOTIFICATIONS);

  // Fast map lookup
  const itemsMap = React.useMemo(() => {
    const map = new Map<string, ItemMaster>();
    items.forEach((i) => map.set(i.id, i));
    return map;
  }, [items]);

  const logAudit = (
    module: string,
    action: AuditLogEntry['action'],
    entityType: string,
    entityId: string,
    entityCode: string,
    summary: string
  ) => {
    const newEntry: AuditLogEntry = {
      id: `AUD-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: currentUser.role,
      module,
      action,
      entityType,
      entityId,
      entityCode,
      summary,
      ipAddress: '192.168.10.45',
    };
    setAuditLog((prev) => [newEntry, ...prev]);
  };

  const addNotification = (title: string, message: string, severity: SystemNotification['severity'], module: string, linkUrl?: string) => {
    const notif: SystemNotification = {
      id: `NOTIF-${Date.now().toString().slice(-6)}`,
      timestamp: 'Just now',
      title,
      message,
      severity,
      module,
      read: false,
      linkUrl,
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  // 1. Create Draft Production Order (PRD Section 6 Workflow Step 10 & 11)
  const createDraftProductionOrder = (data: Partial<ProductionOrder>): ProductionOrder => {
    // Phase 1 Requirements:
    // 1. Resolves the selected formula and exact approved version.
    const formulaId = data.formulaId || 'FORM-DISH-01';
    const targetFormula = formulas.find((f) => f.id === formulaId);
    if (!targetFormula) {
      throw new Error(`Formula with ID "${formulaId}" could not be resolved.`);
    }

    // Only approved formulas are authorized
    if (targetFormula.status !== 'approved') {
      throw new Error(
        `Cannot create production order from formula "${targetFormula.code}" because its status is "${targetFormula.status}". Only approved formula versions are authorized for manufacturing release.`
      );
    }

    // Exact version match validation if specified
    if (data.formulaVersion && data.formulaVersion !== targetFormula.version) {
      throw new Error(
        `Requested formula version "${data.formulaVersion}" does not match approved formula "${targetFormula.code}" version "${targetFormula.version}".`
      );
    }

    const plannedQty = Number(data.plannedQuantity) || targetFormula.referenceBatchSize || 1000;
    if (plannedQty <= 0) {
      throw new Error('Planned production quantity must be greater than zero.');
    }

    const scaleFactor = Number((plannedQty / targetFormula.referenceBatchSize).toFixed(3));

    // 2. Calculates component requirements using the existing formula engine
    // 3. Creates populated, typed production-order component allocations
    let orderComponents: ProductionOrderComponent[] = [];
    if (data.components && data.components.length > 0) {
      orderComponents = data.components;
    } else {
      orderComponents = explodeFormulaToOrderComponents(
        targetFormula,
        plannedQty,
        inventoryBalances,
        itemsMap
      );
    }

    // 5. Does not accept empty component arrays when the selected formula requires components
    const formulaRequiresComponents =
      (targetFormula.lines && targetFormula.lines.length > 0) ||
      (targetFormula.packagingLines && targetFormula.packagingLines.length > 0);

    if (formulaRequiresComponents && orderComponents.length === 0) {
      throw new Error(
        `Formula ${targetFormula.code} requires raw material or packaging components, but exploded component list is empty.`
      );
    }

    // Validate each component specification
    for (const comp of orderComponents) {
      if (!comp.itemId || !comp.unit || comp.theoreticalQty <= 0) {
        throw new Error(
          `Invalid component specification for "${comp.itemName || comp.itemId}": must have valid item ID, unit, and positive theoretical quantity.`
        );
      }
    }

    const stdCostEstimate = data.standardCostEstimate && data.standardCostEstimate > 0
      ? data.standardCostEstimate
      : Number((targetFormula.standardBatchCost * scaleFactor).toFixed(2));

    const orderNum = `WO-2026-${(100 + productionOrders.length).toString()}`;
    const newOrder: ProductionOrder = {
      id: orderNum,
      orderNumber: orderNum,
      factoryId: currentFactoryId,
      targetItemId: targetFormula.targetItemId,
      targetItemCode: targetFormula.targetItemCode,
      targetItemName: targetFormula.targetItemName,
      formulaId: targetFormula.id,
      formulaVersion: targetFormula.version,
      status: 'draft',
      plannedQuantity: plannedQty,
      targetUnit: targetFormula.batchUnit,
      scaleFactor,
      actualGoodOutputQty: 0,
      rejectedQty: 0,
      scrapQty: 0,
      assignedLotNumber: `LOT-FG-${Date.now().toString().slice(-6)}`,
      scheduledStartDate: data.scheduledStartDate || new Date().toISOString(),
      scheduledEndDate: data.scheduledEndDate || new Date(Date.now() + 86400000 * 2).toISOString(),
      targetWarehouseId: data.targetWarehouseId || 'WH-FG-01',
      targetLocationId: data.targetLocationId || 'LOC-FG-BAY-01',
      createdBy: `${currentUser.name} (${currentUser.role})`,
      qualityStatus: 'pending',
      standardCostEstimate: stdCostEstimate,
      actualCostRecorded: 0,
      notes: data.notes || `Created from formula ${targetFormula.code} v${targetFormula.version}`,
      components: orderComponents,
      operations: data.operations && data.operations.length > 0 ? data.operations : [
        {
          id: 'OP-01',
          sequence: 1,
          name: 'Ingredient Preparation & Premixing',
          workCenterId: 'WC-REACTOR-01',
          workCenterName: 'Primary Mixing Vessel R-101',
          status: 'pending',
          plannedMinutes: 120,
          actualMinutes: 0,
        },
        {
          id: 'OP-02',
          sequence: 2,
          name: 'Main Reactor Processing & Neutralization',
          workCenterId: 'WC-REACTOR-01',
          workCenterName: 'Primary Mixing Vessel R-101',
          status: 'pending',
          plannedMinutes: 180,
          actualMinutes: 0,
        },
        {
          id: 'OP-03',
          sequence: 3,
          name: 'Filling, Capping & Automated Packaging',
          workCenterId: 'WC-LINE-FILL-01',
          workCenterName: 'Automatic Bottling Line L-01',
          status: 'pending',
          plannedMinutes: 240,
          actualMinutes: 0,
        },
      ],
    };

    setProductionOrders((prev) => [newOrder, ...prev]);
    logAudit(
      'Production Planning',
      'create',
      'ProductionOrder',
      newOrder.id,
      newOrder.orderNumber,
      `Draft production order ${newOrder.orderNumber} created for ${newOrder.plannedQuantity} ${newOrder.targetUnit} (${orderComponents.length} components exploded) using formula ${newOrder.formulaId} v${newOrder.formulaVersion}.`
    );
    addNotification(
      'Draft Work Order Created',
      `Work order ${newOrder.orderNumber} created with ${orderComponents.length} exploded components for ${newOrder.targetItemName}.`,
      'info',
      'Production',
      '/production'
    );
    return newOrder;
  };

  // 2. Approve Production Order
  const approveProductionOrder = (orderId: string) => {
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          return {
            ...order,
            status: 'approved',
            approvedBy: `${currentUser.name} (${currentUser.role})`,
          };
        }
        return order;
      })
    );
    logAudit('Production Planning', 'approve', 'ProductionOrder', orderId, orderId, `Production order ${orderId} approved by ${currentUser.name}.`);
    addNotification('Production Order Approved', `Order ${orderId} approved and ready for release.`, 'info', 'Production');
  };

  // 3. Release Production Order (Locks formula and issues reservations)
  const releaseProductionOrder = (orderId: string) => {
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          return {
            ...order,
            status: 'released',
          };
        }
        return order;
      })
    );
    logAudit('Production Planning', 'status_change', 'ProductionOrder', orderId, orderId, `Production order ${orderId} released to factory floor.`);
    addNotification('Production Order Released', `Order ${orderId} is now active on the shop floor.`, 'info', 'Production');
  };

  // 3b. Update Status directly from Visual Scheduler or Kanban board
  const updateProductionOrderStatus = (orderId: string, status: ProductionOrderStatus) => {
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          return {
            ...order,
            status,
            actualStartDate:
              status === 'in_production' && !order.actualStartDate
                ? new Date().toISOString()
                : order.actualStartDate,
            actualEndDate:
              status === 'completed' && !order.actualEndDate
                ? new Date().toISOString()
                : order.actualEndDate,
          };
        }
        return order;
      })
    );
    logAudit(
      'Production Planning',
      'status_change',
      'ProductionOrder',
      orderId,
      orderId,
      `Work order ${orderId} status changed to ${status.replace(/_/g, ' ')} via Scheduler.`
    );
    addNotification(
      'Work Order Updated',
      `Order ${orderId} is now ${status.replace(/_/g, ' ')}.`,
      'info',
      'Production',
      '/production'
    );
  };

  // 3c. Reschedule Order (Timeline dragging / date adjusting)
  const rescheduleProductionOrder = (
    orderId: string,
    scheduledStartDate: string,
    scheduledEndDate: string,
    workCenterId?: string
  ) => {
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          const updatedOps = workCenterId
            ? order.operations.map((op) => ({ ...op, workCenterId }))
            : order.operations;
          return {
            ...order,
            scheduledStartDate,
            scheduledEndDate,
            operations: updatedOps,
          };
        }
        return order;
      })
    );
    logAudit(
      'Production Planning',
      'update',
      'ProductionOrder',
      orderId,
      orderId,
      `Work order ${orderId} rescheduled to ${scheduledStartDate.slice(0, 10)} - ${scheduledEndDate.slice(0, 10)}.`
    );
    addNotification(
      'Schedule Updated',
      `Order ${orderId} schedule adjusted.`,
      'info',
      'Production',
      '/production'
    );
  };

  // 4. Update Operation Status on Shop Floor
  const updateOperationStatus = (
    orderId: string,
    opId: string,
    status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'paused'
  ) => {
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          const updatedOps = order.operations.map((op) => {
            if (op.id === opId) {
              return {
                ...op,
                status,
                assignedOperator: op.assignedOperator || currentUser.name,
                startedAt: status === 'in_progress' ? new Date().toISOString() : op.startedAt,
                completedAt: status === 'completed' ? new Date().toISOString() : op.completedAt,
              };
            }
            return op;
          });
          const hasInProgress = updatedOps.some((o) => o.status === 'in_progress');
          const allCompleted = updatedOps.every((o) => o.status === 'completed');
          const newOrderStatus = allCompleted ? 'completed' : hasInProgress ? 'in_production' : order.status;

          return {
            ...order,
            operations: updatedOps,
            status: newOrderStatus,
          };
        }
        return order;
      })
    );
    logAudit('Shop Floor Execution', 'status_change', 'ProductionOperation', opId, opId, `Work order ${orderId} operation updated to ${status}.`);
  };

  // 4b. Reserve Order Components (Allocates eligible warehouse lots)
  const reserveOrderComponents = (
    orderId: string
  ): { success: boolean; message: string; reservedCount: number } => {
    const order = productionOrders.find((o) => o.id === orderId);
    if (!order) {
      return { success: false, message: `Production order ${orderId} not found.`, reservedCount: 0 };
    }
    if (order.status === 'completed' || order.status === 'closed' || order.status === 'cancelled') {
      return { success: false, message: `Cannot reserve materials for order in status "${order.status}".`, reservedCount: 0 };
    }

    let totalReservedItems = 0;
    const balanceUpdates = new Map<string, number>();
    const componentUpdates = new Map<string, { additionalReserved: number; lots: string[] }>();
    const todayIso = new Date().toISOString().split('T')[0];

    for (const comp of order.components) {
      const alreadyCommitted = (comp.reservedQty || 0) + comp.issuedQty;
      const need = Math.max(0, Number((comp.theoreticalQty - alreadyCommitted).toFixed(2)));
      if (need <= 0) continue;

      let remainingToReserve = need;
      const allocatedLots: string[] = [];

      const eligibleBalances = inventoryBalances.filter((b) => {
        if (b.itemId !== comp.itemId) return false;
        if (b.status === 'quarantined' || b.quarantined > 0) return false;
        if (b.status === 'blocked' || b.blocked > 0) return false;
        if (b.status === 'damaged' || b.status === 'expired') return false;
        if (b.expiryDate && b.expiryDate < todayIso) return false;
        const currentAddition = balanceUpdates.get(b.id) || 0;
        const netUsable = Math.max(0, b.onHand - b.reserved - b.quarantined - b.blocked - currentAddition);
        return netUsable > 0;
      });

      for (const bal of eligibleBalances) {
        if (remainingToReserve <= 0) break;
        const currentAddition = balanceUpdates.get(bal.id) || 0;
        const netUsable = Math.max(0, bal.onHand - bal.reserved - bal.quarantined - bal.blocked - currentAddition);
        const canTake = Math.min(remainingToReserve, netUsable);
        if (canTake > 0) {
          balanceUpdates.set(bal.id, currentAddition + canTake);
          remainingToReserve = Number((remainingToReserve - canTake).toFixed(2));
          if (bal.lotNumber && !allocatedLots.includes(bal.lotNumber)) {
            allocatedLots.push(bal.lotNumber);
          }
        }
      }

      const reservedForComp = Number((need - remainingToReserve).toFixed(2));
      if (reservedForComp > 0) {
        componentUpdates.set(comp.id, { additionalReserved: reservedForComp, lots: allocatedLots });
        totalReservedItems++;
      }
    }

    if (balanceUpdates.size > 0) {
      setInventoryBalances((prev) =>
        prev.map((b) => {
          const addition = balanceUpdates.get(b.id);
          if (addition) {
            return { ...b, reserved: b.reserved + addition };
          }
          return b;
        })
      );

      setProductionOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            const updatedComps = o.components.map((c) => {
              const compUp = componentUpdates.get(c.id);
              if (compUp) {
                const combinedLots = Array.from(new Set([...c.allocatedLotNumbers, ...compUp.lots]));
                return {
                  ...c,
                  reservedQty: Number(((c.reservedQty || 0) + compUp.additionalReserved).toFixed(2)),
                  allocatedLotNumbers: combinedLots,
                };
              }
              return c;
            });
            return { ...o, components: updatedComps };
          }
          return o;
        })
      );

      logAudit(
        'Production Planning',
        'update',
        'ProductionOrder',
        order.id,
        order.orderNumber,
        `Reserved inventory lots for ${totalReservedItems} components on order ${order.orderNumber}.`
      );
      addNotification(
        'Materials Reserved',
        `Inventory allocated and reserved for work order ${order.orderNumber}.`,
        'info',
        'Production',
        '/production'
      );
      return {
        success: true,
        message: `Successfully reserved inventory for ${totalReservedItems} components on ${order.orderNumber}.`,
        reservedCount: totalReservedItems,
      };
    }

    return {
      success: false,
      message: 'No eligible stock available to reserve for remaining component requirements (stock may be depleted or in quarantine).',
      reservedCount: 0,
    };
  };

  // 4c. Issue Single Component Material Lot (PRD Phase 2: Explicit Material Issuance)
  const issueComponentMaterial = (data: {
    orderId: string;
    componentId: string;
    inventoryBalanceId: string;
    quantityToIssue: number;
  }): { success: boolean; message: string; movementId?: string } => {
    const order = productionOrders.find((o) => o.id === data.orderId);
    if (!order) return { success: false, message: `Order ${data.orderId} not found.` };

    if (order.status === 'draft') {
      return {
        success: false,
        message: `Order ${order.orderNumber} is in draft status. It must be approved and released to the line before issuing materials.`,
      };
    }
    if (order.status === 'completed' || order.status === 'closed' || order.status === 'cancelled') {
      return {
        success: false,
        message: `Cannot issue materials: Order ${order.orderNumber} is already ${order.status}.`,
      };
    }

    const comp = order.components.find((c) => c.id === data.componentId || c.itemId === data.componentId);
    if (!comp) return { success: false, message: `Component not found on order ${order.orderNumber}.` };

    const remainingNeeded = Math.max(0, Number((comp.theoreticalQty - comp.issuedQty).toFixed(2)));
    if (remainingNeeded <= 0) {
      return {
        success: false,
        message: `Component "${comp.itemName}" has already been fully issued (${comp.issuedQty} ${comp.unit} of planned ${comp.theoreticalQty} ${comp.unit}). Duplicate issuance prevented.`,
      };
    }

    const qty = Number(data.quantityToIssue);
    if (isNaN(qty) || qty <= 0) {
      return { success: false, message: 'Quantity to issue must be a positive number.' };
    }
    if (qty > remainingNeeded) {
      return {
        success: false,
        message: `Requested quantity (${qty} ${comp.unit}) exceeds remaining needed quantity (${remainingNeeded} ${comp.unit}).`,
      };
    }

    const balance = inventoryBalances.find((b) => b.id === data.inventoryBalanceId);
    if (!balance) return { success: false, message: 'Selected inventory balance record not found.' };

    if (balance.itemId !== comp.itemId) {
      return {
        success: false,
        message: `Item mismatch: balance item ${balance.itemId} does not match component ${comp.itemId}.`,
      };
    }

    // Eligibility check: exclude quarantined, blocked, expired, damaged
    const todayIso = new Date().toISOString().split('T')[0];
    if (balance.status === 'quarantined' || balance.quarantined > 0) {
      return {
        success: false,
        message: `Lot ${balance.lotNumber || balance.id} is under Quarantine QC hold and cannot be issued to production.`,
      };
    }
    if (balance.status === 'blocked' || balance.blocked > 0) {
      return {
        success: false,
        message: `Lot ${balance.lotNumber || balance.id} is blocked from issuance.`,
      };
    }
    if (balance.status === 'damaged' || balance.status === 'expired') {
      return {
        success: false,
        message: `Lot ${balance.lotNumber || balance.id} is marked as ${balance.status} and cannot be issued.`,
      };
    }
    if (balance.expiryDate && balance.expiryDate < todayIso) {
      return {
        success: false,
        message: `Lot ${balance.lotNumber || balance.id} expired on ${balance.expiryDate} and cannot be issued.`,
      };
    }

    // Usable stock verification
    const physicalUsable = Math.max(0, balance.onHand - balance.quarantined - balance.blocked);
    if (qty > physicalUsable) {
      return {
        success: false,
        message: `Insufficient inventory in lot ${balance.lotNumber || balance.id}. Available: ${physicalUsable} ${balance.unit}, requested: ${qty} ${comp.unit}.`,
      };
    }

    const itemMaster = itemsMap.get(comp.itemId);
    const unitCost = itemMaster?.standardCost || 0;
    const totalCost = Number((qty * unitCost).toFixed(2));
    const movementId = `MOV-ISS-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`;

    // 1. Post authoritative stock movement
    const movement: StockMovement = {
      id: movementId,
      timestamp: new Date().toISOString(),
      movementType: 'production_issue',
      itemId: comp.itemId,
      itemCode: comp.itemCode,
      itemName: comp.itemName,
      warehouseId: balance.warehouseId,
      locationId: balance.locationId,
      lotNumber: balance.lotNumber || 'NO-LOT',
      quantity: qty,
      unit: comp.unit,
      referenceDocType: 'WO',
      referenceDocId: order.orderNumber,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: unitCost,
      totalCost,
      notes: `Material issued for work order ${order.orderNumber} stage "${comp.stage}". Lot: ${balance.lotNumber || 'N/A'}.`,
    };

    setStockMovements((prev) => [movement, ...prev]);

    // 2. Update inventory balance consistently
    setInventoryBalances((prev) =>
      prev.map((b) => {
        if (b.id === balance.id) {
          const newOnHand = Math.max(0, b.onHand - qty);
          const newReserved = Math.max(0, b.reserved - Math.min(b.reserved, qty));
          return {
            ...b,
            onHand: newOnHand,
            reserved: newReserved,
          };
        }
        return b;
      })
    );

    // 3. Update production order component
    setProductionOrders((prev) =>
      prev.map((o) => {
        if (o.id === order.id) {
          const updatedComps = o.components.map((c) => {
            if (c.id === comp.id) {
              const newAllocLots = balance.lotNumber && !c.allocatedLotNumbers.includes(balance.lotNumber)
                ? [...c.allocatedLotNumbers, balance.lotNumber]
                : c.allocatedLotNumbers;
              const newIssued = Number((c.issuedQty + qty).toFixed(2));
              const newReserved = Math.max(0, (c.reservedQty || 0) - qty);
              return {
                ...c,
                issuedQty: newIssued,
                reservedQty: newReserved,
                allocatedLotNumbers: newAllocLots,
              };
            }
            return c;
          });

          const newActualCost = Number(((o.actualCostRecorded || 0) + totalCost).toFixed(2));
          const newStatus = o.status === 'released' ? 'in_production' : o.status;

          return {
            ...o,
            status: newStatus,
            components: updatedComps,
            actualCostRecorded: newActualCost,
          };
        }
        return o;
      })
    );

    logAudit(
      'Production Execution',
      'post',
      'MaterialIssuance',
      movementId,
      order.orderNumber,
      `Issued ${qty} ${comp.unit} of ${comp.itemName} (Lot: ${balance.lotNumber}) to work order ${order.orderNumber}.`
    );
    addNotification(
      'Material Issued to Line',
      `Issued ${qty} ${comp.unit} of ${comp.itemName} to order ${order.orderNumber}.`,
      'info',
      'Production',
      '/production'
    );

    return {
      success: true,
      message: `Successfully issued ${qty} ${comp.unit} of ${comp.itemName} (Lot: ${balance.lotNumber}) to ${order.orderNumber}.`,
      movementId,
    };
  };

  // 4d. Issue All Eligible Components (Batch Issue)
  const issueAllEligibleComponents = (
    orderId: string
  ): { success: boolean; issuedCount: number; message: string; errors: string[] } => {
    const order = productionOrders.find((o) => o.id === orderId);
    if (!order) {
      return { success: false, issuedCount: 0, message: 'Order not found.', errors: ['Order not found'] };
    }
    if (order.status === 'draft') {
      return {
        success: false,
        issuedCount: 0,
        message: 'Order must be approved and released to the line before materials can be issued.',
        errors: ['Order is draft'],
      };
    }
    if (order.status === 'completed' || order.status === 'closed') {
      return {
        success: false,
        issuedCount: 0,
        message: 'Order is already completed.',
        errors: ['Order is completed'],
      };
    }

    let issuedCount = 0;
    const errors: string[] = [];
    const todayIso = new Date().toISOString().split('T')[0];

    const workingBalances = [...inventoryBalances];
    const newMovements: StockMovement[] = [];
    let addedActualCost = 0;

    const updatedComponents = order.components.map((comp) => {
      const remainingNeeded = Math.max(0, Number((comp.theoreticalQty - comp.issuedQty).toFixed(2)));
      if (remainingNeeded <= 0) return comp;

      let needed = remainingNeeded;
      let newlyIssued = 0;
      const lotsAllocated = [...comp.allocatedLotNumbers];

      for (let i = 0; i < workingBalances.length; i++) {
        const bal = workingBalances[i];
        if (bal.itemId !== comp.itemId) continue;
        if (bal.status === 'quarantined' || bal.quarantined > 0) continue;
        if (bal.status === 'blocked' || bal.blocked > 0) continue;
        if (bal.status === 'damaged' || bal.status === 'expired') continue;
        if (bal.expiryDate && bal.expiryDate < todayIso) continue;

        const usable = Math.max(0, bal.onHand - bal.quarantined - bal.blocked);
        if (usable <= 0) continue;

        const take = Math.min(needed, usable);
        if (take > 0) {
          workingBalances[i] = {
            ...bal,
            onHand: Math.max(0, bal.onHand - take),
            reserved: Math.max(0, bal.reserved - Math.min(bal.reserved, take)),
          };
          needed = Number((needed - take).toFixed(2));
          newlyIssued = Number((newlyIssued + take).toFixed(2));

          if (bal.lotNumber && !lotsAllocated.includes(bal.lotNumber)) {
            lotsAllocated.push(bal.lotNumber);
          }

          const itemMaster = itemsMap.get(comp.itemId);
          const unitCost = itemMaster?.standardCost || 0;
          const cost = Number((take * unitCost).toFixed(2));
          addedActualCost += cost;

          const movId = `MOV-ISS-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`;
          newMovements.push({
            id: movId,
            timestamp: new Date().toISOString(),
            movementType: 'production_issue',
            itemId: comp.itemId,
            itemCode: comp.itemCode,
            itemName: comp.itemName,
            warehouseId: bal.warehouseId,
            locationId: bal.locationId,
            lotNumber: bal.lotNumber || 'NO-LOT',
            quantity: take,
            unit: comp.unit,
            referenceDocType: 'WO',
            referenceDocId: order.orderNumber,
            actor: `${currentUser.name} (${currentUser.role})`,
            costPerUnit: unitCost,
            totalCost: cost,
            notes: `Batch issued to ${order.orderNumber}.`,
          });
        }
        if (needed <= 0) break;
      }

      if (newlyIssued > 0) {
        issuedCount++;
        return {
          ...comp,
          issuedQty: Number((comp.issuedQty + newlyIssued).toFixed(2)),
          reservedQty: Math.max(0, (comp.reservedQty || 0) - newlyIssued),
          allocatedLotNumbers: lotsAllocated,
        };
      } else {
        errors.push(`Insufficient usable stock for "${comp.itemName}" (needed: ${needed} ${comp.unit}).`);
        return comp;
      }
    });

    if (newMovements.length > 0) {
      setInventoryBalances(workingBalances);
      setStockMovements((prev) => [...newMovements, ...prev]);
      setProductionOrders((prev) =>
        prev.map((o) => {
          if (o.id === order.id) {
            return {
              ...o,
              status: o.status === 'released' ? 'in_production' : o.status,
              components: updatedComponents,
              actualCostRecorded: Number(((o.actualCostRecorded || 0) + addedActualCost).toFixed(2)),
            };
          }
          return o;
        })
      );

      logAudit(
        'Production Execution',
        'post',
        'MaterialIssuance',
        order.id,
        order.orderNumber,
        `Issued ${newMovements.length} material lots to work order ${order.orderNumber}.`
      );
      addNotification(
        'Materials Issued',
        `Successfully issued components to work order ${order.orderNumber}.`,
        'info',
        'Production',
        '/production'
      );
      return {
        success: true,
        issuedCount,
        message: `Successfully issued materials for ${issuedCount} components (${newMovements.length} lot allocations).`,
        errors,
      };
    }

    return {
      success: false,
      issuedCount: 0,
      message: 'No materials could be issued due to stock shortages or holds.',
      errors,
    };
  };

  // 5. Record Output & Finished Goods Receipt (PRD Phase 3: Correct Production Completion)
  const recordProductionOutput = (
    orderId: string,
    goodQty: number,
    rejectedQty: number,
    scrapQty: number
  ): { success: boolean; message: string } => {
    const targetOrder = productionOrders.find((o) => o.id === orderId);
    if (!targetOrder) {
      return { success: false, message: 'Production order not found.' };
    }

    if (targetOrder.status === 'draft') {
      return {
        success: false,
        message: `Order ${targetOrder.orderNumber} is in draft status. It must be approved, released, and executed before recording output.`,
      };
    }
    if (targetOrder.status === 'completed' || targetOrder.status === 'closed' || targetOrder.status === 'cancelled') {
      return {
        success: false,
        message: `Order ${targetOrder.orderNumber} is already ${targetOrder.status}. Duplicate completion rejected.`,
      };
    }

    // Validate quantities
    const gQty = Number(goodQty);
    const rQty = Number(rejectedQty);
    const sQty = Number(scrapQty);
    if (isNaN(gQty) || isNaN(rQty) || isNaN(sQty) || gQty < 0 || rQty < 0 || sQty < 0) {
      return { success: false, message: 'Output quantities cannot be negative or invalid numbers.' };
    }
    const totalBatchRun = gQty + rQty + sQty;
    if (totalBatchRun <= 0) {
      return { success: false, message: 'Total batch run output (good + rejected + scrap) must be greater than zero.' };
    }

    // Phase 3 Requirement:
    // "An order cannot be completed while required material issuance or other configured completion requirements remain unsatisfied."
    // "Do not silently assume that recording finished goods means raw materials have been consumed."
    if (targetOrder.components && targetOrder.components.length > 0) {
      const unissuedComponents = targetOrder.components.filter(
        (c) => c.theoreticalQty > 0 && c.issuedQty <= 0
      );
      if (unissuedComponents.length > 0) {
        const unissuedNames = unissuedComponents.map((c) => c.itemName).join(', ');
        return {
          success: false,
          message: `Cannot record output: required components have not been issued to the shop floor yet (${unissuedNames}). Please issue materials before completing the batch.`,
        };
      }
    }

    const newTotalGood = targetOrder.actualGoodOutputQty + gQty;
    const newTotalRejected = targetOrder.rejectedQty + rQty;
    const newTotalScrap = targetOrder.scrapQty + sQty;
    const isFullyCompleted = newTotalGood >= targetOrder.plannedQuantity;
    const newOrderStatus: ProductionOrderStatus = isFullyCompleted ? 'completed' : 'in_production';

    // Reconcile actual consumed quantities for components:
    // Scale actual consumed based on fraction of planned batch produced, up to issued quantity
    const totalExpectedBatch = targetOrder.plannedQuantity || 1;
    const completionFraction = Math.min(1.0, (newTotalGood + newTotalRejected + newTotalScrap) / totalExpectedBatch);

    const reconciledComponents = targetOrder.components.map((c) => {
      const targetConsumption = isFullyCompleted
        ? c.issuedQty
        : Number(Math.min(c.issuedQty, c.theoreticalQty * completionFraction).toFixed(2));
      return {
        ...c,
        actualConsumedQty: Math.max(c.actualConsumedQty, targetConsumption),
      };
    });

    // Update operations to completed if fully finished
    const updatedOps = isFullyCompleted
      ? targetOrder.operations.map((op) => ({
          ...op,
          status: 'completed' as const,
          completedAt: op.completedAt || new Date().toISOString(),
        }))
      : targetOrder.operations;

    // Update production orders
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          return {
            ...order,
            actualGoodOutputQty: newTotalGood,
            rejectedQty: newTotalRejected,
            scrapQty: newTotalScrap,
            status: newOrderStatus,
            components: reconciledComponents,
            operations: updatedOps,
            actualEndDate: isFullyCompleted ? new Date().toISOString() : order.actualEndDate,
          };
        }
        return order;
      })
    );

    // Create posted stock movement for finished goods output if goodQty > 0
    if (gQty > 0) {
      const unitCost = targetOrder.standardCostEstimate > 0 && targetOrder.plannedQuantity > 0
        ? targetOrder.standardCostEstimate / targetOrder.plannedQuantity
        : 1.0;
      const totalMovementCost = Number((unitCost * gQty).toFixed(2));

      const newMovement: StockMovement = {
        id: `MOV-OUT-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`,
        timestamp: new Date().toISOString(),
        movementType: 'production_output',
        itemId: targetOrder.targetItemId,
        itemCode: targetOrder.targetItemCode,
        itemName: targetOrder.targetItemName,
        warehouseId: targetOrder.targetWarehouseId,
        locationId: targetOrder.targetLocationId,
        lotNumber: targetOrder.assignedLotNumber,
        quantity: gQty,
        unit: targetOrder.targetUnit,
        referenceDocType: 'WO',
        referenceDocId: targetOrder.orderNumber,
        actor: `${currentUser.name} (${currentUser.role})`,
        costPerUnit: Number(unitCost.toFixed(2)),
        totalCost: totalMovementCost,
        notes: `Production output: ${gQty} ${targetOrder.targetUnit} good, ${rQty} rejected, ${sQty} scrap. (${isFullyCompleted ? 'Batch Fully Completed' : 'Partial Batch Run'}).`,
      };
      setStockMovements((prev) => [newMovement, ...prev]);

      // Update finished goods inventory balance
      setInventoryBalances((prev) => {
        const existing = prev.find(
          (b) => b.itemId === targetOrder.targetItemId && b.lotNumber === targetOrder.assignedLotNumber
        );
        if (existing) {
          return prev.map((b) => (b.id === existing.id ? { ...b, onHand: b.onHand + gQty } : b));
        } else {
          const newBal: InventoryBalance = {
            id: `BAL-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`,
            itemId: targetOrder.targetItemId,
            warehouseId: targetOrder.targetWarehouseId,
            locationId: targetOrder.targetLocationId,
            lotNumber: targetOrder.assignedLotNumber,
            onHand: gQty,
            reserved: 0,
            quarantined: 0,
            blocked: 0,
            inTransit: 0,
            unit: targetOrder.targetUnit,
            receiptDate: new Date().toISOString().split('T')[0],
            status: 'usable',
          };
          return [...prev, newBal];
        }
      });
    }

    logAudit(
      'Production Execution',
      'post',
      'ProductionOutput',
      orderId,
      targetOrder.orderNumber,
      `Output of ${gQty} ${targetOrder.targetUnit} (Good: ${gQty}, Rejects: ${rQty}, Scrap: ${sQty}) recorded for ${targetOrder.orderNumber}. Status: ${newOrderStatus}.`
    );
    addNotification(
      isFullyCompleted ? 'Production Order Completed' : 'Partial Output Recorded',
      `${gQty} ${targetOrder.targetUnit} received into finished inventory (Lot: ${targetOrder.assignedLotNumber}).`,
      'info',
      'Production',
      '/production'
    );

    return {
      success: true,
      message: `Recorded ${gQty} ${targetOrder.targetUnit} good output (Yield: ${((gQty / (targetOrder.plannedQuantity || 1)) * 100).toFixed(1)}%). Order is now ${newOrderStatus}.`,
    };
  };

  // 6. Stock Adjustment
  const createStockAdjustment = (data: {
    itemId: string;
    warehouseId: string;
    locationId: string;
    quantity: number;
    unit: string;
    reason: string;
    lotNumber?: string;
  }) => {
    const item = itemsMap.get(data.itemId);
    if (!item) return;

    const isPositive = data.quantity >= 0;
    const movementType = isPositive ? 'inventory_adjustment_pos' : 'inventory_adjustment_neg';
    const movementCost = Math.abs(data.quantity) * item.standardCost;

    const newMov: StockMovement = {
      id: `MOV-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      movementType,
      itemId: data.itemId,
      itemCode: item.code,
      itemName: item.name,
      warehouseId: data.warehouseId,
      locationId: data.locationId,
      lotNumber: data.lotNumber || 'ADJ-GENERAL',
      quantity: Math.abs(data.quantity),
      unit: data.unit,
      referenceDocType: 'ADJ',
      referenceDocId: `ADJ-${Date.now().toString().slice(-5)}`,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: item.standardCost,
      totalCost: movementCost,
      notes: data.reason,
    };

    setStockMovements((prev) => [newMov, ...prev]);

    setInventoryBalances((prev) => {
      const existing = prev.find(
        (b) =>
          b.itemId === data.itemId &&
          b.warehouseId === data.warehouseId &&
          (!data.lotNumber || b.lotNumber === data.lotNumber)
      );
      if (existing) {
        return prev.map((b) =>
          b.id === existing.id
            ? { ...b, onHand: Math.max(0, b.onHand + data.quantity) }
            : b
        );
      } else if (isPositive) {
        const newBal: InventoryBalance = {
          id: `BAL-${Date.now().toString().slice(-6)}`,
          itemId: data.itemId,
          warehouseId: data.warehouseId,
          locationId: data.locationId,
          lotNumber: data.lotNumber || 'ADJ-OPENING',
          onHand: data.quantity,
          reserved: 0,
          quarantined: 0,
          blocked: 0,
          inTransit: 0,
          unit: data.unit,
          status: 'usable',
        };
        return [...prev, newBal];
      }
      return prev;
    });

    logAudit(
      'Inventory Ledger',
      'post',
      'StockAdjustment',
      newMov.referenceDocId,
      newMov.referenceDocId,
      `Inventory adjustment posted: ${data.quantity > 0 ? '+' : ''}${data.quantity} ${data.unit} of ${item.code}. Reason: ${data.reason}`
    );
    addNotification('Inventory Adjusted', `Stock balance adjusted for ${item.name} (${data.quantity} ${data.unit}).`, 'info', 'Inventory');
  };

  // 7. Stock Transfer (Supports instant transfer and in-transit transfers per Section 3.5)
  const createStockTransfer = (data: {
    itemId: string;
    fromWarehouseId: string;
    fromLocationId: string;
    toWarehouseId: string;
    toLocationId: string;
    quantity: number;
    lotNumber?: string;
    inTransit?: boolean;
  }) => {
    const item = itemsMap.get(data.itemId);
    if (!item) return;

    // Movement out
    const movOut: StockMovement = {
      id: `MOV-OUT-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      movementType: 'warehouse_transfer_out',
      itemId: data.itemId,
      itemCode: item.code,
      itemName: item.name,
      warehouseId: data.fromWarehouseId,
      locationId: data.fromLocationId,
      lotNumber: data.lotNumber,
      quantity: data.quantity,
      unit: item.baseUnit,
      referenceDocType: 'TRF',
      referenceDocId: `TRF-${Date.now().toString().slice(-5)}`,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: item.standardCost,
      totalCost: data.quantity * item.standardCost,
      notes: `${data.inTransit ? '[In-Transit Dispatch] ' : ''}Transfer to ${data.toWarehouseId} - ${data.toLocationId}`,
    };

    const newMovements: StockMovement[] = [movOut];

    // If not in-transit, post immediate arrival movement
    if (!data.inTransit) {
      const movIn: StockMovement = {
        id: `MOV-IN-${Date.now().toString().slice(-5)}`,
        timestamp: new Date().toISOString(),
        movementType: 'warehouse_transfer_in',
        itemId: data.itemId,
        itemCode: item.code,
        itemName: item.name,
        warehouseId: data.toWarehouseId,
        locationId: data.toLocationId,
        lotNumber: data.lotNumber,
        quantity: data.quantity,
        unit: item.baseUnit,
        referenceDocType: 'TRF',
        referenceDocId: movOut.referenceDocId,
        actor: `${currentUser.name} (${currentUser.role})`,
        costPerUnit: item.standardCost,
        totalCost: data.quantity * item.standardCost,
        notes: `Received from ${data.fromWarehouseId} - ${data.fromLocationId}`,
      };
      newMovements.unshift(movIn);
    }

    setStockMovements((prev) => [...newMovements, ...prev]);

    setInventoryBalances((prev) => {
      // Deduct from source
      let updated = prev.map((b) => {
        if (
          b.itemId === data.itemId &&
          b.warehouseId === data.fromWarehouseId &&
          (!data.lotNumber || b.lotNumber === data.lotNumber)
        ) {
          return { ...b, onHand: Math.max(0, b.onHand - data.quantity) };
        }
        return b;
      });

      // Add to destination (either as onHand or inTransit)
      const destIndex = updated.findIndex(
        (b) =>
          b.itemId === data.itemId &&
          b.warehouseId === data.toWarehouseId &&
          (!data.lotNumber || b.lotNumber === data.lotNumber)
      );

      if (destIndex >= 0) {
        updated[destIndex] = {
          ...updated[destIndex],
          onHand: data.inTransit ? updated[destIndex].onHand : updated[destIndex].onHand + data.quantity,
          inTransit: data.inTransit ? updated[destIndex].inTransit + data.quantity : updated[destIndex].inTransit,
        };
      } else {
        updated.push({
          id: `BAL-${Date.now().toString().slice(-6)}`,
          itemId: data.itemId,
          warehouseId: data.toWarehouseId,
          locationId: data.toLocationId,
          lotNumber: data.lotNumber,
          onHand: data.inTransit ? 0 : data.quantity,
          reserved: 0,
          quarantined: 0,
          blocked: 0,
          inTransit: data.inTransit ? data.quantity : 0,
          unit: item.baseUnit,
          status: 'usable',
        });
      }
      return updated;
    });

    logAudit(
      'Warehouse Management',
      'post',
      'WarehouseTransfer',
      movOut.referenceDocId,
      movOut.referenceDocId,
      `Transferred ${data.quantity} ${item.baseUnit} of ${item.code} from ${data.fromWarehouseId} to ${data.toWarehouseId} (${data.inTransit ? 'In-Transit' : 'Direct Receipt'}).`
    );
    addNotification(
      'Transfer Completed',
      `Transferred ${data.quantity} ${item.baseUnit} to ${data.toWarehouseId} ${data.inTransit ? '(In-Transit)' : ''}.`,
      'info',
      'Warehouse'
    );
  };

  // Smart Lab Solutions Phase 1: Goods Receiving
  const recordGoodsReceipt = (data: {
    itemId: string;
    quantity: number;
    unit: string;
    warehouseId: string;
    locationId: string;
    supplierId?: string;
    supplierName?: string;
    poNumber?: string;
    lotNumber?: string;
    supplierLotNumber?: string;
    expiryDate?: string;
    requiresQcInspection?: boolean;
    notes?: string;
  }) => {
    const item = itemsMap.get(data.itemId);
    if (!item) throw new Error(`Item ${data.itemId} not found.`);
    if (data.quantity <= 0) throw new Error('Received quantity must be greater than zero.');

    const grnNum = `GRN-2026-${String(grns.length + 51).padStart(4, '0')}`;
    const generatedLot = data.lotNumber || `LOT-${item.code}-${Date.now().toString().slice(-6)}`;
    const isQuarantine = Boolean(data.requiresQcInspection);
    const targetWh = isQuarantine ? 'WH-QC-01' : data.warehouseId;
    const targetLoc = isQuarantine ? 'LOC-QC-HOLD-01' : data.locationId;
    const unitCost = item.standardCost || 1.0;
    const totalCost = Number((data.quantity * unitCost).toFixed(2));

    const movId = `MOV-REC-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`;
    const newMovement: StockMovement = {
      id: movId,
      timestamp: new Date().toISOString(),
      movementType: 'goods_receipt',
      itemId: data.itemId,
      itemCode: item.code,
      itemName: item.name,
      warehouseId: targetWh,
      locationId: targetLoc,
      lotNumber: generatedLot,
      quantity: data.quantity,
      unit: data.unit || item.baseUnit,
      referenceDocType: data.poNumber ? 'PO' : 'GRN',
      referenceDocId: data.poNumber || grnNum,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: unitCost,
      totalCost,
      notes: `${data.notes || 'Inward Goods Receipt'}. ${isQuarantine ? '[Quarantined for QC]' : '[Direct Usable Stock]'}. Supplier: ${data.supplierName || data.supplierId || 'Direct'}`,
    };

    setStockMovements((prev) => [newMovement, ...prev]);

    setInventoryBalances((prev) => {
      const existing = prev.find(
        (b) => b.itemId === data.itemId && b.warehouseId === targetWh && b.lotNumber === generatedLot
      );
      if (existing) {
        return prev.map((b) =>
          b.id === existing.id
            ? {
                ...b,
                onHand: b.onHand + data.quantity,
                quarantined: isQuarantine ? b.quarantined + data.quantity : b.quarantined,
                status: isQuarantine ? 'quarantined' : b.status,
              }
            : b
        );
      } else {
        const newBal: InventoryBalance = {
          id: `BAL-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`,
          itemId: data.itemId,
          warehouseId: targetWh,
          locationId: targetLoc,
          lotNumber: generatedLot,
          supplierLotNumber: data.supplierLotNumber,
          onHand: data.quantity,
          reserved: 0,
          quarantined: isQuarantine ? data.quantity : 0,
          blocked: 0,
          inTransit: 0,
          unit: data.unit || item.baseUnit,
          expiryDate: data.expiryDate,
          receiptDate: new Date().toISOString().split('T')[0],
          status: isQuarantine ? 'quarantined' : 'usable',
        };
        return [...prev, newBal];
      }
    });

    // If quarantine requested, create pending inspection
    if (isQuarantine) {
      const newInsp: QualityInspection = {
        id: `QC-INSP-${Date.now().toString().slice(-5)}`,
        inspectionNumber: `QC-2026-${String(inspections.length + 15).padStart(4, '0')}`,
        type: 'incoming_grn',
        referenceType: 'GRN',
        referenceId: grnNum,
        itemId: data.itemId,
        itemCode: item.code,
        itemName: item.name,
        lotNumber: generatedLot,
        inspectionDate: new Date().toISOString().split('T')[0],
        inspector: 'Dr. Elena Rostova',
        status: 'quarantine',
        checks: [
          { id: 'chk-1', parameter: 'Visual Inspection & Odor', targetValue: 'Conforms to raw soap standard', measuredValue: 'Pending test', passed: false },
          { id: 'chk-2', parameter: 'Moisture / Active Content', targetValue: 'Within specification range', measuredValue: 'Pending test', passed: false },
        ],
        dispositionNotes: 'Awaiting laboratory assay and sensory verification.',
      };
      setInspections((prev) => [newInsp, ...prev]);
    }

    // If PO was referenced, update PO line
    if (data.poNumber) {
      setPurchaseOrders((prev) =>
        prev.map((po) => {
          if (po.poNumber === data.poNumber || po.id === data.poNumber) {
            const updatedLines = po.lines.map((l) => {
              if (l.itemId === data.itemId) {
                const newRec = l.receivedQty + data.quantity;
                return { ...l, receivedQty: newRec };
              }
              return l;
            });
            const allReceived = updatedLines.every((l) => l.receivedQty >= l.orderedQty);
            return {
              ...po,
              lines: updatedLines,
              status: allReceived ? 'received' : 'partially_received',
              grnNumbers: Array.from(new Set([...po.grnNumbers, grnNum])),
            };
          }
          return po;
        })
      );
    }

    logAudit('Goods Receiving', 'create', 'GoodsReceipt', grnNum, grnNum, `Received ${data.quantity} ${data.unit} of ${item.name} (Lot: ${generatedLot}). Location: ${targetWh} / ${targetLoc}. QC: ${isQuarantine ? 'Quarantine' : 'Usable'}`);
    addNotification('Goods Received', `Inwarded ${data.quantity} ${data.unit} of ${item.code} (${grnNum}).`, 'info', 'Goods Receiving');

    return {
      success: true,
      message: `Goods receipt ${grnNum} posted successfully (${data.quantity} ${data.unit} received).`,
      grnNumber: grnNum,
      movementId: movId,
    };
  };

  // Smart Lab Solutions Phase 1: Unused Material Return from Production
  const recordMaterialReturn = (data: {
    orderId: string;
    componentId: string;
    quantityToReturn: number;
    warehouseId: string;
    locationId: string;
    lotNumber?: string;
    reason?: string;
  }) => {
    const order = productionOrders.find((o) => o.id === data.orderId || o.orderNumber === data.orderId);
    if (!order) return { success: false, message: `Production order ${data.orderId} not found.` };

    const comp = order.components.find((c) => c.id === data.componentId || c.itemId === data.componentId);
    if (!comp) return { success: false, message: `Component ${data.componentId} not found on order ${order.orderNumber}.` };

    const qty = Number(data.quantityToReturn);
    if (isNaN(qty) || qty <= 0) {
      return { success: false, message: 'Quantity to return must be a positive number.' };
    }

    const availableToReturn = Math.max(0, comp.issuedQty - (comp.returnedQty || 0));
    if (qty > availableToReturn) {
      return {
        success: false,
        message: `Requested return quantity (${qty} ${comp.unit}) exceeds issued net balance available to return (${availableToReturn} ${comp.unit}).`,
      };
    }

    const item = itemsMap.get(comp.itemId);
    const unitCost = item?.standardCost || 1.0;
    const totalCost = Number((qty * unitCost).toFixed(2));
    const lotNum = data.lotNumber || comp.allocatedLotNumbers[0] || 'LOT-RET';

    // 1. Post production_return movement
    const movId = `MOV-RET-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`;
    const newMovement: StockMovement = {
      id: movId,
      timestamp: new Date().toISOString(),
      movementType: 'production_return',
      itemId: comp.itemId,
      itemCode: comp.itemCode,
      itemName: comp.itemName,
      warehouseId: data.warehouseId,
      locationId: data.locationId,
      lotNumber: lotNum,
      quantity: qty,
      unit: comp.unit,
      referenceDocType: 'WO',
      referenceDocId: order.orderNumber,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: unitCost,
      totalCost,
      notes: `Unused material returned to inventory from ${order.orderNumber}. Reason: ${data.reason || 'Surplus material'}`,
    };

    setStockMovements((prev) => [newMovement, ...prev]);

    // 2. Restore warehouse balance
    setInventoryBalances((prev) => {
      const existing = prev.find(
        (b) => b.itemId === comp.itemId && b.warehouseId === data.warehouseId && b.lotNumber === lotNum
      );
      if (existing) {
        return prev.map((b) => (b.id === existing.id ? { ...b, onHand: b.onHand + qty } : b));
      } else {
        const newBal: InventoryBalance = {
          id: `BAL-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5)}`,
          itemId: comp.itemId,
          warehouseId: data.warehouseId,
          locationId: data.locationId,
          lotNumber: lotNum,
          onHand: qty,
          reserved: 0,
          quarantined: 0,
          blocked: 0,
          inTransit: 0,
          unit: comp.unit,
          status: 'usable',
        };
        return [...prev, newBal];
      }
    });

    // 3. Update order components
    setProductionOrders((prev) =>
      prev.map((o) => {
        if (o.id === order.id) {
          const updatedComps = o.components.map((c) => {
            if (c.id === comp.id || c.itemId === comp.itemId) {
              const newReturned = Number(((c.returnedQty || 0) + qty).toFixed(2));
              const newNetConsumed = Math.max(0, Number((c.issuedQty - newReturned).toFixed(2)));
              return {
                ...c,
                returnedQty: newReturned,
                actualConsumedQty: newNetConsumed,
              };
            }
            return c;
          });
          const newActualCost = Math.max(0, Number(((o.actualCostRecorded || 0) - totalCost).toFixed(2)));
          return {
            ...o,
            components: updatedComps,
            actualCostRecorded: newActualCost,
          };
        }
        return o;
      })
    );

    logAudit('Production Inventory', 'post', 'MaterialReturn', order.id, order.orderNumber, `Returned ${qty} ${comp.unit} of ${comp.itemName} from ${order.orderNumber} back to ${data.warehouseId}.`);
    addNotification('Material Returned', `Returned ${qty} ${comp.unit} of ${comp.itemName} to inventory.`, 'info', 'Inventory');

    return {
      success: true,
      message: `Successfully returned ${qty} ${comp.unit} of ${comp.itemName} back to warehouse inventory.`,
      movementId: movId,
    };
  };

  // Smart Lab Solutions Phase 1: Traceable Movement Reversal (Section 3.6 & 4.2)
  const reverseStockMovement = (movementId: string, reason: string) => {
    const targetMov = stockMovements.find((m) => m.id === movementId);
    if (!targetMov) return { success: false, message: 'Movement not found.' };

    const alreadyReversed = stockMovements.some((m) => m.reversalOfMovementId === movementId);
    if (alreadyReversed) {
      return { success: false, message: `Movement ${movementId} has already been reversed.` };
    }

    const revId = `MOV-REV-${Date.now().toString().slice(-6)}`;
    const isAddingOriginal = ['goods_receipt', 'inventory_adjustment_pos', 'warehouse_transfer_in', 'production_output', 'production_return'].includes(targetMov.movementType);
    const reversalQty = -targetMov.quantity;

    const reversalMov: StockMovement = {
      id: revId,
      timestamp: new Date().toISOString(),
      movementType: 'reversal',
      itemId: targetMov.itemId,
      itemCode: targetMov.itemCode,
      itemName: targetMov.itemName,
      warehouseId: targetMov.warehouseId,
      locationId: targetMov.locationId,
      lotNumber: targetMov.lotNumber,
      quantity: reversalQty,
      unit: targetMov.unit,
      referenceDocType: 'REV',
      referenceDocId: targetMov.referenceDocId,
      actor: `${currentUser.name} (${currentUser.role})`,
      notes: `Traceable reversal of movement ${targetMov.id}. Reason: ${reason}`,
      reversalOfMovementId: targetMov.id,
      costPerUnit: targetMov.costPerUnit,
      totalCost: -targetMov.totalCost,
    };

    setStockMovements((prev) => [reversalMov, ...prev]);

    setInventoryBalances((prev) =>
      prev.map((b) => {
        if (
          b.itemId === targetMov.itemId &&
          b.warehouseId === targetMov.warehouseId &&
          (!targetMov.lotNumber || b.lotNumber === targetMov.lotNumber)
        ) {
          const delta = isAddingOriginal ? -Math.abs(targetMov.quantity) : Math.abs(targetMov.quantity);
          return {
            ...b,
            onHand: Math.max(0, b.onHand + delta),
          };
        }
        return b;
      })
    );

    logAudit('Inventory Reconciliation', 'reverse', 'StockMovement', revId, targetMov.referenceDocId, `Reversed movement ${targetMov.id} (${reversalQty} ${targetMov.unit} of ${targetMov.itemCode}). Reason: ${reason}`);
    addNotification('Movement Reversed', `Reversal recorded for ${targetMov.itemCode} (${targetMov.referenceDocId}).`, 'warning', 'Inventory');

    return {
      success: true,
      message: `Movement ${movementId} successfully reversed with traceable audit ID ${revId}.`,
      reversalMovementId: revId,
    };
  };

  // Smart Lab Solutions Phase 1: Complete In-Transit Transfer (Section 3.5)
  const completeInTransitTransfer = (balanceId: string, toLocationId?: string) => {
    const bal = inventoryBalances.find((b) => b.id === balanceId);
    if (!bal || bal.inTransit <= 0) {
      return { success: false, message: 'No in-transit stock found for this record.' };
    }

    const item = itemsMap.get(bal.itemId);
    const qty = bal.inTransit;
    const destLoc = toLocationId || bal.locationId;

    setInventoryBalances((prev) =>
      prev.map((b) => {
        if (b.id === balanceId) {
          return {
            ...b,
            onHand: b.onHand + qty,
            inTransit: 0,
            locationId: destLoc,
          };
        }
        return b;
      })
    );

    const movIn: StockMovement = {
      id: `MOV-IN-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      movementType: 'warehouse_transfer_in',
      itemId: bal.itemId,
      itemCode: item?.code || bal.itemId,
      itemName: item?.name || 'Item',
      warehouseId: bal.warehouseId,
      locationId: destLoc,
      lotNumber: bal.lotNumber,
      quantity: qty,
      unit: bal.unit,
      referenceDocType: 'TRF',
      referenceDocId: `TRF-REC-${Date.now().toString().slice(-4)}`,
      actor: `${currentUser.name} (${currentUser.role})`,
      costPerUnit: item?.standardCost || 1,
      totalCost: qty * (item?.standardCost || 1),
      notes: `In-transit delivery verified and received into ${bal.warehouseId} - ${destLoc}.`,
    };

    setStockMovements((prev) => [movIn, ...prev]);
    logAudit('Warehouse Management', 'post', 'WarehouseTransfer', movIn.referenceDocId, movIn.referenceDocId, `Received in-transit transfer of ${qty} ${bal.unit} into ${bal.warehouseId}.`);
    addNotification('In-Transit Stock Received', `Received ${qty} ${bal.unit} into ${bal.warehouseId}.`, 'info', 'Warehouse');

    return { success: true, message: `Successfully received ${qty} ${bal.unit} from in-transit into usable warehouse stock.` };
  };

  // 8. Approve PO
  const approvePurchaseOrder = (poId: string) => {
    setPurchaseOrders((prev) =>
      prev.map((po) => {
        if (po.id === poId) {
          return {
            ...po,
            status: 'approved',
            approvedBy: `${currentUser.name} (${currentUser.role})`,
            approvalDate: new Date().toISOString().split('T')[0],
          };
        }
        return po;
      })
    );
    logAudit('Procurement', 'approve', 'PurchaseOrder', poId, poId, `Purchase order ${poId} approved by ${currentUser.name}.`);
    addNotification('Purchase Order Approved', `PO ${poId} approved for transmission to vendor.`, 'info', 'Procurement');
  };

  // 9. Create Requisition
  const createPurchaseRequisition = (itemId: string, quantity: number, needByDate: string) => {
    const item = itemsMap.get(itemId);
    if (!item) return;
    const poNum = `PO-2026-${(30 + purchaseOrders.length).toString()}`;
    const supplier = suppliers.find((s) => s.id === item.preferredSupplierId) || suppliers[0];

    const newPo: PurchaseOrder = {
      id: poNum,
      poNumber: poNum,
      supplierId: supplier.id,
      supplierName: supplier.name,
      factoryId: currentFactoryId,
      status: 'pending_approval',
      createdDate: new Date().toISOString().split('T')[0],
      deliveryDate: needByDate,
      totalAmount: quantity * item.standardCost,
      currency: 'ETB',
      grnNumbers: [],
      notes: 'Generated automatically from Material Requirements Planning (MRP) shortage analysis.',
      lines: [
        {
          id: `POL-${Date.now().toString().slice(-4)}`,
          itemId: item.id,
          itemCode: item.code,
          itemName: item.name,
          orderedQty: quantity,
          receivedQty: 0,
          unit: item.baseUnit,
          unitPrice: item.standardCost,
          totalPrice: quantity * item.standardCost,
          needByDate,
        },
      ],
    };

    setPurchaseOrders((prev) => [newPo, ...prev]);
    logAudit('Procurement', 'create', 'PurchaseOrder', newPo.id, newPo.poNumber, `Replenishment PO ${newPo.poNumber} generated for ${quantity} ${item.baseUnit} of ${item.code}.`);
    addNotification('Purchase Order Created', `Replenishment PO ${newPo.poNumber} created from MRP shortage for ${item.name}.`, 'warning', 'Procurement');
  };

  const createBulkReplenishmentOrders = (
    suggestions: { itemId: string; quantity: number; needByDate: string; reason?: string }[]
  ): number => {
    if (!suggestions || suggestions.length === 0) return 0;

    // Group suggestions by supplier
    const supplierGroups: Record<string, { itemId: string; quantity: number; needByDate: string }[]> = {};
    for (const sug of suggestions) {
      const item = itemsMap.get(sug.itemId);
      if (!item) continue;
      const suppId = item.preferredSupplierId || suppliers[0]?.id || 'SUP-01';
      if (!supplierGroups[suppId]) supplierGroups[suppId] = [];
      supplierGroups[suppId].push(sug);
    }

    const createdPos: PurchaseOrder[] = [];
    let idx = 0;
    Object.entries(supplierGroups).forEach(([suppId, reqItems]) => {
      const supplier = suppliers.find((s) => s.id === suppId) || suppliers[0];
      const poNum = `PO-2026-${(35 + purchaseOrders.length + idx).toString()}`;
      let totalAmount = 0;
      const lines: PurchaseOrderLine[] = reqItems.map((r, lineIdx) => {
        const item = itemsMap.get(r.itemId)!;
        const lineTotal = r.quantity * (item.standardCost || 1);
        totalAmount += lineTotal;
        return {
          id: `POL-${Date.now().toString().slice(-4)}-${idx}-${lineIdx}`,
          itemId: item.id,
          itemCode: item.code,
          itemName: item.name,
          orderedQty: r.quantity,
          receivedQty: 0,
          unit: item.baseUnit,
          unitPrice: item.standardCost || 1,
          totalPrice: lineTotal,
          needByDate: r.needByDate,
        };
      });

      const earliestDate = reqItems.reduce(
        (min, r) => (r.needByDate < min ? r.needByDate : min),
        reqItems[0].needByDate
      );

      const newPo: PurchaseOrder = {
        id: poNum,
        poNumber: poNum,
        supplierId: supplier.id,
        supplierName: supplier.name,
        factoryId: currentFactoryId,
        status: 'pending_approval',
        createdDate: new Date().toISOString().split('T')[0],
        deliveryDate: earliestDate,
        totalAmount,
        currency: 'ETB',
        grnNumbers: [],
        notes: `Consolidated MRP replenishment order for ${lines.length} required work-order components.`,
        lines,
      };

      createdPos.push(newPo);
      idx++;
      logAudit(
        'MRP Replenishment',
        'create',
        'PurchaseOrder',
        newPo.id,
        newPo.poNumber,
        `Consolidated replenishment PO ${newPo.poNumber} generated for ${lines.length} components (${supplier.name}) total ${totalAmount.toFixed(2)} br.`
      );
    });

    setPurchaseOrders((prev) => [...createdPos, ...prev]);
    addNotification(
      'MRP Replenishment Orders Placed',
      `Generated ${createdPos.length} purchase order(s) for ${suggestions.length} shortage items required by active work orders.`,
      'warning',
      'Production Planning'
    );
    return createdPos.length;
  };

  // 10. Post GRN to Inventory
  const postGrnToInventory = (grnId: string) => {
    const targetGrn = grns.find((g) => g.id === grnId);
    if (!targetGrn) return;

    setGrns((prev) =>
      prev.map((g) => (g.id === grnId ? { ...g, status: 'posted_to_inventory' } : g))
    );

    targetGrn.lines.forEach((line) => {
      const item = itemsMap.get(line.itemId);
      const isQuarantine = line.qcStatus === 'pending' || line.qcStatus === 'failed';
      const targetWarehouse = isQuarantine ? 'WH-QC-01' : targetGrn.warehouseId;
      const targetLocation = isQuarantine ? 'LOC-QC-HOLD-01' : 'LOC-RM-RACK-A1';

      const newMov: StockMovement = {
        id: `MOV-${Date.now().toString().slice(-6)}`,
        timestamp: new Date().toISOString(),
        movementType: 'goods_receipt',
        itemId: line.itemId,
        itemCode: line.itemCode,
        itemName: line.itemName,
        warehouseId: targetWarehouse,
        locationId: targetLocation,
        lotNumber: line.lotNumber,
        quantity: line.deliveredQty,
        unit: line.unit,
        referenceDocType: 'GRN',
        referenceDocId: targetGrn.grnNumber,
        actor: `${currentUser.name} (${currentUser.role})`,
        costPerUnit: item?.standardCost || 1.0,
        totalCost: line.deliveredQty * (item?.standardCost || 1.0),
        notes: `Received via ${targetGrn.grnNumber}. QC Status: ${line.qcStatus}`,
      };

      setStockMovements((prev) => [newMov, ...prev]);

      setInventoryBalances((prev) => [
        ...prev,
        {
          id: `BAL-${Date.now().toString().slice(-6)}`,
          itemId: line.itemId,
          warehouseId: targetWarehouse,
          locationId: targetLocation,
          lotNumber: line.lotNumber,
          onHand: line.deliveredQty,
          reserved: 0,
          quarantined: isQuarantine ? line.deliveredQty : 0,
          blocked: 0,
          inTransit: 0,
          unit: line.unit,
          expiryDate: line.expiryDate,
          receiptDate: targetGrn.receivedDate,
          status: isQuarantine ? 'quarantined' : 'usable',
        },
      ]);
    });

    logAudit('Procurement', 'post', 'GoodsReceiptNote', targetGrn.id, targetGrn.grnNumber, `Posted GRN ${targetGrn.grnNumber} into inventory.`);
    addNotification('GRN Posted to Inventory', `Stock from GRN ${targetGrn.grnNumber} added to ledger balances.`, 'info', 'Procurement');
  };

  // 11. Record Inspection Result & Update Holds (PRD QMS-004, QMS-005)
  const recordInspectionResult = (
    inspectionId: string,
    status: 'passed' | 'failed' | 'conditional_release' | 'quarantine',
    dispositionNotes: string
  ) => {
    const inspection = inspections.find((i) => i.id === inspectionId);
    if (!inspection) return;

    setInspections((prev) =>
      prev.map((i) =>
        i.id === inspectionId
          ? {
              ...i,
              status,
              dispositionNotes,
              authorizedBy: `${currentUser.name} (${currentUser.role})`,
            }
          : i
      )
    );

    // If passed or released, move any quarantined balance of this lot to usable!
    if (status === 'passed' || status === 'conditional_release') {
      setInventoryBalances((prev) =>
        prev.map((b) => {
          if (b.lotNumber === inspection.lotNumber && b.quarantined > 0) {
            return {
              ...b,
              quarantined: 0,
              status: 'usable',
              warehouseId: 'WH-RM-01',
              locationId: 'LOC-RM-RACK-A1',
            };
          }
          return b;
        })
      );
    }

    logAudit(
      'Quality Management',
      'update',
      'QualityInspection',
      inspectionId,
      inspection.inspectionNumber,
      `Inspection disposition recorded as "${status}" for Lot ${inspection.lotNumber}. Notes: ${dispositionNotes}`
    );
    addNotification(
      'Quality Disposition Updated',
      `Inspection ${inspection.inspectionNumber} for lot ${inspection.lotNumber} marked as ${status}.`,
      status === 'passed' ? 'info' : 'warning',
      'Quality'
    );
  };

  const recordBatchInspection = (data: {
    type?: 'incoming_grn' | 'in_process' | 'final_product';
    referenceType: 'GRN' | 'WO' | 'LOT';
    referenceId: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    lotNumber: string;
    inspector: string;
    status: 'passed' | 'failed' | 'conditional_release' | 'quarantine';
    checks: QualityInspection['checks'];
    dispositionNotes: string;
    ncrDetails?: {
      severity: 'minor' | 'major' | 'critical';
      defectCategory: 'contamination' | 'viscosity' | 'packaging_defect' | 'weight_variance' | 'microbial' | 'label_error';
      description: string;
      rootCauseAnalysis: string;
      correctiveAction: string;
    };
  }): QualityInspection => {
    const nextSeq = inspections.length + 1;
    const inspNum = `QC-2026-${(90 + nextSeq).toString().padStart(4, '0')}`;
    const newInspectionId = `QC-INSP-${Date.now().toString().slice(-4)}`;
    const today = new Date().toISOString().split('T')[0];

    const newInspection: QualityInspection = {
      id: newInspectionId,
      inspectionNumber: inspNum,
      type: data.type || (data.referenceType === 'WO' ? 'final_product' : 'incoming_grn'),
      referenceType: data.referenceType,
      referenceId: data.referenceId,
      itemId: data.itemId,
      itemCode: data.itemCode,
      itemName: data.itemName,
      lotNumber: data.lotNumber,
      inspector: data.inspector || currentUser.name,
      inspectionDate: today,
      status: data.status,
      checks: data.checks,
      dispositionNotes: data.dispositionNotes,
      authorizedBy: `${currentUser.name} (${currentUser.role})`,
    };

    setInspections((prev) => [newInspection, ...prev]);

    // If reference is a Production Order (WO), update its quality status
    if (data.referenceType === 'WO') {
      setProductionOrders((prev) =>
        prev.map((order) => {
          if (
            order.id === data.referenceId ||
            order.orderNumber === data.referenceId ||
            order.assignedLotNumber === data.lotNumber
          ) {
            return {
              ...order,
              qualityStatus:
                data.status === 'passed'
                  ? 'passed'
                  : data.status === 'conditional_release'
                  ? 'passed'
                  : 'quarantined',
              status: data.status === 'failed' ? 'quality_hold' : order.status,
            };
          }
          return order;
        })
      );
    }

    // If failed or quarantined, place inventory on hold and create NCR
    if (data.status === 'failed' || data.status === 'quarantine') {
      setInventoryBalances((prev) =>
        prev.map((b) => {
          if (b.lotNumber === data.lotNumber) {
            const qtyToQuarantine = b.quarantined > 0 ? b.quarantined : b.onHand;
            return {
              ...b,
              quarantined: qtyToQuarantine,
              status: 'quarantined',
              warehouseId: 'WH-QC-01',
              locationId: 'LOC-QC-HOLD-01',
            };
          }
          return b;
        })
      );

      // Create NCR record
      const ncrSeq = ncrs.length + 1;
      const ncrNumber = `NCR-2026-${(14 + ncrSeq).toString().padStart(4, '0')}`;
      const newNcr: NonConformanceRecord = {
        id: `NCR-${Date.now().toString().slice(-4)}`,
        ncrNumber,
        inspectionId: newInspection.id,
        itemId: data.itemId,
        itemCode: data.itemCode,
        lotNumber: data.lotNumber,
        severity: data.ncrDetails?.severity || 'major',
        defectCategory: data.ncrDetails?.defectCategory || 'viscosity',
        description:
          data.ncrDetails?.description ||
          data.dispositionNotes ||
          'Batch failed quality specification parameters.',
        rootCauseAnalysis:
          data.ncrDetails?.rootCauseAnalysis ||
          'Investigation pending root cause failure analysis.',
        correctiveAction:
          data.ncrDetails?.correctiveAction ||
          'Quarantine batch, review calibration logs, and issue containment order.',
        assignedTo: currentUser.name,
        status: 'open',
      };
      setNcrs((prev) => [newNcr, ...prev]);

      addNotification(
        'Quality Non-Conformance Triggered',
        `Batch ${data.lotNumber} (${data.itemName}) failed inspection. ${ncrNumber} logged and stock quarantined.`,
        'critical',
        'Quality'
      );
    } else {
      // If passed or released, release quarantined inventory
      setInventoryBalances((prev) =>
        prev.map((b) => {
          if (b.lotNumber === data.lotNumber && b.quarantined > 0) {
            return {
              ...b,
              quarantined: 0,
              status: 'usable',
              warehouseId: 'WH-FG-01',
              locationId: 'LOC-FG-BAY-01',
            };
          }
          return b;
        })
      );

      addNotification(
        'Batch QC Passed',
        `Batch ${data.lotNumber} (${data.itemName}) passed quality inspection ${inspNum} and released for dispatch.`,
        'info',
        'Quality'
      );
    }

    logAudit(
      'Quality Management',
      'create',
      'QualityInspection',
      newInspection.id,
      inspNum,
      `Recorded QC test result for batch ${data.lotNumber} (${data.status.toUpperCase()}). Checks: ${data.checks.length} tested.`
    );

    return newInspection;
  };

  const executeRecallContainment = (suspectLotNumber: string, reason: string) => {
    // 1. Identify all downstream lots and work orders
    const impactedOrderNumbers: string[] = [];
    const impactedLotNumbers = new Set<string>([suspectLotNumber]);

    productionOrders.forEach((order) => {
      const consumedSuspect = order.components.some((c) =>
        c.allocatedLotNumbers.some((l) => l === suspectLotNumber)
      );
      if (consumedSuspect || order.assignedLotNumber === suspectLotNumber) {
        impactedOrderNumbers.push(order.orderNumber);
        if (order.assignedLotNumber) {
          impactedLotNumbers.add(order.assignedLotNumber);
        }
      }
    });

    // 2. Quarantine all matching inventory balances
    let quarantinedBalancesCount = 0;
    let quarantinedQtyTotal = 0;

    setInventoryBalances((prev) =>
      prev.map((b) => {
        if (b.lotNumber && impactedLotNumbers.has(b.lotNumber)) {
          quarantinedBalancesCount++;
          quarantinedQtyTotal += b.onHand;
          return {
            ...b,
            quarantined: b.onHand,
            status: 'quarantined',
            warehouseId: 'WH-QC-01',
            locationId: 'LOC-QC-HOLD-01',
          };
        }
        return b;
      })
    );

    // 3. Mark affected work orders as quality_hold
    setProductionOrders((prev) =>
      prev.map((order) => {
        if (impactedOrderNumbers.includes(order.orderNumber)) {
          return {
            ...order,
            status: 'quality_hold',
            qualityStatus: 'quarantined',
          };
        }
        return order;
      })
    );

    // 4. Identify impacted dispatches count
    const impactedDispatches = dispatches.filter((d) =>
      d.lines.some((l) => l.lotNumber && impactedLotNumbers.has(l.lotNumber))
    );

    // 5. Audit log and Notification
    logAudit(
      'Traceability & Recall',
      'status_change',
      'RecallContainment',
      suspectLotNumber,
      suspectLotNumber,
      `CRITICAL RECALL CONTAINMENT: Lot ${suspectLotNumber} and ${impactedLotNumbers.size - 1} linked lots quarantined. Reason: ${reason}`
    );

    addNotification(
      'CRITICAL: Recall Containment Executed',
      `Emergency recall executed on lot ${suspectLotNumber}. ${quarantinedBalancesCount} inventory lots locked into quarantine.`,
      'critical',
      'Traceability'
    );

    return {
      impactedBalancesCount: quarantinedBalancesCount,
      quarantinedQtyTotal,
      impactedOrdersCount: impactedOrderNumbers.length,
      impactedDispatchesCount: impactedDispatches.length,
    };
  };

  // 12. User & Role Management
  const createUser = (userData: Partial<UserAccount>, tempPassword?: string) => {
    const newId = `USR-${(10 + allUsers.length).toString()}`;
    const newUser: UserAccount = {
      id: newId,
      username: userData.username || `user.${Date.now().toString().slice(-4)}`,
      name: userData.name || 'New Team Member',
      email: userData.email || 'user@aster-mfg.example.com',
      role: userData.role || 'operator',
      factoryId: userData.factoryId || currentFactoryId,
      department: userData.department || 'Operations',
      status: 'active',
      lastLogin: undefined,
      passwordChangedAt: new Date().toISOString().split('T')[0],
      emailVerified: true,
      emailPreferences: {
        approvals: true,
        lowStock: true,
        qualityAlerts: true,
        productionDelays: true,
      },
    };

    setAllUsers((prev) => [...prev, newUser]);
    logAudit(
      'User Management',
      'create',
      'UserAccount',
      newUser.id,
      newUser.username,
      `User account created for ${newUser.name} (${newUser.email}) with role ${newUser.role}.`
    );
    addNotification('User Created', `Account for ${newUser.name} created successfully.`, 'info', 'Users & Roles');
  };

  const updateUser = (userId: string, data: Partial<UserAccount>) => {
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, ...data };
          if (currentUser.id === userId) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    logAudit('User Management', 'update', 'UserAccount', userId, userId, `User account ${userId} profile updated.`);
    addNotification('Profile Updated', `Account details updated for user ${userId}.`, 'info', 'Users & Roles');
  };

  const updateUserPassword = (userId: string, newPassword: string): boolean => {
    if (!newPassword || newPassword.length < 8) {
      addNotification('Password Update Failed', 'Password must be at least 8 characters long.', 'error', 'Security');
      return false;
    }
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            passwordChangedAt: new Date().toISOString().split('T')[0],
          };
        }
        return u;
      })
    );
    logAudit('Security', 'update', 'UserCredentials', userId, userId, `Password reset/changed for user ${userId}.`);
    addNotification('Password Updated', 'Account credentials were changed securely.', 'info', 'Security');
    return true;
  };

  const updateUserEmail = (userId: string, newEmail: string) => {
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, email: newEmail, emailVerified: true };
          if (currentUser.id === userId) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    logAudit('User Management', 'update', 'UserEmail', userId, userId, `Email address updated to ${newEmail} for user ${userId}.`);
    addNotification('Email Updated', `Primary contact email updated to ${newEmail}.`, 'info', 'Users & Roles');
  };

  const toggleUserStatus = (userId: string) => {
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'active' ? 'suspended' : 'active';
          return { ...u, status: newStatus };
        }
        return u;
      })
    );
    logAudit('User Management', 'status_change', 'UserAccount', userId, userId, `User ${userId} status toggled.`);
    addNotification('Account Status Changed', `User status updated.`, 'warning', 'Users & Roles');
  };

  const updateRolePermissions = (roleId: string, permissions: RolePermission[]) => {
    setRoles((prev) =>
      prev.map((r) => (r.id === roleId ? { ...r, permissions } : r))
    );
    logAudit('Role Management', 'update', 'RoleDefinition', roleId, roleId, `Permissions matrix updated for role ${roleId}.`);
    addNotification('Role Permissions Saved', `Security permissions updated for role.`, 'info', 'Security');
  };

  const createRole = (roleData: Omit<RoleDefinition, 'id'>) => {
    const newRole: RoleDefinition = {
      ...roleData,
      id: `ROLE-${Date.now().toString().slice(-4)}`,
    };
    setRoles((prev) => [...prev, newRole]);
    logAudit('Role Management', 'create', 'RoleDefinition', newRole.id, newRole.name, `New role "${newRole.name}" created.`);
    addNotification('Role Created', `Custom role "${newRole.name}" added to system directory.`, 'info', 'Security');
  };

  const updateUserModuleAccess = (
    userId: string,
    moduleAccess: Record<string, ModuleAccessLevel>,
    moduleAssignedManagers?: Record<string, string>,
    assignedManagerId?: string,
    assignedManagerName?: string
  ) => {
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated: UserAccount = {
            ...u,
            moduleAccess: { ...(u.moduleAccess || {}), ...moduleAccess },
            ...(moduleAssignedManagers ? { moduleAssignedManagers: { ...(u.moduleAssignedManagers || {}), ...moduleAssignedManagers } } : {}),
            ...(assignedManagerId !== undefined ? { assignedManagerId } : {}),
            ...(assignedManagerName !== undefined ? { assignedManagerName } : {}),
          };
          if (currentUser.id === userId) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    logAudit(
      'User Management',
      'update',
      'UserModuleAccess',
      userId,
      userId,
      `Updated module permissions & assigned managers for user ${userId}.`
    );
    addNotification('Module Access Updated', `Security permissions and manager assignment updated for ${userId}.`, 'info', 'Security');
  };

  const updateModuleManager = (moduleKey: string, managerUserId: string, limitAmount?: number) => {
    const targetUser = allUsers.find((u) => u.id === managerUserId);
    if (!targetUser) return;

    setModuleManagers((prev) =>
      prev.map((m) => {
        if (m.moduleKey === moduleKey) {
          return {
            ...m,
            managerUserId: targetUser.id,
            managerName: targetUser.name,
            managerEmail: targetUser.email,
            department: targetUser.department,
            approvalLimitAmount: limitAmount !== undefined ? limitAmount : m.approvalLimitAmount,
            lastUpdated: new Date().toISOString().split('T')[0],
          };
        }
        return m;
      })
    );
    logAudit(
      'Role Management',
      'update',
      'ModuleManager',
      moduleKey,
      moduleKey,
      `Designated ${targetUser.name} as Manager for module "${moduleKey}".`
    );
    addNotification('Module Manager Assigned', `${targetUser.name} is now the designated manager for ${moduleKey}.`, 'info', 'Security');
  };

  // 13. Notifications
  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // 14. Master Data Actions
  const createItem = (data: Partial<ItemMaster>): ItemMaster => {
    const code = data.code || `ITEM-${(data.type || 'RAW').toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-4)}`;
    const newItem: ItemMaster = {
      id: `ITEM-${Date.now().toString().slice(-6)}`,
      code,
      name: data.name || 'New Item',
      type: data.type || 'raw_material',
      category: data.category || 'General',
      description: data.description || '',
      baseUnit: data.baseUnit || 'kg',
      secondaryUnit: data.secondaryUnit,
      conversions: data.conversions || [],
      lifecycleStatus: data.lifecycleStatus || 'active',
      reorderPoint: Number(data.reorderPoint) || 0,
      safetyStock: Number(data.safetyStock) || 0,
      minOrderQty: Number(data.minOrderQty) || 0,
      leadTimeDays: Number(data.leadTimeDays) || 7,
      shelfLifeDays: data.shelfLifeDays ? Number(data.shelfLifeDays) : undefined,
      batchTracking: data.batchTracking || 'mandatory',
      standardCost: Number(data.standardCost) || 0,
      preferredSupplierId: data.preferredSupplierId,
      storageWarehouseId: data.storageWarehouseId || 'WH-RM-01',
      storageLocation: data.storageLocation || 'LOC-RM-01',
      activeConcentration: data.activeConcentration ? Number(data.activeConcentration) : undefined,
      density: data.density ? Number(data.density) : undefined,
      specVersion: data.specVersion || 'v1.0',
      substituteItemIds: data.substituteItemIds || [],
    };
    setItems((prev) => [newItem, ...prev]);
    logAudit('Master Data', 'create', 'ItemMaster', newItem.id, newItem.code, `Created new item "${newItem.name}" (${newItem.code}).`);
    addNotification('Item Created', `Item ${newItem.code} - ${newItem.name} added to catalog.`, 'info', 'Master Data');
    return newItem;
  };

  const updateItem = (id: string, data: Partial<ItemMaster>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...data } : item)));
    logAudit('Master Data', 'update', 'ItemMaster', id, id, `Updated item specification for ${id}.`);
    addNotification('Item Updated', `Item ${id} specifications successfully updated.`, 'info', 'Master Data');
  };

  // 15. Warehouse & Location Actions
  const createWarehouse = (data: Partial<Warehouse>): Warehouse => {
    const newWh: Warehouse = {
      id: `WH-${(data.code || 'ZONE').toUpperCase()}-${Date.now().toString().slice(-3)}`,
      code: data.code || 'WH-NEW',
      name: data.name || 'New Storage Facility',
      factoryId: currentFactoryId,
      type: data.type || 'general',
      totalCapacityM2: Number(data.totalCapacityM2) || 1000,
      manager: data.manager || currentUser.name,
      locationsCount: 0,
    };
    setWarehouses((prev) => [...prev, newWh]);
    logAudit('Warehouse Management', 'create', 'Warehouse', newWh.id, newWh.code, `Created warehouse facility "${newWh.name}".`);
    addNotification('Warehouse Added', `Warehouse ${newWh.code} registered.`, 'info', 'Warehouses');
    return newWh;
  };

  const createLocation = (data: Partial<WarehouseLocation>): WarehouseLocation => {
    const newLoc: WarehouseLocation = {
      id: `LOC-${Date.now().toString().slice(-5)}`,
      warehouseId: data.warehouseId || (currentWarehouseId !== 'ALL' ? currentWarehouseId : 'WH-RM-01'),
      code: data.code || `LOC-${data.aisle || 'A'}-${data.rack || '01'}`,
      zone: data.zone || 'Zone A',
      aisle: data.aisle || 'A01',
      rack: data.rack || 'R01',
      shelf: data.shelf || 'S01',
      bin: data.bin || 'B01',
      maxWeightKg: Number(data.maxWeightKg) || 2000,
      isQuarantineArea: !!data.isQuarantineArea,
    };
    setLocations((prev) => [...prev, newLoc]);
    setWarehouses((prev) =>
      prev.map((w) => (w.id === newLoc.warehouseId ? { ...w, locationsCount: w.locationsCount + 1 } : w))
    );
    logAudit('Warehouse Management', 'create', 'WarehouseLocation', newLoc.id, newLoc.code, `Created storage location ${newLoc.code} in warehouse ${newLoc.warehouseId}.`);
    addNotification('Location Added', `Storage bin ${newLoc.code} configured.`, 'info', 'Warehouses');
    return newLoc;
  };

  // 16. Procurement Multi-Line PO Actions
  const createPurchaseOrder = (data: {
    supplierId: string;
    deliveryDate: string;
    lines: { itemId: string; orderedQty: number; unitPrice: number; needByDate: string }[];
    notes?: string;
  }): PurchaseOrder => {
    const supplier = suppliers.find((s) => s.id === data.supplierId);
    const nextPoNum = `PO-2026-${String(purchaseOrders.length + 22).padStart(4, '0')}`;
    const poLines: PurchaseOrderLine[] = data.lines.map((l, idx) => {
      const item = itemsMap.get(l.itemId);
      return {
        id: `POL-${Date.now().toString().slice(-4)}-${idx}`,
        itemId: l.itemId,
        itemCode: item?.code || l.itemId,
        itemName: item?.name || 'Item',
        orderedQty: Number(l.orderedQty),
        receivedQty: 0,
        unit: item?.baseUnit || 'kg',
        unitPrice: Number(l.unitPrice),
        totalPrice: Number(l.orderedQty) * Number(l.unitPrice),
        needByDate: l.needByDate || data.deliveryDate,
      };
    });
    const totalAmount = poLines.reduce((acc, l) => acc + l.totalPrice, 0);
    const newPo: PurchaseOrder = {
      id: nextPoNum,
      poNumber: nextPoNum,
      supplierId: data.supplierId,
      supplierName: supplier?.name || 'Supplier',
      factoryId: currentFactoryId,
      status: 'pending_approval',
      createdDate: new Date().toISOString().split('T')[0],
      deliveryDate: data.deliveryDate,
      totalAmount,
      currency: 'ETB',
      lines: poLines,
      notes: data.notes,
      grnNumbers: [],
    };
    setPurchaseOrders((prev) => [newPo, ...prev]);
    logAudit('Procurement', 'create', 'PurchaseOrder', newPo.id, newPo.poNumber, `Created purchase order ${newPo.poNumber} for ${supplier?.name} totaling ${totalAmount.toFixed(2)} br.`);
    addNotification('Purchase Order Created', `${newPo.poNumber} submitted for manager sign-off.`, 'info', 'Procurement');
    return newPo;
  };

  const cancelPurchaseOrder = (poId: string) => {
    setPurchaseOrders((prev) =>
      prev.map((po) => (po.id === poId ? { ...po, status: 'cancelled' } : po))
    );
    logAudit('Procurement', 'status_change', 'PurchaseOrder', poId, poId, `Cancelled purchase order ${poId}.`);
    addNotification('PO Cancelled', `Purchase order ${poId} was marked as cancelled.`, 'warning', 'Procurement');
  };

  // 17. Formula Revision Actions
  const createFormulaDraft = (data: Partial<Formula>): Formula => {
    const targetItem = itemsMap.get(data.targetItemId || '');
    const isApproved = data.status === 'approved';
    const newForm: Formula = {
      id: data.id || `FORM-${Date.now().toString().slice(-5)}`,
      code: data.code || `FORM-${targetItem?.code || 'RECIPE'}-v${data.version || '1.0'}`,
      name: data.name || `Formula for ${targetItem?.name || 'Item'}`,
      targetItemId: data.targetItemId || '',
      targetItemCode: targetItem?.code || data.targetItemCode || '',
      targetItemName: targetItem?.name || data.targetItemName || '',
      version: data.version || '1.0',
      status: (data.status as FormulaStatus) || 'draft',
      referenceBatchSize: Number(data.referenceBatchSize) || 1000,
      batchUnit: data.batchUnit || 'kg',
      expectedYieldPercent: Number(data.expectedYieldPercent) || 98.8,
      permittedLossPercent: Number(data.permittedLossPercent) || 1.2,
      author: currentUser.name,
      approvedBy: isApproved ? currentUser.name : undefined,
      approvalDate: isApproved ? new Date().toISOString().split('T')[0] : undefined,
      effectiveDate: new Date().toISOString().split('T')[0],
      description: data.description || '',
      industryProfile: data.industryProfile || 'soap_detergent',
      lines: data.lines || [],
      packagingLines: data.packagingLines || [],
      laborHoursPerBatch: Number(data.laborHoursPerBatch) || 2.5,
      machineHoursPerBatch: Number(data.machineHoursPerBatch) || 2.0,
      standardBatchCost: Number(data.standardBatchCost) || 0,
    };
    setFormulas((prev) => [newForm, ...prev]);
    logAudit('Formula Management', 'create', 'Formula', newForm.id, newForm.code, `Created formula "${newForm.name}" v${newForm.version} with status ${newForm.status}.`);
    addNotification('Master Formula Created', `Recipe ${newForm.code} created (${newForm.status}).`, 'info', 'Formulas');
    return newForm;
  };

  const updateFormula = (formulaId: string, data: Partial<Formula>) => {
    setFormulas((prev) =>
      prev.map((f) => {
        if (f.id !== formulaId) return f;
        const isNowApproved = data.status === 'approved';
        return {
          ...f,
          ...data,
          ...(isNowApproved && !f.approvedBy
            ? { approvedBy: currentUser.name, approvalDate: new Date().toISOString().split('T')[0] }
            : {}),
        };
      })
    );
    logAudit('Formula Management', 'update', 'Formula', formulaId, formulaId, `Updated master formula ${formulaId}.`);
    addNotification('Formula Updated', `Recipe ${formulaId} updated.`, 'info', 'Formulas');
  };

  const approveFormula = (formulaId: string) => {
    setFormulas((prev) =>
      prev.map((f) =>
        f.id === formulaId
          ? {
              ...f,
              status: 'approved',
              approvedBy: currentUser.name,
              approvalDate: new Date().toISOString().split('T')[0],
            }
          : f
      )
    );
    logAudit('Formula Management', 'approve', 'Formula', formulaId, formulaId, `Approved formula ${formulaId} for production order usage.`);
    addNotification('Formula Approved', `Recipe ${formulaId} locked and approved for production.`, 'info', 'Formulas');
  };

  // 18. Waste, Scrap & Rework Actions
  const logScrapWasteRecord = (data: Omit<ScrapWasteRecord, 'id' | 'recordNumber'>): ScrapWasteRecord => {
    const nextNum = `WST-2026-${String(scrapRecords.length + 84).padStart(4, '0')}`;
    const newRec: ScrapWasteRecord = {
      ...data,
      id: `SCRAP-${Date.now().toString().slice(-5)}`,
      recordNumber: nextNum,
    };
    setScrapRecords((prev) => [newRec, ...prev]);

    // If connected to inventory, post stock movement and deduct balance
    const matchingBal = inventoryBalances.find(
      (b) => b.itemId === data.itemId && (!data.lotNumber || b.lotNumber === data.lotNumber)
    );
    if (matchingBal && matchingBal.onHand >= data.quantity) {
      setInventoryBalances((prev) =>
        prev.map((b) =>
          b.id === matchingBal.id
            ? { ...b, onHand: Math.max(0, b.onHand - data.quantity) }
            : b
        )
      );
      const item = itemsMap.get(data.itemId);
      const unitCost = item?.standardCost || 50;
      const movement: StockMovement = {
        id: `MOV-${Date.now().toString().slice(-6)}`,
        timestamp: new Date().toISOString(),
        movementType: 'scrap_writeoff',
        itemId: data.itemId,
        itemCode: data.itemCode,
        itemName: data.itemName,
        warehouseId: matchingBal.warehouseId,
        locationId: matchingBal.locationId,
        lotNumber: data.lotNumber || matchingBal.lotNumber,
        quantity: -data.quantity,
        unit: data.unit,
        referenceDocType: 'WST',
        referenceDocId: newRec.recordNumber,
        actor: currentUser.name,
        notes: `Scrap write-off: ${data.scrapReason}. ${data.notes || ''}`,
        costPerUnit: unitCost,
        totalCost: -(data.quantity * unitCost),
      };
      setStockMovements((prev) => [movement, ...prev]);
    }

    if (data.productionOrderId) {
      setProductionOrders((prev) =>
        prev.map((order) =>
          order.id === data.productionOrderId
            ? { ...order, scrapQty: (order.scrapQty || 0) + data.quantity }
            : order
        )
      );
    }

    logAudit('Waste Management', 'post', 'ScrapWasteRecord', newRec.id, newRec.recordNumber, `Logged ${data.quantity} ${data.unit} scrap on ${data.itemName} (${data.scrapReason}). Cost: ${data.costImpact.toFixed(2)} br.`);
    addNotification('Scrap Logged', `Logged ${data.quantity} ${data.unit} scrap for ${data.itemCode}. Action: ${data.actionTaken}.`, 'warning', 'Waste & Scrap');
    return newRec;
  };

  const createReworkOrder = (data: Omit<ReworkOrder, 'id' | 'orderNumber' | 'createdAt' | 'status'>): ReworkOrder => {
    const nextNum = `RWK-2026-${String(reworkOrders.length + 13).padStart(4, '0')}`;
    const newRwk: ReworkOrder = {
      ...data,
      id: `RWK-${Date.now().toString().slice(-5)}`,
      orderNumber: nextNum,
      status: 'planned',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setReworkOrders((prev) => [newRwk, ...prev]);
    logAudit('Waste & Rework', 'create', 'ReworkOrder', newRwk.id, newRwk.orderNumber, `Created rework order ${newRwk.orderNumber} for lot ${newRwk.originalLotNumber} (${newRwk.quantityToRework} ${newRwk.unit}).`);
    addNotification('Rework Order Scheduled', `${newRwk.orderNumber} scheduled for material recovery.`, 'info', 'Waste & Scrap');
    return newRwk;
  };

  const updateReworkOrderStatus = (id: string, status: ReworkOrder['status'], goodYield?: number, scrapResidual?: number) => {
    setReworkOrders((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...(goodYield !== undefined ? { goodYieldQty: goodYield } : {}),
              ...(scrapResidual !== undefined ? { scrapResidualQty: scrapResidual } : {}),
            }
          : r
      )
    );
    logAudit('Waste & Rework', 'status_change', 'ReworkOrder', id, id, `Rework order ${id} status updated to ${status}.`);
    addNotification('Rework Status Updated', `Rework order ${id} marked as ${status}.`, 'info', 'Waste & Scrap');
  };

  // 19. Sales Orders & Dispatch Actions
  const createSalesOrder = (data: {
    customerId: string;
    deliveryDate: string;
    shippingAddress: string;
    lines: { itemId: string; orderedQty: number; unitPrice: number }[];
  }): SalesOrder => {
    const customer = customers.find((c) => c.id === data.customerId);
    const nextNum = `SO-2026-${String(salesOrders.length + 112).padStart(4, '0')}`;
    const lines = data.lines.map((l, idx) => {
      const item = itemsMap.get(l.itemId);
      return {
        id: `SOL-${Date.now().toString().slice(-4)}-${idx}`,
        itemId: l.itemId,
        itemCode: item?.code || l.itemId,
        itemName: item?.name || 'Item',
        orderedQty: Number(l.orderedQty),
        allocatedQty: 0,
        unit: item?.baseUnit || 'pcs',
        unitPrice: Number(l.unitPrice),
        total: Number(l.orderedQty) * Number(l.unitPrice),
      };
    });
    const totalAmount = lines.reduce((acc, l) => acc + l.total, 0);
    const newSo: SalesOrder = {
      id: nextNum,
      orderNumber: nextNum,
      customerId: data.customerId,
      customerName: customer?.name || 'Customer',
      orderDate: new Date().toISOString().split('T')[0],
      deliveryDate: data.deliveryDate,
      status: 'confirmed',
      shippingAddress: data.shippingAddress || customer?.shippingAddress || 'Customer Warehouse',
      lines,
      totalAmount,
    };
    setSalesOrders((prev) => [newSo, ...prev]);
    logAudit('Sales Orders', 'create', 'SalesOrder', newSo.id, newSo.orderNumber, `Created sales order ${newSo.orderNumber} for ${newSo.customerName} (${totalAmount.toFixed(2)} br).`);
    addNotification('Sales Order Created', `${newSo.orderNumber} confirmed for ${newSo.customerName}.`, 'info', 'Sales');
    return newSo;
  };

  const allocateSalesOrderStock = (salesOrderId: string): { success: boolean; message: string; allocatedLines: number } => {
    const so = salesOrders.find((s) => s.id === salesOrderId);
    if (!so) return { success: false, message: 'Sales order not found', allocatedLines: 0 };

    let allocatedCount = 0;
    const updatedLines = so.lines.map((line) => {
      const availableBalance = inventoryBalances
        .filter((b) => b.itemId === line.itemId && b.status === 'usable')
        .reduce((sum, b) => sum + (b.onHand - b.reserved), 0);

      const needed = line.orderedQty - line.allocatedQty;
      const canAllocate = Math.min(needed, Math.max(0, availableBalance));
      if (canAllocate > 0) {
        allocatedCount++;
        let remainingToReserve = canAllocate;
        setInventoryBalances((prev) =>
          prev.map((b) => {
            if (b.itemId === line.itemId && b.status === 'usable' && remainingToReserve > 0) {
              const availableOnLot = b.onHand - b.reserved;
              const reserveLot = Math.min(availableOnLot, remainingToReserve);
              remainingToReserve -= reserveLot;
              return { ...b, reserved: b.reserved + reserveLot };
            }
            return b;
          })
        );
        return { ...line, allocatedQty: line.allocatedQty + canAllocate };
      }
      return line;
    });

    const allAllocated = updatedLines.every((l) => l.allocatedQty >= l.orderedQty);
    const newStatus = allAllocated ? 'reserved' : updatedLines.some((l) => l.allocatedQty > 0) ? 'reserved' : so.status;

    setSalesOrders((prev) =>
      prev.map((s) => (s.id === salesOrderId ? { ...s, lines: updatedLines, status: newStatus } : s))
    );

    logAudit('Sales Orders', 'update', 'SalesOrder', so.id, so.orderNumber, `Allocated inventory stock for sales order ${so.orderNumber}.`);
    addNotification('Stock Allocated', `Finished goods reserved for ${so.orderNumber}.`, 'info', 'Sales');
    return { success: true, message: `Successfully allocated finished goods across ${allocatedCount} line(s).`, allocatedLines: allocatedCount };
  };

  const dispatchSalesOrder = (data: {
    salesOrderId: string;
    carrier: string;
    trackingNumber: string;
    lines: { itemId: string; lotNumber: string; shippedQty: number }[];
  }): CustomerDispatch => {
    const so = salesOrders.find((s) => s.id === data.salesOrderId);
    if (!so) throw new Error('Sales order not found');

    const nextDspNum = `DSP-2026-${String(dispatches.length + 46).padStart(4, '0')}`;
    const dispatchLines = data.lines.map((l) => {
      const item = itemsMap.get(l.itemId);
      return {
        itemId: l.itemId,
        itemCode: item?.code || l.itemId,
        lotNumber: l.lotNumber,
        shippedQty: Number(l.shippedQty),
        unit: item?.baseUnit || 'pcs',
      };
    });

    data.lines.forEach((l) => {
      const item = itemsMap.get(l.itemId);
      const unitCost = item?.standardCost || 50;

      setInventoryBalances((prev) =>
        prev.map((b) => {
          if (b.itemId === l.itemId && (!l.lotNumber || b.lotNumber === l.lotNumber)) {
            return {
              ...b,
              onHand: Math.max(0, b.onHand - l.shippedQty),
              reserved: Math.max(0, b.reserved - l.shippedQty),
            };
          }
          return b;
        })
      );

      const movement: StockMovement = {
        id: `MOV-${Date.now().toString().slice(-6)}-${l.itemId.slice(-4)}`,
        timestamp: new Date().toISOString(),
        movementType: 'sales_dispatch',
        itemId: l.itemId,
        itemCode: item?.code || l.itemId,
        itemName: item?.name || 'Finished Good',
        warehouseId: 'WH-FG-01',
        locationId: 'LOC-FG-01',
        lotNumber: l.lotNumber,
        quantity: -Number(l.shippedQty),
        unit: item?.baseUnit || 'pcs',
        referenceDocType: 'SO',
        referenceDocId: so.orderNumber,
        actor: currentUser.name,
        notes: `Dispatched to customer ${so.customerName} via ${data.carrier}. Tracking: ${data.trackingNumber}`,
        costPerUnit: unitCost,
        totalCost: -(Number(l.shippedQty) * unitCost),
      };
      setStockMovements((prev) => [movement, ...prev]);
    });

    const newDispatch: CustomerDispatch = {
      id: nextDspNum,
      dispatchNumber: nextDspNum,
      salesOrderId: so.id,
      salesOrderNumber: so.orderNumber,
      customerName: so.customerName,
      dispatchDate: new Date().toISOString().split('T')[0],
      carrier: data.carrier,
      trackingNumber: data.trackingNumber,
      status: 'in_transit',
      lines: dispatchLines,
    };

    setDispatches((prev) => [newDispatch, ...prev]);
    setSalesOrders((prev) =>
      prev.map((s) => (s.id === so.id ? { ...s, status: 'dispatched' } : s))
    );

    logAudit('Sales Dispatch', 'post', 'CustomerDispatch', newDispatch.id, newDispatch.dispatchNumber, `Dispatched sales order ${so.orderNumber} via ${data.carrier} (${data.trackingNumber}).`);
    addNotification('Order Dispatched', `Goods dispatched for ${so.customerName}. Note: ${newDispatch.dispatchNumber}`, 'info', 'Sales');
    return newDispatch;
  };

  // 20. Equipment & Maintenance Actions
  const scheduleMaintenanceOrder = (data: {
    equipmentId: string;
    type: MaintenanceWorkOrder['type'];
    priority: MaintenanceWorkOrder['priority'];
    description: string;
    scheduledDate: string;
    assignedTechnician: string;
    sparePartsUsed?: { itemId: string; itemName: string; quantity: number; cost: number }[];
  }): MaintenanceWorkOrder => {
    const equip = equipment.find((e) => e.id === data.equipmentId);
    const nextNum = `MWO-2026-${String(maintenanceOrders.length + 43).padStart(4, '0')}`;
    const spareParts = data.sparePartsUsed || [];
    const totalCost = spareParts.reduce((acc, p) => acc + p.cost, 2500);

    const newMwo: MaintenanceWorkOrder = {
      id: nextNum,
      workOrderNumber: nextNum,
      equipmentId: data.equipmentId,
      equipmentName: equip?.name || 'Equipment',
      type: data.type,
      priority: data.priority,
      status: 'scheduled',
      description: data.description,
      scheduledDate: data.scheduledDate,
      assignedTechnician: data.assignedTechnician,
      downtimeHours: 0,
      sparePartsUsed: spareParts,
      totalCost,
    };

    setMaintenanceOrders((prev) => [newMwo, ...prev]);
    if (data.type === 'emergency') {
      setEquipment((prev) =>
        prev.map((e) => (e.id === data.equipmentId ? { ...e, status: 'maintenance_scheduled' } : e))
      );
    }

    logAudit('Maintenance', 'create', 'MaintenanceWorkOrder', newMwo.id, newMwo.workOrderNumber, `Scheduled ${data.type} maintenance work order for ${newMwo.equipmentName}.`);
    addNotification('Maintenance Scheduled', `${newMwo.workOrderNumber} assigned to ${data.assignedTechnician}.`, 'info', 'Maintenance');
    return newMwo;
  };

  const completeMaintenanceOrder = (id: string, downtimeHours: number, notes?: string) => {
    const mwo = maintenanceOrders.find((m) => m.id === id);
    if (!mwo) return;

    if (mwo.sparePartsUsed && mwo.sparePartsUsed.length > 0) {
      mwo.sparePartsUsed.forEach((part) => {
        setInventoryBalances((prev) =>
          prev.map((b) => {
            if (b.itemId === part.itemId) {
              return { ...b, onHand: Math.max(0, b.onHand - part.quantity) };
            }
            return b;
          })
        );
        const partItem = itemsMap.get(part.itemId);
        const movement: StockMovement = {
          id: `MOV-${Date.now().toString().slice(-6)}-${part.itemId.slice(-4)}`,
          timestamp: new Date().toISOString(),
          movementType: 'scrap_writeoff',
          itemId: part.itemId,
          itemCode: partItem?.code || part.itemId,
          itemName: part.itemName,
          warehouseId: 'WH-RM-01',
          locationId: 'LOC-RM-01',
          quantity: -part.quantity,
          unit: 'pcs',
          referenceDocType: 'MNT',
          referenceDocId: mwo.workOrderNumber,
          actor: currentUser.name,
          notes: `Maintenance spare parts consumed for ${mwo.equipmentName}: ${notes || ''}`,
          costPerUnit: part.cost / Math.max(1, part.quantity),
          totalCost: -part.cost,
        };
        setStockMovements((prev) => [movement, ...prev]);
      });
    }

    setMaintenanceOrders((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              status: 'completed',
              completedDate: new Date().toISOString().split('T')[0],
              downtimeHours: Number(downtimeHours) || m.downtimeHours,
            }
          : m
      )
    );

    setEquipment((prev) =>
      prev.map((e) =>
        e.id === mwo.equipmentId
          ? {
              ...e,
              status: 'operational',
              lastMaintenanceDate: new Date().toISOString().split('T')[0],
            }
          : e
      )
    );

    logAudit('Maintenance', 'status_change', 'MaintenanceWorkOrder', mwo.id, mwo.workOrderNumber, `Completed maintenance on ${mwo.equipmentName} (${downtimeHours}h downtime).`);
    addNotification('Maintenance Completed', `${mwo.workOrderNumber} marked complete; ${mwo.equipmentName} restored to operational.`, 'info', 'Maintenance');
  };

  const logEquipmentBreakdown = (equipmentId: string, description: string) => {
    const equip = equipment.find((e) => e.id === equipmentId);
    setEquipment((prev) =>
      prev.map((e) => (e.id === equipmentId ? { ...e, status: 'breakdown' } : e))
    );

    scheduleMaintenanceOrder({
      equipmentId,
      type: 'emergency',
      priority: 'critical',
      description: `EMERGENCY BREAKDOWN: ${description}`,
      scheduledDate: new Date().toISOString().split('T')[0],
      assignedTechnician: 'Jack Higgins',
    });

    logAudit('Maintenance', 'status_change', 'Equipment', equipmentId, equip?.code || equipmentId, `Equipment ${equip?.name} experienced breakdown!`);
    addNotification('Equipment Breakdown', `${equip?.name} (${equip?.code}) is down! Emergency work order issued.`, 'critical', 'Maintenance');
  };

  // 21. Cycle Counting Actions
  const postCycleCountVariance = (data: {
    warehouseId: string;
    locationId: string;
    items: { itemId: string; countedQty: number; lotNumber?: string; reasonCode?: string }[];
  }): CycleCountRecord => {
    const nextNum = `CC-2026-${String(cycleCounts.length + 2).padStart(3, '0')}`;
    let totalVarianceCost = 0;

    const countItems = data.items.map((it) => {
      const item = itemsMap.get(it.itemId);
      const balance = inventoryBalances.find(
        (b) => b.itemId === it.itemId && b.warehouseId === data.warehouseId && (!it.lotNumber || b.lotNumber === it.lotNumber)
      );
      const systemOnHand = balance ? balance.onHand : 0;
      const varianceQty = it.countedQty - systemOnHand;
      const unitCost = item?.standardCost || 50;
      const varianceCost = varianceQty * unitCost;
      totalVarianceCost += varianceCost;

      if (varianceQty !== 0) {
        setInventoryBalances((prev) =>
          prev.map((b) => {
            if (b.itemId === it.itemId && b.warehouseId === data.warehouseId && (!it.lotNumber || b.lotNumber === it.lotNumber)) {
              return { ...b, onHand: it.countedQty };
            }
            return b;
          })
        );

        const movement: StockMovement = {
          id: `MOV-${Date.now().toString().slice(-6)}-${it.itemId.slice(-4)}`,
          timestamp: new Date().toISOString(),
          movementType: varianceQty > 0 ? 'inventory_adjustment_pos' : 'inventory_adjustment_neg',
          itemId: it.itemId,
          itemCode: item?.code || it.itemId,
          itemName: item?.name || 'Item',
          warehouseId: data.warehouseId,
          locationId: data.locationId,
          lotNumber: it.lotNumber || balance?.lotNumber,
          quantity: varianceQty,
          unit: item?.baseUnit || 'kg',
          referenceDocType: 'CC',
          referenceDocId: nextNum,
          actor: currentUser.name,
          notes: `Physical cycle count variance (${it.reasonCode || 'reconciliation'}).`,
          costPerUnit: unitCost,
          totalCost: varianceCost,
        };
        setStockMovements((prev) => [movement, ...prev]);
      }

      return {
        itemId: it.itemId,
        itemCode: item?.code || it.itemId,
        itemName: item?.name || 'Item',
        lotNumber: it.lotNumber || balance?.lotNumber,
        systemOnHand,
        countedOnHand: it.countedQty,
        varianceQty,
        varianceCost,
        unit: item?.baseUnit || 'kg',
        reasonCode: it.reasonCode || 'routine_cycle_count',
      };
    });

    const newCc: CycleCountRecord = {
      id: nextNum,
      countNumber: nextNum,
      warehouseId: data.warehouseId,
      locationId: data.locationId,
      countDate: new Date().toISOString().split('T')[0],
      countedBy: currentUser.name,
      status: 'posted',
      approvedBy: currentUser.name,
      items: countItems,
      totalVarianceCost,
    };

    setCycleCounts((prev) => [newCc, ...prev]);
    logAudit('Inventory Management', 'post', 'CycleCountRecord', newCc.id, newCc.countNumber, `Posted cycle count reconciliation ${newCc.countNumber}. Net variance: ${totalVarianceCost.toFixed(2)} br.`);
    addNotification('Cycle Count Posted', `${newCc.countNumber} reconciliation posted with ${countItems.length} items.`, 'info', 'Inventory');
    return newCc;
  };

  // 22. System Configuration Actions
  const updateCompanySettings = (settings: Partial<CompanySettings>) => {
    setCompanySettings((prev) => ({ ...prev, ...settings }));
    logAudit('System Settings', 'update', 'CompanySettings', 'GLOBAL', 'CFG', 'Updated enterprise company configuration and operating policies.');
    addNotification('Settings Saved', 'Company profile and operational rules updated.', 'info', 'Settings');
  };

  const updateNumberingSequence = (module: string, prefix: string, nextNumber: number) => {
    setNumberingSequences((prev) =>
      prev.map((s) => (s.module === module ? { ...s, prefix, nextNumber } : s))
    );
    logAudit('System Settings', 'update', 'NumberingSequence', module, prefix, `Updated document numbering pattern for "${module}" to prefix ${prefix}.`);
    addNotification('Sequence Updated', `Document series pattern for ${module} saved.`, 'info', 'Settings');
  };

  // 23. Reset Demo Data
  const resetAllDemoData = () => {
    setItems(INITIAL_ITEMS);
    setInventoryBalances(INITIAL_INVENTORY_BALANCES);
    setStockMovements(INITIAL_STOCK_MOVEMENTS);
    setWarehouses(INITIAL_WAREHOUSES);
    setLocations(INITIAL_LOCATIONS);
    setSuppliers(INITIAL_SUPPLIERS);
    setPurchaseOrders(INITIAL_PURCHASE_ORDERS);
    setGrns(INITIAL_GRNS);
    setFormulas(INITIAL_FORMULAS);
    setProductionOrders(INITIAL_PRODUCTION_ORDERS);
    setInspections(INITIAL_QUALITY_INSPECTIONS);
    setNcrs(INITIAL_NCRS);
    setEquipment(INITIAL_EQUIPMENT);
    setMaintenanceOrders(INITIAL_MAINTENANCE_ORDERS);
    setCustomers(INITIAL_CUSTOMERS);
    setSalesOrders(INITIAL_SALES_ORDERS);
    setDispatches(INITIAL_DISPATCHES);
    setScrapRecords(INITIAL_SCRAP_RECORDS);
    setReworkOrders(INITIAL_REWORK_ORDERS);
    setCycleCounts(INITIAL_CYCLE_COUNTS);
    setCompanySettings(INITIAL_COMPANY_SETTINGS);
    setNumberingSequences(INITIAL_NUMBERING_SEQUENCES);
    setAuditLog(INITIAL_AUDIT_LOG);
    setNotifications(INITIAL_NOTIFICATIONS);
    setAllUsers(INITIAL_USERS);
    setRoles(INITIAL_ROLES);
    setModuleManagers(INITIAL_MODULE_MANAGERS);
    setCurrentUser(INITIAL_USERS[0]);
    addNotification('Demo Data Reset', 'Demonstration data was restored to default state.', 'info', 'System');
  };

  const updateItemStandardCost = (itemId: string, newStandardCost: number) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, standardCost: Number(newStandardCost) } : it))
    );
    const targetItem = items.find((i) => i.id === itemId);
    const itemName = targetItem?.name || itemId;
    logAudit('Costing Engine', 'update', 'ItemMaster', itemId, itemId, `Standard unit cost updated to ${newStandardCost.toFixed(3)} br for item ${itemName}.`);
    addNotification('Standard Cost Updated', `Standard cost for ${itemName} updated to ${newStandardCost.toFixed(3)} br/unit.`, 'info', 'Costing & Finance');
  };

  return (
    <ErpContext.Provider
      value={{
        currentFactoryId,
        setCurrentFactoryId,
        currentWarehouseId,
        setCurrentWarehouseId,
        currentUser,
        setCurrentUser,
        allUsers,
        roles,
        moduleManagers,
        createUser,
        updateUser,
        updateUserPassword,
        updateUserEmail,
        toggleUserStatus,
        updateRolePermissions,
        createRole,
        updateUserModuleAccess,
        updateModuleManager,
        items,
        itemsMap,
        inventoryBalances,
        stockMovements,
        warehouses,
        locations,
        suppliers,
        purchaseOrders,
        grns,
        formulas,
        productionOrders,
        inspections,
        ncrs,
        equipment,
        maintenanceOrders,
        customers,
        salesOrders,
        dispatches,
        scrapRecords,
        reworkOrders,
        cycleCounts,
        companySettings,
        numberingSequences,
        auditLog,
        notifications,
        createItem,
        updateItem,
        createWarehouse,
        createLocation,
        createPurchaseOrder,
        cancelPurchaseOrder,
        createFormulaDraft,
        updateFormula,
        approveFormula,
        logScrapWasteRecord,
        createReworkOrder,
        updateReworkOrderStatus,
        createSalesOrder,
        allocateSalesOrderStock,
        dispatchSalesOrder,
        scheduleMaintenanceOrder,
        completeMaintenanceOrder,
        logEquipmentBreakdown,
        postCycleCountVariance,
        updateCompanySettings,
        updateNumberingSequence,
        createDraftProductionOrder,
        approveProductionOrder,
        releaseProductionOrder,
        updateProductionOrderStatus,
        rescheduleProductionOrder,
        updateOperationStatus,
        reserveOrderComponents,
        issueComponentMaterial,
        issueAllEligibleComponents,
        recordProductionOutput,
        createStockAdjustment,
        createStockTransfer,
        recordGoodsReceipt,
        recordMaterialReturn,
        reverseStockMovement,
        completeInTransitTransfer,
        approvePurchaseOrder,
        createPurchaseRequisition,
        createBulkReplenishmentOrders,
        postGrnToInventory,
        recordInspectionResult,
        recordBatchInspection,
        executeRecallContainment,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        updateItemStandardCost,
        resetAllDemoData,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
};

export const useErp = () => {
  const context = useContext(ErpContext);
  if (!context) {
    throw new Error('useErp must be used within an ErpProvider');
  }
  return context;
};
