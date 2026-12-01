import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentSequenceService } from './document-sequence.service';
import { Prisma } from '@prisma/client';

export interface PostMovementParams {
  companyId: string;
  actorId: string;
  actorName: string;
  movementType: string;
  itemId: string;
  warehouseId: string;
  locationId: string;
  lotId?: string | null;
  status: string; // 'usable' | 'quarantined' | 'blocked' | 'damaged' | 'expired' | 'in_transit' | 'rejected' | 'customer_returned'
  quantityDelta: number; // positive for credit, negative for debit
  unitId: string;
  unitCost?: number | null;
  totalCost?: number | null;
  referenceDocType: string; // 'GRN' | 'TRF' | 'ADJ' | 'CNT' | 'ISS' | 'RET' | 'FGR' | 'REV' | 'OPN' | 'PO'
  referenceDocId?: string | null;
  referenceDocNumber?: string | null;
  goodsReceiptId?: string | null;
  goodsReceiptLineId?: string | null;
  transferId?: string | null;
  transferLineId?: string | null;
  adjustmentId?: string | null;
  adjustmentLineId?: string | null;
  stockCountId?: string | null;
  stockCountLineId?: string | null;
  reservationId?: string | null;
  purchaseOrderId?: string | null;
  reversalOfMovementId?: string | null;
  reversalReason?: string | null;
  notes?: string | null;
}

@Injectable()
export class InventoryLedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequenceService: DocumentSequenceService,
  ) {}

  /**
   * Posts an inventory movement and updates the status-scoped balance row atomically.
   * Enforces G1–G10:
   * - Row locking with SELECT ... FOR UPDATE in canonical order
   * - Strict negative balance check (explicit typed error, NO Math.max clamping)
   * - Immutable movement append
   * - Audit event generation in same transaction
   */
  async postMovement(
    tx: Prisma.TransactionClient,
    params: PostMovementParams,
  ): Promise<{ movementId: string; movementNumber: string; newBalance: number }> {
    const {
      companyId,
      actorId,
      actorName,
      movementType,
      itemId,
      warehouseId,
      locationId,
      lotId,
      status,
      quantityDelta,
      unitId,
      unitCost,
      totalCost,
      referenceDocType,
      referenceDocId,
      referenceDocNumber,
      goodsReceiptId,
      transferId,
      adjustmentId,
      stockCountId,
      reservationId,
      purchaseOrderId,
      reversalOfMovementId,
      reversalReason,
      notes,
    } = params;

    if (quantityDelta === 0) {
      throw new BadRequestException('ZERO_QUANTITY_NOT_ALLOWED: Stock movement quantity must be non-zero.');
    }

    // 1. Lock the balance row with SELECT ... FOR UPDATE in deterministic order
    const lotCondition = lotId ? Prisma.sql`AND lotid = ${lotId}` : Prisma.sql`AND lotid IS NULL`;
    const lockedRows: any[] = await tx.$queryRaw`
      SELECT id, quantity, version
      FROM inventory_balances
      WHERE companyid = ${companyId}
        AND itemid = ${itemId}
        AND warehouseid = ${warehouseId}
        AND locationid = ${locationId}
        ${lotCondition}
        AND status = ${status}
      FOR UPDATE;
    `;

    let currentQty = 0;
    let balanceId: string | null = null;
    let version = 1;

    if (lockedRows.length > 0) {
      balanceId = lockedRows[0].id;
      currentQty = Number(lockedRows[0].quantity);
      version = Number(lockedRows[0].version);
    }

    const newBalanceQty = currentQty + quantityDelta;

    // 2. Invariant I-2: No negative stock permitted
    if (newBalanceQty < 0) {
      throw new BadRequestException(
        `INSUFFICIENT_STOCK: Operation requires deducting ${Math.abs(quantityDelta)} units, but only ${currentQty} units exist for item ${itemId} at location ${locationId} in status '${status}'. Negative balance is prohibited.`,
      );
    }

    // 3. Update or create the balance row
    if (balanceId) {
      await tx.inventoryBalance.update({
        where: { id: balanceId },
        data: {
          quantity: new Prisma.Decimal(newBalanceQty),
          version: version + 1,
          updatedAt: new Date(),
        },
      });
    } else {
      const created = await tx.inventoryBalance.create({
        data: {
          companyId,
          itemId,
          warehouseId,
          locationId,
          lotId: lotId || null,
          status,
          quantity: new Prisma.Decimal(newBalanceQty),
          unitId,
          version: 1,
        },
      });
      balanceId = created.id;
    }

    // 4. Generate movement document number
    const movementNumber = await this.sequenceService.getNextNumber(companyId, 'MVT', undefined, tx);

    // 5. Append immutable movement to ledger
    const movement = await tx.stockMovement.create({
      data: {
        companyId,
        movementNumber,
        movementType,
        occurredAt: new Date(),
        actorId,
        actorName,
        itemId,
        warehouseId,
        locationId,
        lotId: lotId || null,
        status,
        quantity: new Prisma.Decimal(quantityDelta),
        unitId,
        unitCost: unitCost !== undefined && unitCost !== null ? new Prisma.Decimal(unitCost) : null,
        totalCost: totalCost !== undefined && totalCost !== null ? new Prisma.Decimal(totalCost) : null,
        referenceDocType,
        referenceDocId: referenceDocId || null,
        referenceDocNumber: referenceDocNumber || null,
        goodsReceiptId: goodsReceiptId || null,
        transferId: transferId || null,
        adjustmentId: adjustmentId || null,
        stockCountId: stockCountId || null,
        reservationId: reservationId || null,
        purchaseOrderId: purchaseOrderId || null,
        reversalOfMovementId: reversalOfMovementId || null,
        reversalReason: reversalReason || null,
        notes: notes || null,
      },
    });

    // 6. Append audit event in same transaction
    await tx.auditEvent.create({
      data: {
        companyId,
        userId: actorId,
        actorName,
        module: 'inventory',
        action: movementType,
        objectType: 'StockMovement',
        objectId: movement.id,
        objectCode: movementNumber,
        summary: `Posted ${movementType} of ${quantityDelta} units for item ${itemId} (status: ${status})`,
        details: {
          movementNumber,
          movementType,
          quantityDelta,
          itemId,
          warehouseId,
          locationId,
          lotId,
          status,
          referenceDocType,
          referenceDocNumber,
          newBalanceQty,
        },
        hash: `sm_${movement.id}_${Date.now()}`,
      },
    });

    return {
      movementId: movement.id,
      movementNumber,
      newBalance: newBalanceQty,
    };
  }
}
