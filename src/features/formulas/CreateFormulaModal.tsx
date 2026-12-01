import React, { useState } from 'react';
import {
  X,
  FlaskConical,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Package,
  Layers,
  Sparkles,
  Info,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { Formula, FormulaLine, FormulaStatus } from '../../types/erp';

interface CreateFormulaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (createdFormula: Formula) => void;
  initialTemplate?: Formula | null;
}

export const CreateFormulaModal: React.FC<CreateFormulaModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  initialTemplate,
}) => {
  const { items, currentUser, createFormulaDraft, approveFormula } = useErp();

  const finishedGoods = items.filter((i) => i.category === 'finished_goods');
  const rawMaterials = items.filter((i) => i.category === 'raw_material');
  const packagingMaterials = items.filter((i) => i.category === 'packaging');

  const defaultTarget = finishedGoods[0] || items[0];

  const [targetItemId, setTargetItemId] = useState<string>(
    initialTemplate?.targetItemId || defaultTarget?.id || ''
  );
  const [code, setCode] = useState<string>(
    initialTemplate
      ? `${initialTemplate.code}-REV`
      : `FML-${defaultTarget?.code || 'SOAP'}-1000`
  );
  const [name, setName] = useState<string>(
    initialTemplate
      ? `${initialTemplate.name} (Revision)`
      : `${defaultTarget?.name || 'Soap'} Formulation`
  );
  const [version, setVersion] = useState<string>(
    initialTemplate ? '2.0' : '1.0'
  );
  const [referenceBatchSize, setReferenceBatchSize] = useState<number>(
    initialTemplate?.referenceBatchSize || 1000
  );
  const [batchUnit, setBatchUnit] = useState<string>(
    initialTemplate?.batchUnit || 'kg'
  );
  const [expectedYieldPercent, setExpectedYieldPercent] = useState<number>(
    initialTemplate?.expectedYieldPercent || 98.8
  );
  const [permittedLossPercent, setPermittedLossPercent] = useState<number>(
    initialTemplate?.permittedLossPercent || 1.2
  );
  const [status, setStatus] = useState<FormulaStatus>('approved');
  const [description, setDescription] = useState<string>(
    initialTemplate?.description ||
      'Production master formula specifying active chemical ingredients, reactor stages, and primary packaging.'
  );

  // Ingredient Lines
  const [lines, setLines] = useState<
    Array<{
      itemId: string;
      referenceQuantity: number;
      additionStage: string;
      permittedTolerancePercent: number;
      activeConcentrationRequired?: number;
      notes?: string;
    }>
  >(
    initialTemplate
      ? initialTemplate.lines.map((l) => ({
          itemId: l.itemId,
          referenceQuantity: l.referenceQuantity,
          additionStage: l.additionStage,
          permittedTolerancePercent: l.permittedTolerancePercent,
          activeConcentrationRequired: l.activeConcentrationRequired,
          notes: l.notes,
        }))
      : [
          {
            itemId: rawMaterials[0]?.id || '',
            referenceQuantity: 180,
            additionStage: 'Stage 1 - Hot Water Premix Tank',
            permittedTolerancePercent: 1.0,
            activeConcentrationRequired: 70,
            notes: 'High shear paddle dispersion',
          },
          {
            itemId: rawMaterials[1]?.id || '',
            referenceQuantity: 90,
            additionStage: 'Stage 2 - Main Reactor Neutralizer',
            permittedTolerancePercent: 0.8,
            activeConcentrationRequired: 96,
            notes: 'Continuous dosing with cooling',
          },
          {
            itemId: rawMaterials[2]?.id || '',
            referenceQuantity: 24,
            additionStage: 'Stage 2 - Main Reactor Neutralizer',
            permittedTolerancePercent: 0.5,
            activeConcentrationRequired: 50,
            notes: 'Titrate to target pH 6.8 - 7.2',
          },
          {
            itemId: rawMaterials[4]?.id || '',
            referenceQuantity: 18,
            additionStage: 'Stage 3 - Viscosity & Salt Trim',
            permittedTolerancePercent: 1.5,
            notes: 'Adjust viscosity to 2,800 cP',
          },
        ]
  );

  // Packaging Lines
  const [packagingLines, setPackagingLines] = useState<
    Array<{
      itemId: string;
      quantityPerBatch: number;
      notes?: string;
    }>
  >(
    initialTemplate
      ? initialTemplate.packagingLines.map((p) => ({
          itemId: p.itemId,
          quantityPerBatch: p.quantityPerBatch,
          notes: p.notes,
        }))
      : [
          {
            itemId: packagingMaterials[0]?.id || '',
            quantityPerBatch: 1000,
            notes: 'Primary 1L HDPE bottle container',
          },
          {
            itemId: packagingMaterials[1]?.id || '',
            quantityPerBatch: 1000,
            notes: '28mm dispensing closure',
          },
        ]
  );

  if (!isOpen) return null;

  // When target item changes, auto-suggest code & name if not heavily customized
  const handleTargetItemChange = (newTargetId: string) => {
    setTargetItemId(newTargetId);
    const it = items.find((i) => i.id === newTargetId);
    if (it) {
      setCode(`FML-${it.code}-1000`);
      setName(`${it.name} Formulation`);
    }
  };

  const handleAddIngredient = () => {
    const defaultRm = rawMaterials[0] || items[0];
    setLines((prev) => [
      ...prev,
      {
        itemId: defaultRm?.id || '',
        referenceQuantity: 10,
        additionStage: 'Stage 1 - Main Reactor',
        permittedTolerancePercent: 1.0,
        notes: '',
      },
    ]);
  };

  const handleRemoveIngredient = (index: number) => {
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleIngredientChange = (
    index: number,
    field: string,
    value: string | number
  ) => {
    setLines((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        return {
          ...row,
          [field]: value,
        };
      })
    );
  };

  const handleAddPackaging = () => {
    const defaultPkg = packagingMaterials[0] || items[0];
    setPackagingLines((prev) => [
      ...prev,
      {
        itemId: defaultPkg?.id || '',
        quantityPerBatch: 1000,
        notes: '',
      },
    ]);
  };

  const handleRemovePackaging = (index: number) => {
    setPackagingLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handlePackagingChange = (
    index: number,
    field: string,
    value: string | number
  ) => {
    setPackagingLines((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        return {
          ...row,
          [field]: value,
        };
      })
    );
  };

  const totalRawWeight = lines.reduce(
    (sum, l) => sum + (Number(l.referenceQuantity) || 0),
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const selectedTarget = items.find((i) => i.id === targetItemId);

    const formattedLines: FormulaLine[] = lines.map((l, idx) => {
      const it = items.find((i) => i.id === l.itemId);
      return {
        id: `FL-${Date.now()}-${idx + 1}`,
        sequence: idx + 1,
        itemId: l.itemId,
        itemCode: it?.code || '',
        itemName: it?.name || 'Chemical',
        componentType: 'raw_material',
        referenceQuantity: Number(l.referenceQuantity) || 0,
        unit: it?.baseUnit || 'kg',
        additionStage: l.additionStage || 'Main Reactor',
        permittedTolerancePercent: Number(l.permittedTolerancePercent) || 1.0,
        activeConcentrationRequired: l.activeConcentrationRequired
          ? Number(l.activeConcentrationRequired)
          : undefined,
        notes: l.notes,
      };
    });

    const formattedPkgLines = packagingLines.map((p, idx) => {
      const it = items.find((i) => i.id === p.itemId);
      return {
        id: `FPL-${Date.now()}-${idx + 1}`,
        sequence: idx + 1,
        itemId: p.itemId,
        itemCode: it?.code || '',
        itemName: it?.name || 'Packaging Component',
        quantityPerBatch: Number(p.quantityPerBatch) || 0,
        unit: it?.baseUnit || 'pcs',
        notes: p.notes,
      };
    });

    const newFormula = createFormulaDraft({
      code: code.trim(),
      name: name.trim(),
      targetItemId,
      targetItemCode: selectedTarget?.code || '',
      targetItemName: selectedTarget?.name || '',
      version: version.trim() || '1.0',
      status,
      referenceBatchSize: Number(referenceBatchSize) || 1000,
      batchUnit,
      expectedYieldPercent: Number(expectedYieldPercent) || 98.8,
      permittedLossPercent: Number(permittedLossPercent) || 1.2,
      description: description.trim(),
      industryProfile: 'soap_detergent',
      lines: formattedLines,
      packagingLines: formattedPkgLines,
      author: currentUser.name,
      approvedBy: status === 'approved' ? currentUser.name : undefined,
      approvalDate:
        status === 'approved'
          ? new Date().toISOString().split('T')[0]
          : undefined,
    });

    onCreated(newFormula);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-4xl w-full my-6 text-xs animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50 rounded-t-xl">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {initialTemplate ? 'Duplicate / Revise Master Formula' : 'Add New Master Formula (BOM Recipe)'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Define the canonical recipe, chemical ingredient proportions, addition stages, and packaging requirements.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5 flex-1">
          {/* Section 1: General Information */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                1. Master Recipe Identity & Target Finished Good
              </h3>
              <span className="text-[10px] font-mono text-slate-500">Author: {currentUser.name}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Finished Good <span className="text-rose-500">*</span>
                </label>
                <select
                  value={targetItemId}
                  onChange={(e) => handleTargetItemChange(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5 bg-white font-medium text-slate-800"
                  required
                >
                  {finishedGoods.map((fg) => (
                    <option key={fg.id} value={fg.id}>
                      {fg.code} — {fg.name} ({fg.baseUnit})
                    </option>
                  ))}
                  {finishedGoods.length === 0 &&
                    items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.code} — {it.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Formula Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. FML-DISH-PREM-1000"
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Formula Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ultra Clean Dishwash Liquid"
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Recipe Version</label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="e.g. 1.0 or 2.1"
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reference Batch Basis</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={referenceBatchSize}
                    onChange={(e) => setReferenceBatchSize(Number(e.target.value))}
                    min="1"
                    className="w-full border border-slate-300 rounded p-1.5 font-mono font-bold"
                    required
                  />
                  <select
                    value={batchUnit}
                    onChange={(e) => setBatchUnit(e.target.value)}
                    className="w-20 border border-slate-300 rounded p-1.5 bg-white"
                  >
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Initial Formula Status <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-3 pt-1 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="approved"
                      checked={status === 'approved'}
                      onChange={() => setStatus('approved')}
                      className="accent-emerald-600"
                    />
                    <span className="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      Approved (Active)
                    </span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="draft"
                      checked={status === 'draft'}
                      onChange={() => setStatus('draft')}
                      className="accent-amber-600"
                    />
                    <span className="font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      Draft (Under Review)
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expected Good Yield %</label>
                <input
                  type="number"
                  step="0.1"
                  min="50"
                  max="100"
                  value={expectedYieldPercent}
                  onChange={(e) => setExpectedYieldPercent(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Permitted Loss / Scrap %</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={permittedLossPercent}
                  onChange={(e) => setPermittedLossPercent(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description / Notes</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Formulation specifications..."
                  className="w-full border border-slate-300 rounded p-1.5"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Chemical Ingredients / BOM Lines */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  2. Chemical Ingredients & Active Raw Materials (BOM)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Specified for standard {referenceBatchSize} {batchUnit} batch. Currently totaling{' '}
                  <strong className="text-slate-900">{totalRawWeight.toLocaleString()} {batchUnit}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddIngredient}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 self-start sm:self-auto shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Chemical Ingredient
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Chemical Raw Material</th>
                    <th className="py-2 px-3 text-right">Reference Qty ({batchUnit})</th>
                    <th className="py-2 px-3">Addition Stage</th>
                    <th className="py-2 px-3 text-right">Tolerance %</th>
                    <th className="py-2 px-3 text-right">Active %</th>
                    <th className="py-2 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {lines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 min-w-[200px]">
                        <select
                          value={line.itemId}
                          onChange={(e) => handleIngredientChange(idx, 'itemId', e.target.value)}
                          className="w-full border border-slate-300 rounded p-1 bg-white font-medium text-slate-800"
                        >
                          {rawMaterials.map((rm) => (
                            <option key={rm.id} value={rm.id}>
                              {rm.code} — {rm.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right min-w-[110px]">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={line.referenceQuantity}
                          onChange={(e) =>
                            handleIngredientChange(idx, 'referenceQuantity', Number(e.target.value))
                          }
                          className="w-24 text-right border border-slate-300 rounded p-1 font-mono font-bold"
                          required
                        />
                      </td>
                      <td className="py-2 px-3 min-w-[180px]">
                        <input
                          type="text"
                          value={line.additionStage}
                          onChange={(e) => handleIngredientChange(idx, 'additionStage', e.target.value)}
                          placeholder="e.g. Stage 1 - Premix"
                          className="w-full border border-slate-300 rounded p-1"
                        />
                      </td>
                      <td className="py-2 px-3 text-right min-w-[80px]">
                        <input
                          type="number"
                          step="0.1"
                          value={line.permittedTolerancePercent}
                          onChange={(e) =>
                            handleIngredientChange(idx, 'permittedTolerancePercent', Number(e.target.value))
                          }
                          className="w-16 text-right border border-slate-300 rounded p-1 font-mono"
                        />
                      </td>
                      <td className="py-2 px-3 text-right min-w-[80px]">
                        <input
                          type="number"
                          step="1"
                          min="1"
                          max="100"
                          value={line.activeConcentrationRequired || ''}
                          onChange={(e) =>
                            handleIngredientChange(
                              idx,
                              'activeConcentrationRequired',
                              e.target.value ? Number(e.target.value) : ''
                            )
                          }
                          placeholder="—"
                          className="w-16 text-right border border-slate-300 rounded p-1 font-mono"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredient(idx)}
                          disabled={lines.length <= 1}
                          className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Packaging Materials */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                  <Package className="w-3.5 h-3.5 text-blue-600" />
                  3. Primary & Secondary Packaging Components
                </h3>
                <p className="text-[11px] text-slate-500">
                  Bottles, caps, cartons, and labels required to pack {referenceBatchSize} {batchUnit} of finished goods.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPackaging}
                className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded flex items-center gap-1 self-start sm:self-auto shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5 text-slate-500" />
                Add Packaging Component
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Packaging Component</th>
                    <th className="py-2 px-3 text-right">Quantity per Batch</th>
                    <th className="py-2 px-3">Notes / Placement</th>
                    <th className="py-2 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {packagingLines.map((pkg, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 min-w-[220px]">
                        <select
                          value={pkg.itemId}
                          onChange={(e) => handlePackagingChange(idx, 'itemId', e.target.value)}
                          className="w-full border border-slate-300 rounded p-1 bg-white font-medium text-slate-800"
                        >
                          {packagingMaterials.map((pm) => (
                            <option key={pm.id} value={pm.id}>
                              {pm.code} — {pm.name} ({pm.baseUnit})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right min-w-[110px]">
                        <input
                          type="number"
                          min="1"
                          value={pkg.quantityPerBatch}
                          onChange={(e) =>
                            handlePackagingChange(idx, 'quantityPerBatch', Number(e.target.value))
                          }
                          className="w-24 text-right border border-slate-300 rounded p-1 font-mono font-bold"
                          required
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={pkg.notes || ''}
                          onChange={(e) => handlePackagingChange(idx, 'notes', e.target.value)}
                          placeholder="e.g. Primary bottle / tamper-evident seal"
                          className="w-full border border-slate-300 rounded p-1"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemovePackaging(idx)}
                          className="text-slate-400 hover:text-rose-600 p-1"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Submission Banner */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
              <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                {status === 'approved'
                  ? 'This formula will be created as APPROVED and ready for immediate work order execution.'
                  : 'This formula will be created as DRAFT. You can test and approve it when validated.'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {status === 'approved' ? 'Save & Approve Master Formula' : 'Save Formula as Draft'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
