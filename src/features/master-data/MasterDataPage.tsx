import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Plus,
  Search,
  Filter,
  Download,
  Info,
  ChevronRight,
  ShieldAlert,
  X,
  Layers,
  Edit2,
  Check,
  Package,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ItemMaster, ItemType, ItemLifecycleStatus } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ExportModal } from '../../components/shared/ExportModal';

export const MasterDataPage: React.FC = () => {
  const { items, suppliers, warehouses, createItem, updateItem } = useErp();
  const [selectedType, setSelectedType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<ItemMaster | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemMaster | null>(null);

  // Form State for Create
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemType, setItemType] = useState<ItemType>('raw_material');
  const [category, setCategory] = useState('Industrial Surfactants');
  const [description, setDescription] = useState('');
  const [baseUnit, setBaseUnit] = useState('kg');
  const [standardCost, setStandardCost] = useState<number>(45.0);
  const [reorderPoint, setReorderPoint] = useState<number>(500);
  const [safetyStock, setSafetyStock] = useState<number>(200);
  const [minOrderQty, setMinOrderQty] = useState<number>(1000);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(7);
  const [shelfLifeDays, setShelfLifeDays] = useState<number>(365);
  const [activeConcentration, setActiveConcentration] = useState<number>(70);
  const [density, setDensity] = useState<number>(1.04);
  const [batchTracking, setBatchTracking] = useState<'mandatory' | 'optional' | 'none'>('mandatory');
  const [preferredSupplierId, setPreferredSupplierId] = useState(suppliers[0]?.id || '');
  const [storageWarehouseId, setStorageWarehouseId] = useState(warehouses[0]?.id || 'WH-RM-01');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedItem(null);
        setIsCreateModalOpen(false);
        setIsEditModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    createItem({
      code: itemCode.trim() || undefined,
      name: itemName,
      type: itemType,
      category,
      description,
      baseUnit,
      standardCost: Number(standardCost) || 0,
      reorderPoint: Number(reorderPoint) || 0,
      safetyStock: Number(safetyStock) || 0,
      minOrderQty: Number(minOrderQty) || 0,
      leadTimeDays: Number(leadTimeDays) || 7,
      shelfLifeDays: Number(shelfLifeDays) || undefined,
      activeConcentration: itemType === 'raw_material' ? Number(activeConcentration) : undefined,
      density: itemType === 'raw_material' ? Number(density) : undefined,
      batchTracking,
      preferredSupplierId,
      storageWarehouseId,
      lifecycleStatus: 'active',
      specVersion: 'v1.0',
    });

    setIsCreateModalOpen(false);
    setItemName('');
    setItemCode('');
    setDescription('');
  };

  const handleOpenEdit = (item: ItemMaster) => {
    setEditingItem({ ...item });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    updateItem(editingItem.id, editingItem);
    if (selectedItem?.id === editingItem.id) {
      setSelectedItem(editingItem);
    }
    setIsEditModalOpen(false);
    setEditingItem(null);
  };

  const filteredItems = items.filter((item) => {
    const matchesType = selectedType === 'all' || item.type === selectedType;
    const matchesSearch =
      item.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Soap Factory Inventory Item Master
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured records for chemical ingredients, packaging items, finished soap lines, consumables, UOM conversions, and reorder levels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setExportOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Catalog
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Master Item
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        {/* Type Selector (Segmented buttons) */}
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'raw_material', label: 'Raw Materials & Chemicals' },
            { id: 'packaging', label: 'Packaging Materials' },
            { id: 'finished_good', label: 'Finished Soap Products' },
            { id: 'spare_part', label: 'Consumables & Spares' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedType(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                selectedType === tab.id
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by code, chemical name, category..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500 bg-white"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Item Code</th>
                <th className="py-2.5 px-3">Name & Description</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Base Unit</th>
                <th className="py-2.5 px-3">Reorder / Safety</th>
                <th className="py-2.5 px-3">Lead Time</th>
                <th className="py-2.5 px-3">Batch Tracking</th>
                <th className="py-2.5 px-3 text-right">Std Cost (br)</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => setSelectedItem(item)}
                >
                  <td className="py-2.5 px-3 font-mono font-semibold text-blue-600">
                    {item.code}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{item.name}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-xs">
                      {item.description}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{item.category}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{item.baseUnit}</td>
                  <td className="py-2.5 px-3 font-mono">
                    <span className="text-slate-800">{item.reorderPoint}</span>
                    <span className="text-slate-400"> / {item.safetyStock}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{item.leadTimeDays} days</td>
                  <td className="py-2.5 px-3 capitalize">
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${
                        item.batchTracking === 'mandatory'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.batchTracking}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-900 font-semibold">
                    {item.standardCost.toFixed(2)} br
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={item.lifecycleStatus} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(item);
                        }}
                        className="text-slate-500 hover:text-slate-800 p-1"
                        title="Edit Item"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItem(item);
                        }}
                        className="text-blue-600 hover:text-blue-800 font-medium ml-1"
                      >
                        Specs &rarr;
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Detail Drawer / Slide-Over */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItem(null);
          }}
        >
          <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-150">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-blue-600 text-sm">{selectedItem.code}</span>
                  <StatusBadge status={selectedItem.lifecycleStatus} />
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedItem.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleOpenEdit(selectedItem)}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Core Parameters */}
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-500">Item Type:</span>
                  <div className="font-semibold text-slate-800 capitalize">
                    {selectedItem.type.replace(/_/g, ' ')}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Category:</span>
                  <div className="font-semibold text-slate-800">{selectedItem.category}</div>
                </div>
                <div>
                  <span className="text-slate-500">Base Unit of Measure:</span>
                  <div className="font-mono font-semibold text-slate-800">{selectedItem.baseUnit}</div>
                </div>
                <div>
                  <span className="text-slate-500">Standard Cost Basis:</span>
                  <div className="font-mono font-semibold text-slate-800">
                    {selectedItem.standardCost.toFixed(2)} br / {selectedItem.baseUnit}
                  </div>
                </div>
              </div>

              {/* Chemical & Physical Specifications */}
              <div className="border border-slate-200 rounded-lg p-3">
                <h4 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-600" /> Physical & Chemical Properties
                </h4>
                <div className="grid grid-cols-2 gap-3 text-slate-700">
                  {selectedItem.activeConcentration && (
                    <div>
                      <span className="text-slate-500">Active Concentration:</span>
                      <div className="font-mono font-bold text-blue-700">
                        {selectedItem.activeConcentration}% w/w active matter
                      </div>
                    </div>
                  )}
                  {selectedItem.density && (
                    <div>
                      <span className="text-slate-500">Relative Density:</span>
                      <div className="font-mono font-bold text-slate-800">
                        {selectedItem.density} kg/L @ 20°C
                      </div>
                    </div>
                  )}
                  {selectedItem.shelfLifeDays && (
                    <div>
                      <span className="text-slate-500">Shelf Life:</span>
                      <div className="font-semibold text-slate-800">
                        {selectedItem.shelfLifeDays} days (FEFO Enforced)
                      </div>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500">Governing Spec Version:</span>
                    <div className="font-mono font-semibold text-slate-800">
                      {selectedItem.specVersion}
                    </div>
                  </div>
                </div>
              </div>

              {/* Unit Conversion Rules (PRD MD-005) */}
              <div className="border border-slate-200 rounded-lg p-3">
                <h4 className="font-semibold text-slate-900 mb-2">
                  Unit Conversion Rules (Exact & Density)
                </h4>
                {selectedItem.conversions && selectedItem.conversions.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedItem.conversions.map((conv, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-50 p-2 rounded border border-slate-100 flex items-center justify-between font-mono"
                      >
                        <span>1 {conv.fromUnit}</span>
                        <span className="text-slate-400">=</span>
                        <span className="font-semibold text-blue-700">
                          {conv.factor} {conv.toUnit}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Standard 1:1 base unit calculation applies.</p>
                )}
              </div>

              {/* Supply & Reorder Policies */}
              <div className="border border-slate-200 rounded-lg p-3">
                <h4 className="font-semibold text-slate-900 mb-2">
                  Inventory Replenishment Policy
                </h4>
                <div className="grid grid-cols-3 gap-2 text-slate-700">
                  <div className="bg-slate-50 p-2 rounded">
                    <span className="text-slate-500">Reorder Point:</span>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedItem.reorderPoint} {selectedItem.baseUnit}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded">
                    <span className="text-slate-500">Safety Stock:</span>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedItem.safetyStock} {selectedItem.baseUnit}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded">
                    <span className="text-slate-500">Min Order Qty:</span>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedItem.minOrderQty} {selectedItem.baseUnit}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedItem(null)}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded text-xs font-medium hover:bg-slate-50"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Add New Master Item */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-xl p-5 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-blue-600" />
                  Create Item Master Record
                </h3>
                <p className="text-xs text-slate-500">Add chemical ingredient, packaging SKU, or finished product</p>
              </div>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Item Code / SKU</label>
                  <input
                    type="text"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder="e.g. RM-SODIUM-SULFATE"
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Item Type</label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="raw_material">Raw Material</option>
                    <option value="packaging">Packaging</option>
                    <option value="semi_finished">Semi-Finished</option>
                    <option value="finished_good">Finished Good</option>
                    <option value="spare_part">Spare Part</option>
                    <option value="consumable">Consumable</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Sodium Sulfate Anhydrous 99%"
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Builders & Neutralizers"
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Base Unit of Measure</label>
                  <select
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="kg">kg (Kilogram)</option>
                    <option value="L">L (Liter)</option>
                    <option value="pcs">pcs (Pieces)</option>
                    <option value="drum">drum (Drum)</option>
                    <option value="g">g (Gram)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Standard Cost (br)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={standardCost}
                    onChange={(e) => setStandardCost(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Point</label>
                  <input
                    type="number"
                    min="0"
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Safety Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={safetyStock}
                    onChange={(e) => setSafetyStock(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              {itemType === 'raw_material' && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Active Concentration (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="100"
                      value={activeConcentration}
                      onChange={(e) => setActiveConcentration(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Relative Density (kg/L)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.5"
                      max="2.5"
                      value={density}
                      onChange={(e) => setDensity(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Tracking</label>
                  <select
                    value={batchTracking}
                    onChange={(e) => setBatchTracking(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="mandatory">Mandatory (Lot Controlled)</option>
                    <option value="optional">Optional</option>
                    <option value="none">None</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Time (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Save Master Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Master Item */}
      {isEditModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Edit2 className="w-4 h-4 text-blue-600" />
                  Edit Item Specifications ({editingItem.code})
                </h3>
                <p className="text-xs text-slate-500">Update cost parameters, inventory policies, and status</p>
              </div>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Standard Cost (br)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingItem.standardCost}
                    onChange={(e) => setEditingItem({ ...editingItem, standardCost: Number(e.target.value) })}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lifecycle Status</label>
                  <select
                    value={editingItem.lifecycleStatus}
                    onChange={(e) => setEditingItem({ ...editingItem, lifecycleStatus: e.target.value as any })}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="blocked">Blocked</option>
                    <option value="obsolete">Obsolete</option>
                    <option value="discontinued">Discontinued</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Point</label>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.reorderPoint}
                    onChange={(e) => setEditingItem({ ...editingItem, reorderPoint: Number(e.target.value) })}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Safety Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.safetyStock}
                    onChange={(e) => setEditingItem({ ...editingItem, safetyStock: Number(e.target.value) })}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Time (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingItem.leadTimeDays}
                    onChange={(e) => setEditingItem({ ...editingItem, leadTimeDays: Number(e.target.value) })}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Product & Material Master Catalog"
        data={filteredItems}
        filename="master_catalog"
      />
    </div>
  );
};
