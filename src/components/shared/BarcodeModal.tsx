import React, { useState, useEffect } from 'react';
import { QrCode, Scan, X, CheckCircle2, ArrowRight } from 'lucide-react';
import { useErp } from '../../context/ErpContext';

interface BarcodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanResult?: (code: string) => void;
  title?: string;
}

export const BarcodeModal: React.FC<BarcodeModalProps> = ({
  isOpen,
  onClose,
  onScanResult,
  title = 'Barcode & QR Scanner Terminal',
}) => {
  const { items, inventoryBalances } = useErp();
  const [manualCode, setManualCode] = useState('');
  const [scannedEntity, setScannedEntity] = useState<any>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSimulateScan = (code: string) => {
    setManualCode(code);
    processCode(code);
  };

  const processCode = (code: string) => {
    const trimmed = code.trim();
    // Check if it's an item code
    const foundItem = items.find((i) => i.code.toLowerCase() === trimmed.toLowerCase());
    if (foundItem) {
      setScannedEntity({ type: 'Item Master', data: foundItem });
      setStatusMessage(`Found Item: ${foundItem.name} (${foundItem.code})`);
      if (onScanResult) onScanResult(trimmed);
      return;
    }

    // Check if it's a lot number
    const foundLot = inventoryBalances.find(
      (b) => b.lotNumber?.toLowerCase() === trimmed.toLowerCase()
    );
    if (foundLot) {
      const relatedItem = items.find((i) => i.id === foundLot.itemId);
      setScannedEntity({ type: 'Batch Lot', data: { ...foundLot, itemName: relatedItem?.name } });
      setStatusMessage(`Found Lot: ${foundLot.lotNumber} (${relatedItem?.name || ''})`);
      if (onScanResult) onScanResult(trimmed);
      return;
    }

    setScannedEntity(null);
    setStatusMessage(`No record found matching code: "${trimmed}"`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Scan className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Viewfinder simulator */}
          <div className="relative bg-slate-950 rounded-lg p-6 flex flex-col items-center justify-center text-center overflow-hidden border border-slate-800">
            <div className="w-48 h-32 border-2 border-dashed border-blue-400/80 rounded-lg flex items-center justify-center relative">
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-blue-400 -mt-0.5 -ml-0.5" />
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-blue-400 -mt-0.5 -mr-0.5" />
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-blue-400 -mb-0.5 -ml-0.5" />
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-blue-400 -mb-0.5 -mr-0.5" />
              <div className="absolute inset-x-0 h-0.5 bg-blue-500/50 animate-pulse top-1/2" />
              <Scan className="w-10 h-10 text-blue-400/50 animate-bounce" />
            </div>
            <p className="text-xs text-slate-400 mt-3">
              Position barcode/QR within frame or select sample code below
            </p>
          </div>

          {/* Quick Sample Barcodes / QR codes */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Quick Test Sample Barcodes:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {items.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSimulateScan(item.code)}
                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-mono border border-slate-200 transition-colors"
                >
                  {item.code} ({item.name.slice(0, 10)}...)
                </button>
              ))}
              {inventoryBalances
                .filter((b) => b.lotNumber)
                .slice(0, 2)
                .map((b) => (
                  <button
                    key={b.id}
                    onClick={() => handleSimulateScan(b.lotNumber!)}
                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-[11px] font-mono border border-blue-200 transition-colors"
                  >
                    {b.lotNumber} (Lot)
                  </button>
                ))}
            </div>
          </div>

          {/* Manual Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              processCode(manualCode);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Or type barcode / lot number..."
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-medium transition-colors flex items-center gap-1 shadow-2xs"
            >
              <span>Scan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Result Output */}
          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-xs ${
                scannedEntity
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                {scannedEntity && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                {statusMessage}
              </div>
              {scannedEntity && (
                <div className="mt-2 text-xs space-y-1 font-mono text-slate-700 border-t border-emerald-200/50 pt-1.5">
                  <div>Type: {scannedEntity.type}</div>
                  {scannedEntity.type === 'Item Master' ? (
                    <>
                      <div>Category: {scannedEntity.data.category}</div>
                      <div>Base Unit: {scannedEntity.data.baseUnit} | Reorder: {scannedEntity.data.reorderPoint}</div>
                      <div>Standard Cost: {scannedEntity.data.standardCost} br</div>
                    </>
                  ) : (
                    <>
                      <div>Warehouse: {scannedEntity.data.warehouseId} | Loc: {scannedEntity.data.locationId}</div>
                      <div>Status: <span className="font-bold uppercase">{scannedEntity.data.status}</span></div>
                      <div>On-Hand: {scannedEntity.data.onHand} {scannedEntity.data.unit}</div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Close Scanner
          </button>
        </div>
      </div>
    </div>
  );
};
