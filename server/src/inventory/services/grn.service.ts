import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateGrnDto, InspectGrnDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class GrnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listGrns(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.goodsReceiptNote.count({ where: { companyId } }),
      this.prisma.goodsReceiptNote.findMany({
        where: { companyId },
        include: {
          supplier: true,
          warehouse: true,
          purchaseOrder: true,
          goodsReceiptLines: {
            include: {
              item: true,
              toLocation: true,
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

  async findGrnById(companyId: string, id: string) {
    const grn = await this.prisma.goodsReceiptNote.findUnique({
      where: { id },
      include: {
        supplier: true,
        warehouse: true,
        purchaseOrder: true,
        goodsReceiptLines: {
          include: {
            item: true,
            toLocation: true,
            lot: true,
            unit: true,
          },
        },
      },
    });
    if (!grn || grn.companyId !== companyId) {
      throw new NotFoundException(`GRN with ID ${id} not found`);
    }
    return grn;
  }

  /**
   * Creates and atomically posts a Goods Receipt Note.
   * Handles PO validation/tolerance, Lot creation, Quarantine routing for QC-required items.
   */
  async createGrn(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateGrnDto,
    idempotencyKey?: string,
  ) {
    // 1. Idempotency check
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/grns',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) {
      return check.cachedResponse;
    }

    // 2. Execute within interactive transaction
    const result = await this.prisma.$transaction(
      async (tx) => {
        // Validate supplier & warehouse
        const [supplier, warehouse] = await Promise.all([
          tx.supplier.findUnique({ where: { id: dto.supplierId } }),
          tx.warehouse.findUnique({ where: { id: dto.warehouseId } }),
        ]);

        if (!supplier || supplier.companyId !== companyId) {
          throw new NotFoundException(`Supplier with ID ${dto.supplierId} not found`);
        }
        if (!warehouse || warehouse.companyId !== companyId) {
          throw new NotFoundException(`Warehouse with ID ${dto.warehouseId} not found`);
        }

        // Validate PO if linked
        let po: any = null;
        if (dto.purchaseOrderId) {
          po = await tx.purchaseOrder.findUnique({
            where: { id: dto.purchaseOrderId },
            include: { purchaseOrderLines: true },
          });
          if (!po || po.companyId !== companyId) {
            throw new NotFoundException(`Purchase Order with ID ${dto.purchaseOrderId} not found`);
          }
          if (po.status === 'CANCELLED' || po.status === 'RECEIVED') {
            throw new BadRequestException(`Cannot receive against Purchase Order in status '${po.status}'.`);
          }
        }

        // Generate GRN Number
        const grnNumber = await this.sequenceService.getNextNumber(companyId, 'GRN', undefined, tx);

        // Check if any line requires inspection
        const hasInspection = dto.lines.some((l) => l.requiresInspection);
        const grnStatus = 'POSTED';
        const qcStatus = hasInspection ? 'PENDING' : 'PASSED';

        // Create GRN header
        const grn = await tx.goodsReceiptNote.create({
          data: {
            companyId,
            grnNumber,
            supplierId: dto.supplierId,
            purchaseOrderId: dto.purchaseOrderId || null,
            warehouseId: dto.warehouseId,
            deliveryNoteNumber: dto.deliveryNoteNumber || null,
            receivedDate: dto.receivedDate ? new Date(dto.receivedDate) : new Date(),
            receivedBy: userId,
            status: grnStatus,
            qcStatus,
            idempotencyKey: idempotencyKey || null,
            postedAt: new Date(),
            postedBy: userId,
            notes: dto.notes || null,
          },
        });

        const createdLines: any[] = [];
        const postedMovements: any[] = [];

        // Process lines
        for (let i = 0; i < dto.lines.length; i++) {
          const line = dto.lines[i];

          // Validate item & location
          const [item, location] = await Promise.all([
            tx.item.findUnique({ where: { id: line.itemId } }),
            tx.location.findUnique({ where: { id: line.toLocationId } }),
          ]);

          if (!item || item.companyId !== companyId) {
            throw new NotFoundException(`Item with ID ${line.itemId} not found`);
          }
          if (!location || location.companyId !== companyId) {
            throw new NotFoundException(`Location with ID ${line.toLocationId} not found`);
          }

          // PO quantity and tolerance check
          if (po) {
            const poLine = po.purchaseOrderLines.find((pl: any) => pl.itemId === line.itemId);
            if (poLine) {
              const maxAllowed = Number(poLine.orderedQuantity) * (1 + Number(po.overReceiptTolerance || 5) / 100);
              const alreadyReceived = Number(poLine.receivedQuantity);
              if (alreadyReceived + line.receivedQuantity > maxAllowed) {
                throw new BadRequestException(
                  `OVER_DELIVERY_EXCEEDED: Line ${i + 1} (${item.code}) received quantity ${line.receivedQuantity} exceeds max allowed delivery (${maxAllowed - alreadyReceived} remaining with ${po.overReceiptTolerance}% tolerance).`,
                );
              }

              // Update PO line received quantity
              await tx.purchaseOrderLine.update({
                where: { id: poLine.id },
                data: {
                  receivedQuantity: { increment: line.receivedQuantity },
                  updatedAt: new Date(),
                },
              });
            }
          }

          // Create or find lot
          let lotId: string | null = null;
          const lotNum = line.internalLotNumber || line.supplierLotNumber || `LOT-${item.code}-${Date.now()}-${i + 1}`;

          const existingLot = await tx.lot.findFirst({
            where: {
              companyId,
              itemId: line.itemId,
              lotNumber: lotNum,
            },
          });

          if (existingLot) {
            lotId = existingLot.id;
          } else {
            const createdLot = await tx.lot.create({
              data: {
                companyId,
                itemId: line.itemId,
                lotNumber: lotNum,
                supplierLotNumber: line.supplierLotNumber || null,
                receiptDate: new Date(),
                manufacturingDate: line.manufacturingDate ? new Date(line.manufacturingDate) : null,
                expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
              },
            });
            lotId = createdLot.id;
          }

          // Target status: quarantined if inspection required, otherwise usable
          const targetStatus = line.requiresInspection ? 'quarantined' : 'usable';
          const acceptedQty = line.requiresInspection ? 0 : line.receivedQuantity;
          const heldQty = line.requiresInspection ? line.receivedQuantity : 0;

          // Create GRN line
          const grnLine = await tx.goodsReceiptLine.create({
            data: {
              grnId: grn.id,
              companyId,
              lineNumber: i + 1,
              itemId: line.itemId,
              toWarehouseId: line.toWarehouseId,
              toLocationId: line.toLocationId,
              receivedQuantity: new Prisma.Decimal(line.receivedQuantity),
              acceptedQuantity: new Prisma.Decimal(acceptedQty),
              rejectedQuantity: new Prisma.Decimal(0),
              heldQuantity: new Prisma.Decimal(heldQty),
              unitId: line.unitId,
              unitPrice: line.unitPrice !== undefined ? new Prisma.Decimal(line.unitPrice) : null,
              totalPrice: line.unitPrice !== undefined ? new Prisma.Decimal(line.unitPrice * line.receivedQuantity) : null,
              lotId,
              supplierLotNumber: line.supplierLotNumber || null,
              internalLotNumber: lotNum,
              manufacturingDate: line.manufacturingDate ? new Date(line.manufacturingDate) : null,
              expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
              requiresInspection: line.requiresInspection || false,
              remarks: line.remarks || null,
            },
          });
          createdLines.push(grnLine);

          // Post stock movement and update balance
          const postResult = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'goods_receipt',
            itemId: line.itemId,
            warehouseId: line.toWarehouseId,
            locationId: line.toLocationId,
            lotId,
            status: targetStatus,
            quantityDelta: line.receivedQuantity,
            unitId: line.unitId,
            unitCost: line.unitPrice,
            totalCost: line.unitPrice ? line.unitPrice * line.receivedQuantity : null,
            referenceDocType: 'GRN',
            referenceDocId: grn.id,
            referenceDocNumber: grnNumber,
            goodsReceiptId: grn.id,
            goodsReceiptLineId: grnLine.id,
            purchaseOrderId: dto.purchaseOrderId,
            notes: line.remarks,
          });

          postedMovements.push(postResult);
        }

        // Update PO header status if applicable
        if (po) {
          const updatedPoLines = await tx.purchaseOrderLine.findMany({
            where: { purchaseOrderId: po.id },
          });
          const allComplete = updatedPoLines.every((pl) => Number(pl.receivedQuantity) >= Number(pl.orderedQuantity));
          const poStatus = allComplete ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
          await tx.purchaseOrder.update({
            where: { id: po.id },
            data: { status: poStatus, updatedAt: new Date() },
          });
        }

        return {
          grn: {
            ...grn,
            lines: createdLines,
          },
          postedMovements,
        };
      },
      { timeout: 15000 },
    );

    // 3. Save idempotency record
    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/grns',
      idempotencyKey,
      dto,
      201,
      result,
      result.grn.id,
    );

    return result;
  }

  /**
   * Records inspection results for a quarantined GRN and releases accepted items into usable stock.
   */
  async inspectGrn(
    companyId: string,
    userId: string,
    actorName: string,
    grnId: string,
    dto: InspectGrnDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const grn = await tx.goodsReceiptNote.findUnique({
        where: { id: grnId },
        include: { goodsReceiptLines: true },
      });

      if (!grn || grn.companyId !== companyId) {
        throw new NotFoundException(`GRN with ID ${grnId} not found`);
      }

      for (const res of dto.results) {
        const line = grn.goodsReceiptLines.find((l) => l.lineNumber === res.lineNumber);
        if (!line) continue;

        const accepted = res.acceptedQuantity;
        const rejected = res.rejectedQuantity || 0;
        const held = res.heldQuantity || 0;

        if (accepted + rejected + held > Number(line.receivedQuantity)) {
          throw new BadRequestException(
            `Inspection quantities for line ${res.lineNumber} (${accepted + rejected + held}) exceed received quantity (${line.receivedQuantity}).`,
          );
        }

        // Update line inspection quantities
        await tx.goodsReceiptLine.update({
          where: { id: line.id },
          data: {
            acceptedQuantity: new Prisma.Decimal(accepted),
            rejectedQuantity: new Prisma.Decimal(rejected),
            heldQuantity: new Prisma.Decimal(held),
            qcInspectionId: res.qcInspectionId || null,
            remarks: res.remarks || line.remarks,
            updatedAt: new Date(),
          },
        });

        // If items are accepted, transition from quarantined to usable
        if (accepted > 0) {
          // 1. Debit quarantined
          await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'qc_release',
            itemId: line.itemId,
            warehouseId: line.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'quarantined',
            quantityDelta: -accepted,
            unitId: line.unitId,
            referenceDocType: 'GRN',
            referenceDocId: grn.id,
            referenceDocNumber: grn.grnNumber,
            notes: `QC release: ${accepted} units moved to usable stock`,
          });

          // 2. Credit usable
          await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'qc_release',
            itemId: line.itemId,
            warehouseId: line.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'usable',
            quantityDelta: accepted,
            unitId: line.unitId,
            referenceDocType: 'GRN',
            referenceDocId: grn.id,
            referenceDocNumber: grn.grnNumber,
            notes: `QC release: ${accepted} units received into usable stock`,
          });
        }

        // If items are rejected, transition from quarantined to rejected
        if (rejected > 0) {
          // 1. Debit quarantined
          await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'qc_disposition',
            itemId: line.itemId,
            warehouseId: line.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'quarantined',
            quantityDelta: -rejected,
            unitId: line.unitId,
            referenceDocType: 'GRN',
            referenceDocNumber: grn.grnNumber,
            notes: `QC disposition: ${rejected} units rejected`,
          });

          // 2. Credit rejected
          await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'qc_disposition',
            itemId: line.itemId,
            warehouseId: line.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'rejected',
            quantityDelta: rejected,
            unitId: line.unitId,
            referenceDocType: 'GRN',
            referenceDocNumber: grn.grnNumber,
            notes: `QC disposition: ${rejected} units placed in rejected status`,
          });
        }
      }

      await tx.goodsReceiptNote.update({
        where: { id: grnId },
        data: { qcStatus: 'PASSED', updatedAt: new Date() },
      });

      return { success: true, message: 'GRN inspection processed and stock released.' };
    });
  }
}
