import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class InventoryBalanceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves pivoted inventory balances adhering to frontend types/erp.ts (Model B adaptation).
   * Aggregates status-scoped rows into the canonical 7-status view + available stock.
   */
  async getPivotedBalances(
    companyId: string,
    filters?: {
      itemId?: string;
      warehouseId?: string;
      locationId?: string;
      lotId?: string;
      search?: string;
    },
  ) {
    const where: any = { companyId };
    if (filters?.itemId) where.itemId = filters.itemId;
    if (filters?.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters?.locationId) where.locationId = filters.locationId;
    if (filters?.lotId) where.lotId = filters.lotId;

    const balanceRows = await this.prisma.inventoryBalance.findMany({
      where,
      include: {
        item: {
          include: {
            baseUom: true,
          },
        },
        warehouse: true,
        location: true,
        lot: true,
        unit: true,
      },
      orderBy: [{ itemId: 'asc' }, { warehouseId: 'asc' }],
    });

    // Also fetch active reservations for these dimensions
    const activeReservations = await this.prisma.reservation.findMany({
      where: {
        companyId,
        status: 'ACTIVE',
      },
    });

    // Group balance rows by dimension: itemId:warehouseId:locationId:lotId
    const dimensionMap = new Map<string, any>();

    for (const row of balanceRows) {
      const dimKey = `${row.itemId}_${row.warehouseId}_${row.locationId}_${row.lotId || 'NONE'}`;

      if (!dimensionMap.has(dimKey)) {
        dimensionMap.set(dimKey, {
          id: row.id,
          itemId: row.itemId,
          itemCode: row.item.code,
          itemName: row.item.name,
          itemType: row.item.type,
          warehouseId: row.warehouseId,
          warehouseCode: row.warehouse.code,
          warehouseName: row.warehouse.name,
          locationId: row.locationId,
          locationCode: row.location.code,
          zone: row.location.zone || undefined,
          rack: row.location.rack || undefined,
          shelf: row.location.shelf || undefined,
          bin: row.location.bin || undefined,
          lotId: row.lotId || undefined,
          lotNumber: row.lot?.lotNumber || undefined,
          expiryDate: row.lot?.expiryDate ? row.lot.expiryDate.toISOString() : undefined,
          manufacturingDate: row.lot?.manufacturingDate ? row.lot.manufacturingDate.toISOString() : undefined,
          unit: row.unit.code,
          unitId: row.unitId,
          onHand: 0,
          usable: 0,
          quarantined: 0,
          blocked: 0,
          damaged: 0,
          expired: 0,
          inTransit: 0,
          rejected: 0,
          reserved: 0,
          available: 0,
          status: 'usable',
          updatedAt: row.updatedAt.toISOString(),
        });
      }

      const entry = dimensionMap.get(dimKey);
      const qty = Number(row.quantity);
      entry.onHand += qty;

      const normStatus = (row.status || 'usable').toLowerCase();
      if (normStatus === 'usable') entry.usable += qty;
      else if (normStatus === 'quarantined') entry.quarantined += qty;
      else if (normStatus === 'blocked') entry.blocked += qty;
      else if (normStatus === 'damaged') entry.damaged += qty;
      else if (normStatus === 'expired') entry.expired += qty;
      else if (normStatus === 'in_transit') entry.inTransit += qty;
      else if (normStatus === 'rejected') entry.rejected += qty;

      // Check dynamic expiry from lot date
      if (row.lot?.expiryDate && new Date(row.lot.expiryDate) <= new Date() && normStatus === 'usable') {
        // Dynamically mark as expired stock
        entry.usable -= qty;
        entry.expired += qty;
      }
    }

    // Attach active reservation quantities to dimensions
    for (const res of activeReservations) {
      const resRemaining = Number(res.quantity) - Number(res.consumedQuantity);
      if (resRemaining <= 0) continue;

      // Match dimension
      for (const [key, entry] of dimensionMap.entries()) {
        const itemMatches = entry.itemId === res.itemId;
        const whMatches = entry.warehouseId === res.warehouseId;
        const locMatches = !res.locationId || entry.locationId === res.locationId;
        const lotMatches = !res.lotId || entry.lotId === res.lotId;

        if (itemMatches && whMatches && locMatches && lotMatches) {
          entry.reserved += resRemaining;
        }
      }
    }

    // Compute canonical available stock = max(0, usable - reserved) and determine dominant status
    const result = Array.from(dimensionMap.values()).map((e) => {
      e.available = Math.max(0, e.usable - e.reserved);

      if (e.usable > 0) e.status = 'usable';
      else if (e.quarantined > 0) e.status = 'quarantined';
      else if (e.blocked > 0) e.status = 'blocked';
      else if (e.damaged > 0) e.status = 'damaged';
      else if (e.expired > 0) e.status = 'expired';
      else if (e.inTransit > 0) e.status = 'in_transit';
      else e.status = 'usable';

      return e;
    });

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      return result.filter(
        (r) =>
          r.itemCode.toLowerCase().includes(q) ||
          r.itemName.toLowerCase().includes(q) ||
          r.warehouseCode.toLowerCase().includes(q) ||
          (r.lotNumber && r.lotNumber.toLowerCase().includes(q)),
      );
    }

    return result;
  }

  /**
   * Computes available stock for an item/warehouse/location/lot dimension.
   */
  async getAvailability(
    companyId: string,
    itemId: string,
    warehouseId: string,
    locationId?: string,
    lotId?: string,
  ): Promise<{
    onHand: number;
    usable: number;
    reserved: number;
    available: number;
    quarantined: number;
    blocked: number;
    damaged: number;
    expired: number;
    inTransit: number;
  }> {
    const balances = await this.getPivotedBalances(companyId, {
      itemId,
      warehouseId,
      locationId,
      lotId,
    });

    const summary = {
      onHand: 0,
      usable: 0,
      reserved: 0,
      available: 0,
      quarantined: 0,
      blocked: 0,
      damaged: 0,
      expired: 0,
      inTransit: 0,
    };

    for (const b of balances) {
      summary.onHand += b.onHand;
      summary.usable += b.usable;
      summary.reserved += b.reserved;
      summary.quarantined += b.quarantined;
      summary.blocked += b.blocked;
      summary.damaged += b.damaged;
      summary.expired += b.expired;
      summary.inTransit += b.inTransit;
    }

    summary.available = Math.max(0, summary.usable - summary.reserved);
    return summary;
  }

  /**
   * Generates authoritative Stock Card with opening balance, movements, and closing balance.
   */
  async getStockCard(
    companyId: string,
    itemId: string,
    warehouseId?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const item = await this.prisma.item.findUnique({
      where: { id: itemId },
      include: { baseUom: true },
    });
    if (!item) throw new NotFoundException(`Item with ID ${itemId} not found`);

    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();

    // 1. Calculate opening balance: sum of movements before startDate
    const openingWhere: any = {
      companyId,
      itemId,
      occurredAt: { lt: start },
    };
    if (warehouseId) openingWhere.warehouseId = warehouseId;

    const openingAgg = await this.prisma.stockMovement.aggregate({
      where: openingWhere,
      _sum: { quantity: true },
    });
    const openingBalance = Number(openingAgg._sum.quantity || 0);

    // 2. Query movements during period
    const periodWhere: any = {
      companyId,
      itemId,
      occurredAt: { gte: start, lte: end },
    };
    if (warehouseId) periodWhere.warehouseId = warehouseId;

    const movements = await this.prisma.stockMovement.findMany({
      where: periodWhere,
      include: {
        warehouse: true,
        location: true,
        lot: true,
        unit: true,
      },
      orderBy: { occurredAt: 'asc' },
    });

    let runningBalance = openingBalance;
    const lines = movements.map((m) => {
      const qty = Number(m.quantity);
      runningBalance += qty;
      return {
        id: m.id,
        movementNumber: m.movementNumber,
        movementType: m.movementType,
        occurredAt: m.occurredAt.toISOString(),
        actorName: m.actorName,
        warehouseCode: m.warehouse.code,
        locationCode: m.location.code,
        lotNumber: m.lot?.lotNumber || null,
        status: m.status,
        quantity: qty,
        unit: m.unit.code,
        runningBalance,
        referenceDocType: m.referenceDocType,
        referenceDocNumber: m.referenceDocNumber,
        reversalOfMovementId: m.reversalOfMovementId,
      };
    });

    return {
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      unit: item.baseUom.code,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      openingBalance,
      closingBalance: runningBalance,
      movementCount: lines.length,
      lines,
    };
  }

  /**
   * Reconciles inventory balances with the movement ledger (Invariant I-1).
   */
  async reconcileLedger(companyId: string, itemId?: string, warehouseId?: string) {
    const balanceWhere: any = { companyId };
    if (itemId) balanceWhere.itemId = itemId;
    if (warehouseId) balanceWhere.warehouseId = warehouseId;

    const balances = await this.prisma.inventoryBalance.findMany({
      where: balanceWhere,
    });

    const mismatches: any[] = [];

    for (const b of balances) {
      const movementWhere: any = {
        companyId,
        itemId: b.itemId,
        warehouseId: b.warehouseId,
        locationId: b.locationId,
        status: b.status,
      };
      if (b.lotId) movementWhere.lotId = b.lotId;
      else movementWhere.lotId = null;

      const agg = await this.prisma.stockMovement.aggregate({
        where: movementWhere,
        _sum: { quantity: true },
      });

      const ledgerSum = Number(agg._sum.quantity || 0);
      const balanceQty = Number(b.quantity);

      if (Math.abs(ledgerSum - balanceQty) > 0.0001) {
        mismatches.push({
          balanceId: b.id,
          itemId: b.itemId,
          warehouseId: b.warehouseId,
          locationId: b.locationId,
          lotId: b.lotId,
          status: b.status,
          balanceQuantity: balanceQty,
          ledgerSum,
          difference: balanceQty - ledgerSum,
        });
      }
    }

    return {
      reconciled: mismatches.length === 0,
      totalBalancesChecked: balances.length,
      mismatchCount: mismatches.length,
      mismatches,
    };
  }
}
