import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateFgReceiptDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class FgReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listFgReceipts(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.finished_goods_receipts.count({ where: { companyid: companyId } }),
      this.prisma.finished_goods_receipts.findMany({
        where: { companyid: companyId },
        include: {
          items: true,
          warehouses: true,
          locations: true,
          lots: true,
          unit_of_measures: true,
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);
    return { total, page, limit, items };
  }

  async findFgReceiptById(companyId: string, id: string) {
    const receipt = await this.prisma.finished_goods_receipts.findUnique({
      where: { id },
      include: {
        items: true,
        warehouses: true,
        locations: true,
        lots: true,
        unit_of_measures: true,
      },
    });
    if (!receipt || receipt.companyid !== companyId) {
      throw new NotFoundException(`Finished goods receipt ${id} not found`);
    }
    return receipt;
  }

  /**
   * Records receipt of finished goods from production into warehouse stock.
   */
  async createFgReceipt(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateFgReceiptDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/fg-receipts',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const [item, warehouse, location] = await Promise.all([
          tx.item.findUnique({ where: { id: dto.itemId } }),
          tx.warehouse.findUnique({ where: { id: dto.warehouseId } }),
          tx.location.findUnique({ where: { id: dto.locationId } }),
        ]);

        if (!item || item.companyid !== companyId) {
          throw new NotFoundException(`Item ${dto.itemId} not found`);
        }
        if (!warehouse || warehouse.companyid !== companyId) {
          throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);
        }
        if (!location || location.companyid !== companyId) {
          throw new NotFoundException(`Location ${dto.locationId} not found`);
        }

        const receiptNumber = await this.sequenceService.getNextNumber(companyId, 'FGR', undefined, tx);

        // Create or find Lot for FG
        let lot = await tx.lot.findFirst({
          where: {
            companyid: companyId,
            itemid: dto.itemId,
            lotnumber: dto.lotNumber,
          },
        });

        if (!lot) {
          lot = await tx.lot.create({
            data: {
              companyid: companyId,
              itemid: dto.itemId,
              lotnumber: dto.lotNumber,
              receiptdate: new Date(),
              manufacturingdate: dto.manufacturingDate ? new Date(dto.manufacturingDate) : new Date(),
              expirydate: dto.expiryDate ? new Date(dto.expiryDate) : null,
            },
          });
        }

        const goodQty = dto.goodQuantity;
        const rejectedQty = dto.rejectedQuantity || 0;
        const scrapQty = dto.scrapQuantity || 0;
        const totalQty = goodQty + rejectedQty + scrapQty;

        if (totalQty <= 0) {
          throw new BadRequestException('Total finished goods receipt quantity must be greater than zero.');
        }

        const totalCost = dto.unitCost ? dto.unitCost * totalQty : null;

        const receipt = await tx.finished_goods_receipts.create({
          data: {
            companyid: companyId,
            receiptnumber: receiptNumber,
            productionorderid: dto.productionOrderId || null,
            itemid: dto.itemId,
            warehouseid: dto.warehouseId,
            locationid: dto.locationId,
            lotid: lot.id,
            lotnumber: dto.lotNumber,
            goodquantity: new Prisma.Decimal(goodQty),
            rejectedquantity: new Prisma.Decimal(rejectedQty),
            scrapquantity: new Prisma.Decimal(scrapQty),
            unitid: dto.unitId,
            unitcost: dto.unitCost !== undefined ? new Prisma.Decimal(dto.unitCost) : null,
            totalcost: totalCost !== null ? new Prisma.Decimal(totalCost) : null,
            status: 'POSTED',
            receivedby: userId,
            receivedat: new Date(),
            idempotencykey: idempotencyKey || null,
            notes: dto.notes || null,
          },
        });

        const postedMovements: any[] = [];

        // 1. Post good quantity to usable stock
        if (goodQty > 0) {
          const goodMovement = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'production_output',
            itemId: dto.itemId,
            warehouseId: dto.warehouseId,
            locationId: dto.locationId,
            lotId: lot.id,
            status: 'usable',
            quantityDelta: goodQty,
            unitId: dto.unitId,
            unitCost: dto.unitCost,
            totalCost: dto.unitCost ? dto.unitCost * goodQty : null,
            referenceDocType: 'FGR',
            referenceDocId: receipt.id,
            referenceDocNumber: receiptNumber,
            notes: `Finished goods receipt: ${goodQty} units usable`,
          });
          postedMovements.push(goodMovement);
        }

        // 2. Post rejected quantity to rejected status
        if (rejectedQty > 0) {
          const rejectedMovement = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'production_output',
            itemId: dto.itemId,
            warehouseId: dto.warehouseId,
            locationId: dto.locationId,
            lotId: lot.id,
            status: 'rejected',
            quantityDelta: rejectedQty,
            unitId: dto.unitId,
            unitCost: dto.unitCost,
            totalCost: dto.unitCost ? dto.unitCost * rejectedQty : null,
            referenceDocType: 'FGR',
            referenceDocId: receipt.id,
            referenceDocNumber: receiptNumber,
            notes: `Finished goods receipt: ${rejectedQty} units rejected`,
          });
          postedMovements.push(rejectedMovement);
        }

        return {
          receipt,
          postedMovements,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/fg-receipts',
      idempotencyKey,
      dto,
      201,
      result,
      result.receipt.id,
    );

    return result;
  }
}
