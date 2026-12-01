import React, { useState } from 'react';
import {
  Download,
  FileText,
  FileSpreadsheet,
  Check,
  X,
  Info,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { openGlobalExportModal } from '../../utils/exportEvents';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: any[];
  filename?: string;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  title,
  data,
  filename = 'export_data',
}) => {
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'excel' | 'csv'>('pdf');
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!isOpen) return null;

  // Extract clean flat keys
  const keys = data && data.length
    ? Object.keys(data[0]).filter((k) => typeof data[0][k] !== 'object')
    : [];

  const convertToCSV = (objArray: any[]) => {
    if (!objArray || !objArray.length) return '';
    const header = keys.join(',');
    const rows = objArray.map((row) =>
      keys
        .map((k) => {
          const val = row[k] ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    return [header, ...rows].join('\n');
  };

  const csvContent = convertToCSV(data);

  // Download PDF Handler
  const handleDownloadPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const today = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

    // Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 45, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text('ASTER MANUFACTURING GROUP', 24, 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Factory Operations & Management System', 24, 35);

    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    doc.text(`Generated: ${today}`, pageWidth - 24, 20, { align: 'right' });
    doc.text('Currency: ETB (br)', pageWidth - 24, 32, { align: 'right' });

    // Document Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), 24, 70);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Record count: ${data.length} entries · Operational currency: Ethiopian Birr (ETB)`, 24, 84);

    // AutoTable rows
    const tableHeaders = keys.map((k) =>
      k.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase())
    );
    const tableRows = data.map((row) =>
      keys.map((k) => {
        const val = row[k];
        if (typeof val === 'number') {
          return val.toLocaleString();
        }
        return String(val ?? '');
      })
    );

    autoTable(doc, {
      startY: 96,
      head: [tableHeaders],
      body: tableRows,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 3.5, font: 'helvetica' },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    // Footers
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.line(24, pageHeight - 24, pageWidth - 24, pageHeight - 24);
      doc.text(
        'Aster Manufacturing Group · ISO 9001 / GMP Traceability Certified · OFFICIAL AUDIT RECORD',
        24,
        pageHeight - 12
      );
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - 24, pageHeight - 12, { align: 'right' });
    }

    doc.save(`${filename}_${new Date().toISOString().split('T')[0]}.pdf`);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  // Download Excel Handler
  const handleDownloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Auto-fit column widths
    const colWidths = keys.map((key) => {
      let maxLen = key.length;
      data.slice(0, 50).forEach((row) => {
        const cellVal = String(row[key] ?? '');
        if (cellVal.length > maxLen) maxLen = cellVal.length;
      });
      return { wch: Math.min(40, Math.max(12, maxLen + 3)) };
    });

    ws['!cols'] = colWidths;
    XLSX.utils.book_append_sheet(wb, ws, 'Export Data');
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  // Download CSV Handler
  const handleDownloadCSV = () => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  const handleExecuteDownload = () => {
    if (selectedFormat === 'pdf') {
      handleDownloadPDF();
    } else if (selectedFormat === 'excel') {
      handleDownloadExcel();
    } else {
      handleDownloadCSV();
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(csvContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-100" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden text-xs">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-2xs">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Export: {title}</h3>
              <p className="text-[11px] text-slate-500">
                Generate professional PDF or Excel report with ETB currency formatting
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-200/50">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Format Selection Cards */}
          <div>
            <label className="block font-bold text-slate-800 mb-2">Select Output Format:</label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedFormat('pdf')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  selectedFormat === 'pdf'
                    ? 'border-rose-600 bg-rose-50/40 ring-1 ring-rose-600 shadow-2xs font-semibold'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 text-rose-700 font-bold mb-1">
                  <FileText className="w-4 h-4" />
                  PDF Report
                </div>
                <div className="text-[10px] text-slate-500">Corporate letterhead & table styles</div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat('excel')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  selectedFormat === 'excel'
                    ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600 shadow-2xs font-semibold'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 text-emerald-700 font-bold mb-1">
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel (.xlsx)
                </div>
                <div className="text-[10px] text-slate-500">Auto-width columns & formulas</div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat('csv')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  selectedFormat === 'csv'
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 shadow-2xs font-semibold'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 text-blue-700 font-bold mb-1">
                  <Download className="w-4 h-4" />
                  Raw CSV
                </div>
                <div className="text-[10px] text-slate-500">Universal comma-separated text</div>
              </button>
            </div>
          </div>

          {/* Quick Preview or Link to Global Center */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-slate-700">
              <span className="font-semibold">Ready to export {data.length} records</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openGlobalExportModal();
                }}
                className="text-blue-600 hover:underline flex items-center gap-1 text-[11px] font-semibold"
              >
                Open Full Export Center <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-200 pt-2 font-mono">
              <span>Target: {filename}_{new Date().toISOString().split('T')[0]}.{selectedFormat === 'excel' ? 'xlsx' : selectedFormat}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-slate-600 hover:text-slate-900 underline flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : null}
                {copied ? 'Copied' : 'Copy CSV preview'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExecuteDownload}
            className={`px-4 py-1.5 text-xs font-semibold text-white rounded flex items-center gap-1.5 shadow-2xs transition-colors ${
              selectedFormat === 'pdf'
                ? 'bg-rose-600 hover:bg-rose-700'
                : selectedFormat === 'excel'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {downloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {downloaded ? 'Downloaded!' : `Download .${selectedFormat.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
