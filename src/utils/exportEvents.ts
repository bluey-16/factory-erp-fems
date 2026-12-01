export type ExportReportType = 'inventory' | 'mrp' | 'quality' | 'executive';

export interface OpenExportDetail {
  reportType?: ExportReportType;
  format?: 'pdf' | 'excel';
}

export function openGlobalExportModal(detail?: OpenExportDetail) {
  const event = new CustomEvent('open-global-export-modal', {
    detail: detail || { reportType: 'inventory', format: 'pdf' },
  });
  window.dispatchEvent(event);
}
