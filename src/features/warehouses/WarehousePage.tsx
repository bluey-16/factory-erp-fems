import React, { useState } from 'react';
import {
  Warehouse as WarehouseIcon,
  MapPin,
  QrCode,
  Printer,
  Boxes,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  ListOrdered,
  Plus,
  Search,
  X,
  Layers,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { Warehouse, WarehouseLocation } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';

export const WarehousePage: React.FC = () => {
  const {
    warehouses,
    locations,
    inventoryBalances,
    itemsMap,
    createWarehouse,
    createLocation,
  } = useErp();

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>(warehouses[0]?.id || '');
  const [activeTab, setActiveTab] = useState<'hierarchy' | 'picking' | 'labels'>('hierarchy');
  const [searchTerm, setSearchTerm] = useState('');
  const [labelEntity, setLabelEntity] = useState({ code: 'LOT-SLES-2026-081', type: 'Batch Lot', desc: 'SLES 70% Paste' });

  // Modals
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // New Warehouse Form State
  const [whCode, setWhCode] = useState('');
  const [whName, setWhName] = useState('');
  const [whType, setWhType] = useState<Warehouse['type']>('raw_materials');
  const [whCapacity, setWhCapacity] = useState<number>(3000);
  const [whManager, setWhManager] = useState('Marcus Vance');

  // New Location Form State
  const [locCode, setLocCode] = useState('');
  const [locZone, setLocZone] = useState('Zone A - Tank Silos');
  const [locAisle, setLocAisle] = useState('A01');
  const [locRack, setLocRack] = useState('R01');
  const [locShelf, setLocShelf] = useState('S01');
  const [locBin, setLocBin] = useState('B01');
  const [locMaxWeight, setLocMaxWeight] = useState<number>(2500);
  const [locIsQuarantine, setLocIsQuarantine] = useState(false);

  const currentWh = warehouses.find((w) => w.id === selectedWarehouseId) || warehouses[0];
  const whLocations = locations.filter((l) => l.warehouseId === currentWh?.id);

  const filteredLocations = whLocations.filter((l) => {
    return (
      l.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.zone.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.aisle.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleCreateWarehouseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim()) return;

    const newWh = createWarehouse({
      code: whCode.trim() || undefined,
      name: whName,
      type: whType,
      totalCapacityM2: Number(whCapacity) || 1000,
      manager: whManager,
    });

    setIsWarehouseModalOpen(false);
    setSelectedWarehouseId(newWh.id);
    setWhCode('');
    setWhName('');
  };

  const handleCreateLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetWhId = currentWh?.id || 'WH-RM-01';

    createLocation({
      warehouseId: targetWhId,
      code: locCode.trim() || undefined,
      zone: locZone,
      aisle: locAisle,
      rack: locRack,
      shelf: locShelf,
      bin: locBin,
      maxWeightKg: Number(locMaxWeight) || 2000,
      isQuarantineArea: locIsQuarantine,
    });

    setIsLocationModalOpen(false);
    setLocCode('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Soap Factory Warehouses &amp; Storage-Location Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organize bulk liquid chemical tanks, dry powder racks, packaging bays, locked quarantine hold areas, and finished soap distribution zones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsLocationModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" /> Add Location Bin
          </button>
          <button
            onClick={() => setIsWarehouseModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs"
          >
            <WarehouseIcon className="w-3.5 h-3.5" /> Add Warehouse
          </button>
        </div>
      </div>

      {/* Warehouse Selector Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {warehouses.map((wh) => {
          const isSelected = wh.id === currentWh?.id;
          const whBalancesCount = inventoryBalances.filter((b) => b.warehouseId === wh.id).length;

          return (
            <div
              key={wh.id}
              onClick={() => setSelectedWarehouseId(wh.id)}
              className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/50 shadow-xs ring-1 ring-blue-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between font-mono font-bold text-blue-700 mb-1">
                <span>{wh.code}</span>
                {wh.type === 'quarantine' && (
                  <span className="text-[10px] px-1 py-0.2 bg-amber-100 text-amber-800 rounded font-semibold">HOLD</span>
                )}
              </div>
              <div className="font-semibold text-slate-900 truncate">{wh.name}</div>
              <div className="mt-2 text-slate-500 text-[11px] flex justify-between">
                <span>{wh.locationsCount} bins</span>
                <span className="font-mono text-slate-700 font-semibold">{whBalancesCount} lots</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('hierarchy')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'hierarchy'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          Aisles, Racks & Bins Hierarchy ({whLocations.length})
        </button>
        <button
          onClick={() => setActiveTab('picking')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'picking'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" />
          Warehouse Picking & Dispatch Lists
        </button>
        <button
          onClick={() => setActiveTab('labels')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'labels'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          Barcode & Bin Label Generator
        </button>
      </div>

      {/* TAB 1: Locations Hierarchy */}
      {activeTab === 'hierarchy' && currentWh && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-center text-xs">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search bins, zones, aisles..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-600 bg-white"
              />
            </div>
            <div className="text-slate-500 text-xs">
              Facility: <strong>{currentWh.name}</strong> ({currentWh.totalCapacityM2} m² · Manager: {currentWh.manager})
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Location Code</th>
                    <th className="py-2.5 px-3">Storage Zone</th>
                    <th className="py-2.5 px-3">Aisle</th>
                    <th className="py-2.5 px-3">Rack - Shelf - Bin</th>
                    <th className="py-2.5 px-3 text-right">Max Weight</th>
                    <th className="py-2.5 px-3">Stored Lots / Balances</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLocations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        No storage bins configured in this warehouse yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLocations.map((loc) => {
                      const storedBalances = inventoryBalances.filter(
                        (b) => b.warehouseId === currentWh.id && b.locationId === loc.id
                      );

                      return (
                        <tr key={loc.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                            {loc.code}
                            {loc.isQuarantineArea && (
                              <span className="ml-2 text-[10px] px-1 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">
                                QUARANTINE
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-medium">{loc.zone}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{loc.aisle}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            R{loc.rack} · S{loc.shelf} · B{loc.bin}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                            {loc.maxWeightKg.toLocaleString()} kg
                          </td>
                          <td className="py-2.5 px-3">
                            {storedBalances.length === 0 ? (
                              <span className="text-slate-400">Empty Location</span>
                            ) : (
                              storedBalances.map((b) => {
                                const item = itemsMap.get(b.itemId);
                                return (
                                  <div key={b.id} className="font-mono text-[11px] text-slate-700">
                                    <strong>{b.lotNumber}</strong>: {b.onHand} {b.unit} ({item?.name})
                                  </div>
                                );
                              })
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => {
                                setLabelEntity({ code: loc.code, type: 'Bin Location', desc: loc.zone });
                                setActiveTab('labels');
                              }}
                              className="text-blue-600 hover:underline font-medium"
                            >
                              Print Label
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Picking Lists */}
      {activeTab === 'picking' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">Active Directed Picking Runs</h3>
            <p className="text-slate-500">FEFO/FIFO sequenced picking lines for production staging and sales dispatches</p>
          </div>

          <div className="space-y-3">
            {[
              { order: 'WO-2026-0092', target: 'Vessel R-101 Staging', items: '2,400 kg SLES 70% (Tank 01), 600 kg LABSA (Aisle A-02)', status: 'ready', picker: 'Marcus Vance' },
              { order: 'SO-2026-0105', target: 'Loading Bay 3 - Tesco Hub', items: '2,400 pcs Dishwash Liquid 1L (Rack FG-01)', status: 'in_progress', picker: 'Sophie Taylor' },
            ].map((p, idx) => (
              <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-blue-600">{p.order}</span>
                    <span className="font-semibold text-slate-900">&rarr; {p.target}</span>
                  </div>
                  <div className="text-slate-600 mt-1">{p.items}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Assigned Picker: {p.picker}</div>
                </div>
                <div>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${p.status === 'ready' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                    {p.status === 'ready' ? 'Ready to Pick' : 'In Progress'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Barcode Label Generator */}
      {activeTab === 'labels' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">GS1-128 & 2D Barcode Label Preview</h3>
            <p className="text-slate-500">Compliant industrial barcode format for physical bin racks and chemical drums</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 border-2 border-dashed border-slate-300 rounded-lg bg-slate-50 space-y-3 font-mono">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-900">ASTER MANUFACTURING</span>
                <span className="text-[11px] text-slate-500">{labelEntity.type}</span>
              </div>
              <div>
                <div className="text-xl font-bold text-blue-900">{labelEntity.code}</div>
                <div className="text-xs text-slate-600">{labelEntity.desc}</div>
              </div>

              {/* Barcode representation */}
              <div className="bg-white p-3 rounded border border-slate-200 flex flex-col items-center justify-center space-y-1">
                <div className="flex items-center gap-0.5 h-12 w-full justify-center">
                  {[4,2,6,1,3,5,2,4,1,6,3,2,5,1,4,3,6,2,1,5,3,2,4,6,1,2,5].map((w, idx) => (
                    <div key={idx} className="bg-slate-900 h-full" style={{ width: `${w * 2}px` }} />
                  ))}
                </div>
                <span className="text-[10px] text-slate-500 tracking-widest">(01)95012345678903(10){labelEntity.code}</span>
              </div>

              <div className="text-[10px] text-slate-500 flex justify-between">
                <span>Print: Zebra ZT411 (Thermal)</span>
                <span>Dim: 4" × 6" (102×152mm)</span>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block font-semibold text-slate-700">Label Identifier Data</label>
              <input
                type="text"
                value={labelEntity.code}
                onChange={(e) => setLabelEntity({ ...labelEntity, code: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 font-mono text-xs"
              />
              <button
                onClick={() => {
                  window.print();
                }}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold flex items-center justify-center gap-2 shadow-2xs"
              >
                <Printer className="w-4 h-4" /> Send to Industrial Label Printer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Create Warehouse */}
      {isWarehouseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <WarehouseIcon className="w-4 h-4 text-blue-600" />
                  Add Storage Warehouse Facility
                </h3>
                <p className="text-xs text-slate-500">Configure new tank yard, silo facility, or staging area</p>
              </div>
              <button onClick={() => setIsWarehouseModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWarehouseSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Facility Code</label>
                  <input
                    type="text"
                    value={whCode}
                    onChange={(e) => setWhCode(e.target.value)}
                    placeholder="e.g. WH-COLD-01"
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warehouse Type</label>
                  <select
                    value={whType}
                    onChange={(e) => setWhType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="raw_materials">Raw Materials</option>
                    <option value="packaging">Packaging</option>
                    <option value="finished_goods">Finished Goods</option>
                    <option value="quarantine">Quarantine / QC Hold</option>
                    <option value="general">General Storage</option>
                    <option value="spares">Spare Parts</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Warehouse Facility Name</label>
                <input
                  type="text"
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="e.g. Cold Storage Tank Farm 02"
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Capacity (m²)</label>
                  <input
                    type="number"
                    min="100"
                    value={whCapacity}
                    onChange={(e) => setWhCapacity(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warehouse Manager</label>
                  <input
                    type="text"
                    value={whManager}
                    onChange={(e) => setWhManager(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsWarehouseModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Register Warehouse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Create Storage Location Bin */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-600" />
                  Configure Storage Location Bin
                </h3>
                <p className="text-xs text-slate-500">Assign aisle, rack, shelf and bin position in {currentWh?.name}</p>
              </div>
              <button onClick={() => setIsLocationModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLocationSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Location Code</label>
                  <input
                    type="text"
                    value={locCode}
                    onChange={(e) => setLocCode(e.target.value)}
                    placeholder="e.g. LOC-RM-05"
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Storage Zone</label>
                  <input
                    type="text"
                    value={locZone}
                    onChange={(e) => setLocZone(e.target.value)}
                    placeholder="e.g. Tank Silo Pad A"
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Aisle</label>
                  <input
                    type="text"
                    value={locAisle}
                    onChange={(e) => setLocAisle(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Rack</label>
                  <input
                    type="text"
                    value={locRack}
                    onChange={(e) => setLocRack(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Shelf</label>
                  <input
                    type="text"
                    value={locShelf}
                    onChange={(e) => setLocShelf(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bin</label>
                  <input
                    type="text"
                    value={locBin}
                    onChange={(e) => setLocBin(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Weight Capacity (kg)</label>
                  <input
                    type="number"
                    min="100"
                    value={locMaxWeight}
                    onChange={(e) => setLocMaxWeight(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={locIsQuarantine}
                      onChange={(e) => setLocIsQuarantine(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    Quarantine Hold Area
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Save Storage Bin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
