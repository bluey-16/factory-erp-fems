import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, Factory, Layers, ShoppingBag, FlaskConical, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../context/ErpContext';

interface QuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickCreateModal: React.FC<QuickCreateModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const {
    formulas,
    items,
    warehouses,
    locations,
    createDraftProductionOrder,
    createStockAdjustment,
    createPurchaseRequisition,
    createFormulaDraft,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'production' | 'adjustment' | 'procurement' | 'formula'>('production');

  // Form states for Production
  const firstApprovedFormula = formulas.find((f) => f.status === 'approved') || formulas[0];
  const [selectedFormulaId, setSelectedFormulaId] = useState(firstApprovedFormula?.id || '');
  const [targetBatchQty, setTargetBatchQty] = useState(1500);

  // Form states for Adjustment
  const [adjItemId, setAdjItemId] = useState(items[0]?.id || '');
  const [adjWarehouseId, setAdjWarehouseId] = useState(warehouses[0]?.id || '');
  const [adjQty, setAdjQty] = useState(25);
  const [adjReason, setAdjReason] = useState('Spot inventory count correction');

  // Form states for Requisition
  const [reqItemId, setReqItemId] = useState(items[0]?.id || '');
  const [reqQty, setReqQty] = useState(1000);
  const [reqDate, setReqDate] = useState(new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]);

  // Form states for Master Formula
  const finishedGoods = items.filter((i) => i.category === 'finished_goods');
  const [fmlTargetId, setFmlTargetId] = useState(finishedGoods[0]?.id || items[0]?.id || '');
  const [fmlCode, setFmlCode] = useState('FML-SOAP-1000');
  const [fmlName, setFmlName] = useState('Custom Soap Formulation');
  const [fmlBatchSize, setFmlBatchSize] = useState(1000);
  const [fmlStatus, setFmlStatus] = useState<'approved' | 'draft'>('approved');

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

  const handleCreateProduction = (e: React.FormEvent) => {
    e.preventDefault();
    const formula = formulas.find((f) => f.id === selectedFormulaId) || formulas.find((f) => f.status === 'approved');
    if (!formula) {
      alert('No formula found.');
      return;
    }
    if (formula.status !== 'approved') {
      alert(`Manufacturing Policy: Cannot create work order from formula "${formula.name}" because its status is "${formula.status}". Only APPROVED formulas are authorized for manufacturing release.`);
      return;
    }
    const scaleFactor = targetBatchQty / formula.referenceBatchSize;

    try {
      createDraftProductionOrder({
        targetItemId: formula.targetItemId,
        targetItemCode: formula.targetItemCode,
        targetItemName: formula.targetItemName,
        formulaId: formula.id,
        formulaVersion: formula.version,
        plannedQuantity: targetBatchQty,
        targetUnit: formula.batchUnit,
        scaleFactor,
        standardCostEstimate: Number((formula.standardBatchCost * scaleFactor).toFixed(2)),
        notes: `Quick created for ${formula.name}`,
      });

      onClose();
      navigate('/production');
    } catch (err: any) {
      alert(err.message || 'Failed to create production order');
    }
  };

  const handleCreateAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const item = items.find((i) => i.id === adjItemId) || items[0];
    const loc = locations.find((l) => l.warehouseId === adjWarehouseId) || locations[0];

    createStockAdjustment({
      itemId: item.id,
      warehouseId: adjWarehouseId,
      locationId: loc.id,
      quantity: adjQty,
      unit: item.baseUnit,
      reason: adjReason,
    });

    onClose();
    navigate('/inventory');
  };

  const handleCreateRequisition = (e: React.FormEvent) => {
    e.preventDefault();
    createPurchaseRequisition(reqItemId, reqQty, reqDate);
    onClose();
    navigate('/procurement');
  };

  const handleCreateFormula = (e: React.FormEvent) => {
    e.preventDefault();
    const targetItem = items.find((i) => i.id === fmlTargetId) || items[0];
    const rawMaterials = items.filter((i) => i.category === 'raw_material');
    const packagingMaterials = items.filter((i) => i.category === 'packaging');

    createFormulaDraft({
      code: fmlCode.trim() || `FML-${targetItem?.code || 'SOAP'}-1000`,
      name: fmlName.trim() || `${targetItem?.name || 'Soap'} Formulation`,
      targetItemId: targetItem?.id,
      targetItemCode: targetItem?.code,
      targetItemName: targetItem?.name,
      version: '1.0',
      status: fmlStatus,
      referenceBatchSize: Number(fmlBatchSize) || 1000,
      batchUnit: 'kg',
      expectedYieldPercent: 98.8,
      permittedLossPercent: 1.2,
      industryProfile: 'soap_detergent',
      lines: rawMaterials.slice(0, 3).map((rm, idx) => ({
        id: `FL-${Date.now()}-${idx + 1}`,
        sequence: idx + 1,
        itemId: rm.id,
        itemCode: rm.code,
        itemName: rm.name,
        componentType: 'raw_material',
        referenceQuantity: idx === 0 ? 180 : idx === 1 ? 90 : 25,
        unit: 'kg',
        additionStage: 'Stage 1 - Main Reactor',
        permittedTolerancePercent: 1.0,
      })),
      packagingLines: packagingMaterials.slice(0, 2).map((pkg, idx) => ({
        id: `FPL-${Date.now()}-${idx + 1}`,
        sequence: idx + 1,
        itemId: pkg.id,
        itemCode: pkg.code,
        itemName: pkg.name,
        quantityPerBatch: 1000,
        unit: 'pcs',
      })),
    });

    onClose();
    navigate('/formulas');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-100">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Quick Create Action</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-100/70 p-1 gap-1 text-xs font-medium overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('production')}
            className={`flex-1 py-1.5 px-2.5 rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'production' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Factory className="w-3.5 h-3.5 text-blue-600" />
            Production
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('formula')}
            className={`flex-1 py-1.5 px-2.5 rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'formula' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-indigo-600" />
            Master Formula
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('adjustment')}
            className={`flex-1 py-1.5 px-2.5 rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'adjustment' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-amber-600" />
            Adjustment
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('procurement')}
            className={`flex-1 py-1.5 px-2.5 rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'procurement' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
            Requisition
          </button>
        </div>

        {/* Forms */}
        <div className="p-5">
          {activeTab === 'production' && (
            <form onSubmit={handleCreateProduction} className="space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700">Select BOM / Approved Formula</label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('formula')}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:underline"
                  >
                    <Plus className="w-3 h-3" />
                    + New Master Formula
                  </button>
                </div>
                <select
                  value={selectedFormulaId}
                  onChange={(e) => setSelectedFormulaId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                >
                  {formulas.map((f) => (
                    <option key={f.id} value={f.id} disabled={f.status !== 'approved'}>
                      {f.name} (v{f.version}) {f.status === 'approved' ? '— ✓ APPROVED' : `— [LOCKED: ${f.status.toUpperCase()}]`}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Reference base: 1,000 kg. Component requirements are exploded automatically via Formula Engine.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Production Batch Size (kg / units)</label>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={targetBatchQty}
                  onChange={(e) => setTargetBatchQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800 font-mono"
                  required
                />
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded p-3 text-blue-900">
                <span className="font-semibold">Calculated Scale Factor:</span>{' '}
                <span className="font-mono font-bold">{(targetBatchQty / 1000).toFixed(2)}x</span>
                <p className="mt-1 text-[11px] text-blue-800">
                  Will create a Draft Work Order and compare requirements against available inventory balances.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Draft Order
                </button>
              </div>
            </form>
          )}

          {activeTab === 'adjustment' && (
            <form onSubmit={handleCreateAdjustment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Item</label>
                <select
                  value={adjItemId}
                  onChange={(e) => setAdjItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Warehouse</label>
                <select
                  value={adjWarehouseId}
                  onChange={(e) => setAdjWarehouseId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quantity Adjustment (+ or -)</label>
                <input
                  type="number"
                  value={adjQty}
                  onChange={(e) => setAdjQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Adjustment Reason</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Post Adjustment
                </button>
              </div>
            </form>
          )}

          {activeTab === 'procurement' && (
            <form onSubmit={handleCreateRequisition} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Material / Packaging</label>
                <select
                  value={reqItemId}
                  onChange={(e) => setReqItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requisition Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={reqQty}
                  onChange={(e) => setReqQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Required Need-by Date</label>
                <input
                  type="date"
                  value={reqDate}
                  onChange={(e) => setReqDate(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Submit Requisition
                </button>
              </div>
            </form>
          )}

          {activeTab === 'formula' && (
            <form onSubmit={handleCreateFormula} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Finished Good SKU <span className="text-rose-500">*</span>
                </label>
                <select
                  value={fmlTargetId}
                  onChange={(e) => {
                    setFmlTargetId(e.target.value);
                    const it = items.find((i) => i.id === e.target.value);
                    if (it) {
                      setFmlCode(`FML-${it.code}-1000`);
                      setFmlName(`${it.name} Formulation`);
                    }
                  }}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800 bg-white"
                  required
                >
                  {finishedGoods.map((fg) => (
                    <option key={fg.id} value={fg.id}>
                      {fg.code} - {fg.name} ({fg.baseUnit})
                    </option>
                  ))}
                  {finishedGoods.length === 0 &&
                    items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.code} - {it.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Formula Code</label>
                  <input
                    type="text"
                    value={fmlCode}
                    onChange={(e) => setFmlCode(e.target.value)}
                    className="w-full border border-slate-300 rounded p-2 text-slate-800 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Basis (kg)</label>
                  <input
                    type="number"
                    value={fmlBatchSize}
                    onChange={(e) => setFmlBatchSize(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded p-2 text-slate-800 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Formula Name</label>
                <input
                  type="text"
                  value={fmlName}
                  onChange={(e) => setFmlName(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Release</label>
                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="quick_fml_status"
                      checked={fmlStatus === 'approved'}
                      onChange={() => setFmlStatus('approved')}
                      className="accent-emerald-600"
                    />
                    <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      Approved (Ready for Work Orders)
                    </span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="quick_fml_status"
                      checked={fmlStatus === 'draft'}
                      onChange={() => setFmlStatus('draft')}
                      className="accent-amber-600"
                    />
                    <span className="font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Draft (Under Review)
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/formulas');
                  }}
                  className="text-blue-600 hover:text-blue-800 font-medium"
                >
                  Open Full Recipe Builder →
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium flex items-center gap-1 shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Save Formula
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
