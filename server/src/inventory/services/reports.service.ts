import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryBalanceService } from './inventory-balance.service';
import { LotService } from './lot.service';

@Injectable()
export class InventoryReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balanceService: InventoryBalanceService,
    private readonly lotService: LotService,
  ) {}

  /**
   * Current stock balances report with filters.
   */
  async getStockBalanceReport(companyId: string, filters?: any) {
    const balances = await this.balanceService.getPivotedBalances(companyId, filters);
    let totalOnHand = 0;
    let totalUsable = 0;
    let totalReserved = 0;
    let totalAvailable = 0;
    let totalQuarantined = 0;
    let totalBlocked = 0;
    let totalDamaged = 0;
    let totalExpired = 0;
    let totalInTransit = 0;

    for (const b of balances) {
      totalOnHand += b.onHand;
      totalUsable += b.usable;
      totalReserved += b.reserved;
      totalAvailable += b.available;
      totalQuarantined += b.quarantined;
      totalBlocked += b.blocked;
      totalDamaged += b.damaged;
      totalExpired += b.expired;
      totalInTransit += b.inTransit;
    }

    return {
      asOf: new Date().toISOString(),
      summary: {
        itemCount: balances.length,
        totalOnHand,
        totalUsable,
        totalReserved,
        totalAvailable,
        totalQuarantined,
        totalBlocked,
        totalDamaged,
        totalExpired,
        totalInTransit,
      },
      items: balances,
    };
  }

  /**
   * Stock aggregated by warehouse.
   */
  async getStockByWarehouseReport(companyId: string) {
    const balances = await this.balanceService.getPivotedBalances(companyId);
    const whMap = new Map<string, any>();

    for (const b of balances) {
      if (!whMap.has(b.warehouseId)) {
        whMap.set(b.warehouseId, {
          warehouseId: b.warehouseId,
          warehouseCode: b.warehouseCode,
          warehouseName: b.warehouseName,
          itemCount: 0,
          totalOnHand: 0,
          totalUsable: 0,
          totalAvailable: 0,
          totalQuarantined: 0,
          totalReserved: 0,
          totalInTransit: 0,
          items: [],
        });
      }

      const wh = whMap.get(b.warehouseId);
      wh.itemCount++;
      wh.totalOnHand += b.onHand;
      wh.totalUsable += b.usable;
      wh.totalAvailable += b.available;
      wh.totalQuarantined += b.quarantined;
      wh.totalReserved += b.reserved;
      wh.totalInTransit += b.inTransit;
      wh.items.push(b);
    }

    return Array.from(whMap.values());
  }

  /**
   * Stock aggregated by location within warehouse.
   */
  async getStockByLocationReport(companyId: string, warehouseId?: string) {
    const balances = await this.balanceService.getPivotedBalances(companyId, { warehouseId });
    const locMap = new Map<string, any>();

    for (const b of balances) {
      if (!locMap.has(b.locationId)) {
        locMap.set(b.locationId, {
          warehouseId: b.warehouseId,
          warehouseCode: b.warehouseCode,
          locationId: b.locationId,
          locationCode: b.locationCode,
          zone: b.zone,
          rack: b.rack,
          shelf: b.shelf,
          bin: b.bin,
          itemCount: 0,
          totalOnHand: 0,
          totalUsable: 0,
          totalAvailable: 0,
          items: [],
        });
      }

      const loc = locMap.get(b.locationId);
      loc.itemCount++;
      loc.totalOnHand += b.onHand;
      loc.totalUsable += b.usable;
      loc.totalAvailable += b.available;
      loc.items.push(b);
    }

    return Array.from(locMap.values());
  }

  /**
   * Movements ledger report.
   */
  async getMovementsLedgerReport(
    companyId: string,
    filters?: {
      itemId?: string;
      warehouseId?: string;
      movementType?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: any = { companyid: companyId };
    if (filters?.itemId) where.itemid = filters.itemId;
    if (filters?.warehouseId) where.warehouseid = filters.warehouseId;
    if (filters?.movementType) where.movementtype = filters.movementType;
    if (filters?.startDate || filters?.endDate) {
      where.occurredat = {};
      if (filters?.startDate) where.occurredat.gte = new Date(filters.startDate);
      if (filters?.endDate) where.occurredat.lte = new Date(filters.endDate);
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    const [total, movements] = await Promise.all([
      this.prisma.stock_movements.count({ where }),
      this.prisma.stock_movements.findMany({
        where,
        include: {
          items: true,
          warehouses: true,
          locations: true,
          lots: true,
          unit_of_measures: true,
        },
        orderBy: { occurredat: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      total,
      page,
      limit,
      movements: movements.map((m) => ({
        id: m.id,
        movementNumber: m.movementnumber,
        movementType: m.movementtype,
        occurredAt: m.occurredat.toISOString(),
        actorName: m.actorname,
        itemCode: m.items.code,
        itemName: m.items.name,
        warehouseCode: m.warehouses.code,
        locationCode: m.locations.code,
        lotNumber: m.lots?.lotnumber || null,
        status: m.status,
        quantity: Number(m.quantity),
        unit: m.unit_of_measures.code,
        unitCost: m.unitcost ? Number(m.unitcost) : null,
        totalCost: m.totalcost ? Number(m.totalcost) : null,
        referenceDocType: m.referencedoctype,
        referenceDocNumber: m.referencedocnumber,
        reversalOfMovementId: m.reversalofmovementid,
        notes: m.notes,
      })),
    };
  }

  /**
   * Receiving register report.
   */
  async getReceivingRegisterReport(companyId: string, startDate?: string, endDate?: string) {
    const where: any = { companyid: companyId };
    if (startDate || endDate) {
      where.receiveddate = {};
      if (startDate) where.receiveddate.gte = new Date(startDate);
      if (endDate) where.receiveddate.lte = new Date(endDate);
    }

    const grns = await this.prisma.goods_receipt_notes.findMany({
      where,
      include: {
        suppliers: true,
        warehouses: true,
        purchase_orders: true,
        goods_receipt_lines: {
          include: {
            items: true,
            locations: true,
            lots: true,
            unit_of_measures: true,
          },
        },
      },
      orderBy: { receiveddate: 'desc' },
    });

    return grns;
  }

  /**
   * Issues & returns register report.
   */
  async getIssuesAndReturnsReport(companyId: string, startDate?: string, endDate?: string) {
    const issueWhere: any = { companyid: companyId };
    const returnWhere: any = { companyid: companyId };

    if (startDate || endDate) {
      issueWhere.issuedat = {};
      returnWhere.returnedat = {};
      if (startDate) {
        issueWhere.issuedat.gte = new Date(startDate);
        returnWhere.returnedat.gte = new Date(startDate);
      }
      if (endDate) {
        issueWhere.issuedat.lte = new Date(endDate);
        returnWhere.returnedat.lte = new Date(endDate);
      }
    }

    const [issues, returns] = await Promise.all([
      this.prisma.material_issues.findMany({
        where: issueWhere,
        include: {
          warehouses: true,
          material_issue_lines: {
            include: {
              items: true,
              locations: true,
              lots: true,
              unit_of_measures: true,
            },
          },
        },
        orderBy: { issuedat: 'desc' },
      }),
      this.prisma.material_returns.findMany({
        where: returnWhere,
        include: {
          warehouses: true,
          material_return_lines: {
            include: {
              items: true,
              locations: true,
              lots: true,
              unit_of_measures: true,
            },
          },
        },
        orderBy: { returnedat: 'desc' },
      }),
    ]);

    return { issues, returns };
  }

  /**
   * Transfer register report.
   */
  async getTransferRegisterReport(companyId: string) {
    return this.prisma.stock_transfers.findMany({
      where: { companyid: companyId },
      include: {
        from_warehouse: true,
        to_warehouse: true,
        stock_transfer_lines: {
          include: {
            items: true,
            from_location: true,
            to_location: true,
            lots: true,
            unit_of_measures: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * Adjustment register report.
   */
  async getAdjustmentRegisterReport(companyId: string) {
    return this.prisma.stock_adjustments.findMany({
      where: { companyid: companyId },
      include: {
        warehouses: true,
        stock_adjustment_lines: {
          include: {
            items: true,
            locations: true,
            lots: true,
            unit_of_measures: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * Expiry & FEFO report.
   */
  async getExpiryReport(companyId: string, days = 60) {
    return this.lotService.getLots(companyId, { expiringWithinDays: days });
  }
}
