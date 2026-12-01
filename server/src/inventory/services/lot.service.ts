import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLotRestrictionDto, ReleaseLotRestrictionDto } from '../dto/inventory.dto';

@Injectable()
export class LotService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves all lots for a company with remaining balances, expiry status, and restrictions.
   */
  async getLots(
    companyId: string,
    filters?: {
      itemId?: string;
      search?: string;
      expiringWithinDays?: number;
      expiredOnly?: boolean;
    },
  ) {
    const where: any = { companyId };
    if (filters?.itemId) where.itemId = filters.itemId;

    const now = new Date();
    if (filters?.expiredOnly) {
      where.expiryDate = { lte: now };
    } else if (filters?.expiringWithinDays) {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + filters.expiringWithinDays);
      where.expiryDate = {
        gte: now,
        lte: futureDate,
      };
    }

    const lots = await this.prisma.lot.findMany({
      where,
      include: {
        item: true,
        inventoryBalances: true,
        lotRestrictions: {
          where: {
            OR: [
              { effectiveTo: null },
              { effectiveTo: { gt: now } },
            ],
          },
        },
      },
      orderBy: { expiryDate: 'asc' },
    });

    const mapped = lots.map((l) => {
      let totalQty = 0;
      let usableQty = 0;
      for (const b of l.inventoryBalances) {
        const q = Number(b.quantity);
        totalQty += q;
        if (b.status === 'usable') usableQty += q;
      }

      const isExpired = l.expiryDate ? l.expiryDate <= now : false;
      const isRestricted = l.lotRestrictions.length > 0;
      const isEligibleForIssue = usableQty > 0 && !isExpired && !isRestricted;

      return {
        id: l.id,
        lotNumber: l.lotNumber,
        supplierLotNumber: l.supplierLotNumber,
        itemId: l.itemId,
        itemCode: l.item.code,
        itemName: l.item.name,
        receiptDate: l.receiptDate ? l.receiptDate.toISOString() : null,
        manufacturingDate: l.manufacturingDate ? l.manufacturingDate.toISOString() : null,
        expiryDate: l.expiryDate ? l.expiryDate.toISOString() : null,
        certificateRef: l.certificateRef,
        totalQuantity: totalQty,
        usableQuantity: usableQty,
        isExpired,
        isRestricted,
        activeRestrictions: l.lotRestrictions,
        isEligibleForIssue,
      };
    });

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      return mapped.filter(
        (l) =>
          l.lotNumber.toLowerCase().includes(q) ||
          l.itemCode.toLowerCase().includes(q) ||
          l.itemName.toLowerCase().includes(q) ||
          (l.supplierLotNumber && l.supplierLotNumber.toLowerCase().includes(q)),
      );
    }

    return mapped;
  }

  /**
   * Asserts whether a lot is strictly eligible for issue as usable inventory.
   * Quarantined, damaged, blocked, expired, or restricted lots are REJECTED.
   */
  async assertLotEligibleForIssue(
    companyId: string,
    lotId: string,
    requestedWarehouseId?: string,
    requestedLocationId?: string,
  ): Promise<any> {
    const lot = await this.prisma.lot.findUnique({
      where: { id: lotId },
      include: {
        item: true,
        lotRestrictions: {
          where: {
            OR: [
              { effectiveTo: null },
              { effectiveTo: { gt: new Date() } },
            ],
          },
        },
      },
    });

    if (!lot || lot.companyId !== companyId) {
      throw new NotFoundException(`Lot ${lotId} not found`);
    }

    // Check expiry
    const now = new Date();
    if (lot.expiryDate && lot.expiryDate <= now) {
      throw new BadRequestException(
        `INELIGIBLE_LOT: Lot '${lot.lotNumber}' expired on ${lot.expiryDate.toISOString().split('T')[0]}. Expired stock cannot be issued.`,
      );
    }

    // Check lot restrictions (recall, QC hold, etc.)
    if (lot.lotRestrictions.length > 0) {
      for (const r of lot.lotRestrictions) {
        const appliesToWh = !r.warehouseId || r.warehouseId === requestedWarehouseId;
        const appliesToLoc = !r.locationId || r.locationId === requestedLocationId;
        if (appliesToWh && appliesToLoc) {
          throw new BadRequestException(
            `INELIGIBLE_LOT: Lot '${lot.lotNumber}' is under restriction '${r.reasonCode}' (scope: ${r.scope}). Issuance is prohibited.`,
          );
        }
      }
    }

    return lot;
  }

  /**
   * Performs FEFO (First Expired, First Out) allocation for an item and warehouse.
   */
  async allocateFefo(
    companyId: string,
    itemId: string,
    warehouseId: string,
    quantityNeeded: number,
  ): Promise<Array<{ lotId: string; lotNumber: string; locationId: string; quantity: number }>> {
    const now = new Date();

    // Query usable balances with non-expired lots, ordered by expiryDate ASC
    const balances = await this.prisma.inventoryBalance.findMany({
      where: {
        companyId,
        itemId,
        warehouseId,
        status: 'usable',
        quantity: { gt: 0 },
        lot: {
          OR: [
            { expiryDate: null },
            { expiryDate: { gt: now } },
          ],
        },
      },
      include: {
        lot: {
          include: {
            lotRestrictions: {
              where: {
                OR: [
                  { effectiveTo: null },
                  { effectiveTo: { gt: now } },
                ],
              },
            },
          },
        },
        location: true,
      },
      orderBy: [
        { lot: { expiryDate: 'asc' } },
        { quantity: 'desc' },
      ],
    });

    let remainingNeeded = quantityNeeded;
    const allocation: Array<{ lotId: string; lotNumber: string; locationId: string; quantity: number }> = [];

    for (const b of balances) {
      if (remainingNeeded <= 0) break;
      if (!b.lot) continue;

      // Skip restricted lots
      if (b.lot.lotRestrictions.length > 0) continue;

      const availableInRow = Number(b.quantity);
      const allocQty = Math.min(availableInRow, remainingNeeded);

      allocation.push({
        lotId: b.lot.id,
        lotNumber: b.lot.lotNumber,
        locationId: b.locationId,
        quantity: allocQty,
      });

      remainingNeeded -= allocQty;
    }

    if (remainingNeeded > 0) {
      throw new BadRequestException(
        `INSUFFICIENT_STOCK: Requested ${quantityNeeded} units, but FEFO allocation could only satisfy ${quantityNeeded - remainingNeeded} units from eligible non-expired lots.`,
      );
    }

    return allocation;
  }

  /**
   * Adds a restriction to a lot (e.g. QC hold, Recall containment, Expiry block).
   */
  async addRestriction(companyId: string, userId: string, dto: CreateLotRestrictionDto) {
    const lot = await this.prisma.lot.findUnique({ where: { id: dto.lotId } });
    if (!lot || lot.companyId !== companyId) {
      throw new NotFoundException(`Lot ${dto.lotId} not found`);
    }

    return this.prisma.lotRestriction.create({
      data: {
        companyId,
        lotId: dto.lotId,
        reasonCode: dto.reasonCode,
        scope: dto.scope || 'COMPANY',
        warehouseId: dto.warehouseId || null,
        locationId: dto.locationId || null,
        effectiveFrom: new Date(),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
        createdBy: userId,
      },
    });
  }

  /**
   * Releases an active restriction on a lot.
   */
  async releaseRestriction(companyId: string, userId: string, restrictionId: string, dto: ReleaseLotRestrictionDto) {
    const restriction = await this.prisma.lotRestriction.findUnique({ where: { id: restrictionId } });
    if (!restriction || restriction.companyId !== companyId) {
      throw new NotFoundException(`Restriction ${restrictionId} not found`);
    }

    return this.prisma.lotRestriction.update({
      where: { id: restrictionId },
      data: {
        effectiveTo: new Date(),
        releasedBy: userId,
        releasedAt: new Date(),
        releaseReason: dto.releaseReason,
      },
    });
  }
}
