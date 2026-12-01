import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { DemoBanner } from '../shared/DemoBanner';
import { GlobalSearchModal } from './GlobalSearchModal';
import { QuickCreateModal } from './QuickCreateModal';
import { BarcodeModal } from '../shared/BarcodeModal';
import { GlobalExportModal } from '../shared/GlobalExportModal';
import { ExportReportType } from '../../utils/exportEvents';

export const AppShell: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportReportType, setExportReportType] = useState<ExportReportType>('inventory');
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel'>('pdf');

  React.useEffect(() => {
    const handleOpenExport = (e: any) => {
      if (e.detail?.reportType) setExportReportType(e.detail.reportType);
      if (e.detail?.format) setExportFormat(e.detail.format);
      setExportModalOpen(true);
    };

    window.addEventListener('open-global-export-modal', handleOpenExport);
    return () => {
      window.removeEventListener('open-global-export-modal', handleOpenExport);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* 1. Persistent Demonstration & Environmental Banner */}
      <DemoBanner />

      <div className="flex flex-1 overflow-hidden relative">
        {/* 2. Desktop & Tablet Sidebar */}
        <div className="hidden sm:flex shrink-0">
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 sm:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-64 bg-slate-900 h-full flex flex-col shadow-2xl">
              <Sidebar
                collapsed={false}
                onToggleCollapse={() => setMobileMenuOpen(false)}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* 3. Main Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TopBar
            onOpenSearch={() => setSearchOpen(true)}
            onOpenBarcode={() => setBarcodeOpen(true)}
            onToggleMobileMenu={() => setMobileMenuOpen(true)}
            onOpenQuickCreate={() => setQuickCreateOpen(true)}
            onOpenExport={() => {
              setExportReportType('inventory');
              setExportModalOpen(true);
            }}
          />

          <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/70">
            <div className="max-w-7xl mx-auto space-y-6">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {/* Global Modals */}
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <BarcodeModal isOpen={barcodeOpen} onClose={() => setBarcodeOpen(false)} />
      <QuickCreateModal isOpen={quickCreateOpen} onClose={() => setQuickCreateOpen(false)} />
      <GlobalExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        initialReportType={exportReportType}
        initialFormat={exportFormat}
      />
    </div>
  );
};
