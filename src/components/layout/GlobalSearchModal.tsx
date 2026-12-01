import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Boxes, Factory, ShoppingBag, ShieldCheck, ArrowRight } from 'lucide-react';
import { useErp } from '../../context/ErpContext';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { items, productionOrders, purchaseOrders, inventoryBalances } = useErp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();

  const filteredItems = items
    .filter((i) => i.code.toLowerCase().includes(q) || i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q))
    .slice(0, 4);

  const filteredOrders = productionOrders
    .filter((o) => o.orderNumber.toLowerCase().includes(q) || o.targetItemName.toLowerCase().includes(q) || o.assignedLotNumber.toLowerCase().includes(q))
    .slice(0, 4);

  const filteredPos = purchaseOrders
    .filter((p) => p.poNumber.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q))
    .slice(0, 3);

  const filteredLots = inventoryBalances
    .filter((b) => b.lotNumber && b.lotNumber.toLowerCase().includes(q))
    .slice(0, 4);

  const handleSelect = (url: string) => {
    navigate(url);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-100">
        <div className="p-3 border-b border-slate-200 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type item name, code (e.g. SLES, FG-DISH), lot number, PO or Work Order..."
            className="w-full text-sm outline-hidden text-slate-900 placeholder:text-slate-400 bg-transparent font-medium"
          />
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4 text-xs">
          {/* Quick Item Master Matches */}
          <div>
            <div className="text-[10px] font-semibold uppercase text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
              <Boxes className="w-3.5 h-3.5" /> Items & Raw Materials
            </div>
            {filteredItems.length === 0 ? (
              <div className="text-slate-400 px-2 py-1">No items found</div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleSelect('/master-data')}
                  className="flex items-center justify-between p-2 rounded hover:bg-slate-50 cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-blue-600">{item.code}</span>
                    <span className="text-slate-800 font-medium">{item.name}</span>
                    <span className="text-slate-400">({item.category})</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                </div>
              ))
            )}
          </div>

          {/* Production Orders */}
          <div>
            <div className="text-[10px] font-semibold uppercase text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5" /> Production Work Orders
            </div>
            {filteredOrders.length === 0 ? (
              <div className="text-slate-400 px-2 py-1">No production orders found</div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => handleSelect('/production')}
                  className="flex items-center justify-between p-2 rounded hover:bg-slate-50 cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-800">{order.orderNumber}</span>
                    <span className="text-slate-700">{order.targetItemName}</span>
                    <span className="text-slate-400">· Lot: {order.assignedLotNumber}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                </div>
              ))
            )}
          </div>

          {/* Batches / Lots */}
          <div>
            <div className="text-[10px] font-semibold uppercase text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Batch & Traceability Lots
            </div>
            {filteredLots.length === 0 ? (
              <div className="text-slate-400 px-2 py-1">No lot balances found</div>
            ) : (
              filteredLots.map((bal) => (
                <div
                  key={bal.id}
                  onClick={() => handleSelect('/traceability')}
                  className="flex items-center justify-between p-2 rounded hover:bg-slate-50 cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-amber-700">{bal.lotNumber}</span>
                    <span className="text-slate-600 font-mono">
                      {bal.onHand} {bal.unit} ({bal.status})
                    </span>
                    <span className="text-slate-400">· Wh: {bal.warehouseId}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Navigate with arrows or click to jump to record</span>
          <kbd className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">ESC to close</kbd>
        </div>
      </div>
    </div>
  );
};
