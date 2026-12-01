import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateStockCountDto, RecordStockCountLinesDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class CountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listCounts(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.stockCount.count({ where: { companyId } }),
      this.prisma.stockCount.findMany({
        where: { companyId },
        include: {
          warehouse: true,
          stockCountLines: {
            include: {
              item: true,
              location: true,
              lot: true,
              unit: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);
    return { total, page, limit, items };
  }

  async findCountById(companyId: string, id: string) {
    const count = await this.prisma.stockCount.findUnique({
      where: { id },
      include: {
        warehouse: true,
        stockCountLines: {
          include: {
            item: true,
            location: true,
            lot: true,
            unit: true,
          },
        },
      },
    });
    if (!count || count.companyId !== companyId) {
      throw new NotFoundException(`Stock count session ${id} not found`);
    }
    return count;
  }

  /**
   * Initializes a physical stock count session and freezes a snapshot of current system stock.
   */
  async createCount(
    companyId: string,
    userId: string,
    dto: CreateStockCountDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findUnique({ where: { id: dto.warehouseId } });
      if (!warehouse || warehouse.companyId !== companyId) {
        throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);
      }

      const countNumber = await this.sequenceService.getNextNumber(companyId, 'CC', undefined, tx);

      // Fetch snapshot of current balances for this warehouse
      const balanceWhere: any = {
        companyId,
        warehouseId: dto.warehouseId,
        status: 'usable',
      };
      if (dto.itemIds && dto.itemIds.length > 0) {
        balanceWhere.itemId = { in: dto.itemIds };
      }

      const currentBalances = await tx.inventoryBalance.findMany({
        where: balanceWhere,
      });

      const count = await tx.stockCount.create({
        data: {
          companyId,
          countNumber,
          warehouseId: dto.warehouseId,
          status: 'COUNTING',
          plannedDate: dto.plannedDate ? new Date(dto.plannedDate) : new Date(),
          notes: dto.notes || null,
        },
      });

      const lines: any[] = [];
      let lineNum = 1;

      for (const b of currentBalances) {
        const line = await tx.stockCountLine.create({
          data: {
            countId: count.id,
            companyId,
            lineNumber: lineNum++,
            itemId: b.itemId,
            locationId: b.locationId,
            lotId: b.lotId,
            status: b.status,
            systemQuantityAtStart: b.quantity,
            countedQuantity: null,
            varianceQuantity: null,
            unitId: b.unitId,
          },
        });
        lines.push(line);
      }

      return {
        count: {
          ...count,
          lines,
        },
      };
    });
  }

  /**
   * Records physical count inputs and calculates variances.
   */
  async recordCountLines(
    companyId: string,
    userId: string,
    countId: string,
    dto: RecordStockCountLinesDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.stockCount.findUnique({
        where: { id: countId },
        include: { stockCountLines: true },
      });

      if (!count || count.companyId !== companyId) {
        throw new NotFoundException(`Count ${countId} not found`);
      }

      for (const lineDto of dto.lines) {
        const line = count.stockCountLines.find((l) => l.lineNumber === lineDto.lineNumber);
        if (!line) continue;

        const systemQty = Number(line.systemQuantityAtStart);
        const countedQty = lineDto.countedQuantity;
        const variance = countedQty - systemQty;

        await tx.stockCountLine.update({
          where: { id: line.id },
          data: {
            countedQuantity: new Prisma.Decimal(countedQty),
            varianceQuantity: new Prisma.Decimal(variance),
            reason: lineDto.reason || null,
            updatedAt: new Date(),
          },
        });
      }

      const updated = await tx.stockCount.update({
        where: { id: countId },
        data: {
          status: 'PENDING_APPROVAL',
          countedBy: userId,
          countedAt: new Date(),
          updatedAt: new Date(),
        },
        include: { stockCountLines: true },
      });

      return updated;
    });
  }

  /**
   * Posts physical stock count variances to the ledger.
   * Enforces Segregation of Duties (SoD: counter != approver).
   */
  async postCountVariance(
    companyId: string,
    approverId: string,
    approverName: string,
    countId: string,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      approverId,
      companyId,
      'POST',
      `/api/v1/counts/${countId}/post`,
      idempotencyKey,
      { countId },
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(async (tx) => {
      const count = await tx.stockCount.findUnique({
        where: { id: countId },
        include: { stockCountLines: true },
      });

      if (!count || count.companyId !== companyId) {
        throw new NotFoundException(`Count ${countId} not found`);
      }

      if (count.status === 'POSTED') {
        throw new BadRequestException(`Count session ${count.countNumber} has already been posted.`);
      }

      // Enforce SoD maker-checker rule
      if (count.countedBy && count.countedBy === approverId) {
        throw new ForbiddenException(
          'SOD_VIOLATION: The counter cannot self-approve cycle count variances.',
        );
      }

      const postedMovements: any[] = [];

      for (const line of count.stockCountLines) {
        const variance = Number(line.varianceQuantity || 0);
        if (Math.abs(variance) < 0.0001) {
          await tx.stockCountLine.update({
            where: { id: line.id },
            data: { reconciled: true },
          });
          continue;
        }

        // Post ledger movement for variance
        const postRes = await this.ledgerService.postMovement(tx, {
          companyId,
          actorId: approverId,
          actorName: approverName,
          movementType: 'stock_count_variance',
          itemId: line.itemId,
          warehouseId: count.warehouseId,
          locationId: line.locationId,
          lotId: line.lotId,
          status: line.status,
          quantityDelta: variance,
          unitId: line.unitId,
          referenceDocType: 'CNT',
          referenceDocId: count.id,
          referenceDocNumber: count.countNumber,
          stockCountId: count.id,
          stockCountLineId: line.id,
          notes: `Stock count variance adjustment: ${variance} units`,
        });

        postedMovements.push(postRes);

        await tx.stockCountLine.update({
          where: { id: line.id },
          data: { reconciled: true },
        });
      }

      const updated = await tx.stockCount.update({
        where: { id: countId },
        data: {
          status: 'POSTED',
          approvedBy: approverId,
          approvedAt: new Date(),
          postedBy: approverId,
          postedAt: new Date(),
          updatedAt: new Date(),
        },
      });

      return {
        success: true,
        count: updated,
        postedMovements,
      };
    });

    await this.idempotencyService.saveResponse(
      approverId,
      companyId,
      'POST',
      `/api/v1/counts/${countId}/post`,
      idempotencyKey,
      { countId },
      200,
      result,
      countId,
    );

    return result;
  }
}
