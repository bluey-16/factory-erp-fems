import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';

// 20 Modules & Features
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ShopFloorKioskPage } from '../features/kiosk/ShopFloorKioskPage';
import { MasterDataPage } from '../features/master-data/MasterDataPage';
import { InventoryLedgerPage } from '../features/inventory/InventoryLedgerPage';
import { WarehousePage } from '../features/warehouses/WarehousePage';
import { ProcurementPage } from '../features/procurement/ProcurementPage';
import { FormulasPage } from '../features/formulas/FormulasPage';
import { PlanningPage } from '../features/production-planning/PlanningPage';
import { ProductionPage } from '../features/production/ProductionPage';
import { QualityPage } from '../features/quality/QualityPage';
import { WasteYieldPage } from '../features/waste/WasteYieldPage';
import { TraceabilityPage } from '../features/traceability/TraceabilityPage';
import { SalesOrdersPage } from '../features/sales/SalesOrdersPage';
import { CostingPage } from '../features/costing/CostingPage';
import { MaintenancePage } from '../features/maintenance/MaintenancePage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { UsersApprovalsPage } from '../features/users/UsersApprovalsPage';
import { AuditTrailPage } from '../features/audit/AuditTrailPage';
import { NotificationsPage } from '../features/notifications/NotificationsPage';
import { SettingsPage } from '../features/settings/SettingsPage';

// Smart Lab Solutions Phase 1 Modules
import { GoodsReceivingPage } from '../features/inventory/GoodsReceivingPage';
import { TransfersPage } from '../features/inventory/TransfersPage';
import { ReconciliationPage } from '../features/inventory/ReconciliationPage';
import { ProductionIssuesReturnsPage } from '../features/inventory/ProductionIssuesReturnsPage';
import { FinishedGoodsReceiptsPage } from '../features/inventory/FinishedGoodsReceiptsPage';
import { BatchExpiryPage } from '../features/inventory/BatchExpiryPage';
import { HcmIntegrationHubPage } from '../features/hcm/HcmIntegrationHubPage';
import { ImplementationRoadmapPage } from '../features/roadmap/ImplementationRoadmapPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      // Phase 1 Inventory Core Routes
      { path: 'inventory', element: <InventoryLedgerPage /> },
      { path: 'receiving', element: <GoodsReceivingPage /> },
      { path: 'warehouses', element: <WarehousePage /> },
      { path: 'transfers', element: <TransfersPage /> },
      { path: 'reconciliation', element: <ReconciliationPage /> },
      { path: 'material-issues', element: <ProductionIssuesReturnsPage /> },
      { path: 'fg-receipts', element: <FinishedGoodsReceiptsPage /> },
      { path: 'batch-tracking', element: <BatchExpiryPage /> },
      { path: 'master-data', element: <MasterDataPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'hcm-integration', element: <HcmIntegrationHubPage /> },
      { path: 'proposal-roadmap', element: <ImplementationRoadmapPage /> },

      // Manufacturing Baseline & Supply Chain
      { path: 'kiosk', element: <ShopFloorKioskPage /> },
      { path: 'procurement', element: <ProcurementPage /> },
      { path: 'formulas', element: <FormulasPage /> },
      { path: 'planning', element: <PlanningPage /> },
      { path: 'mrp', element: <PlanningPage /> },
      { path: 'production', element: <ProductionPage /> },
      { path: 'quality', element: <QualityPage /> },
      { path: 'waste', element: <WasteYieldPage /> },
      { path: 'traceability', element: <TraceabilityPage /> },
      { path: 'sales', element: <SalesOrdersPage /> },
      { path: 'costing', element: <CostingPage /> },
      { path: 'maintenance', element: <MaintenancePage /> },
      { path: 'users', element: <UsersApprovalsPage /> },
      { path: 'audit', element: <AuditTrailPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
