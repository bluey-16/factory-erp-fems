import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateTransferDto, ReceiveTransferDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listTransfers(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.stockTransfer.count({ where: { companyId } }),
      this.prisma.stockTransfer.findMany({
        where: { companyId },
        include: {
          fromWarehouse: true,
          toWarehouse: true,
          stockTransferLines: {
            include: {
              item: true,
              fromLocation: true,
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

  async findTransferById(companyId: string, id: string) {
    const transfer = await this.prisma.stockTransfer.findUnique({
      where: { id },
      include: {
        fromWarehouse: true,
        toWarehouse: true,
        stockTransferLines: {
          include: {
            item: true,
            fromLocation: true,
            toLocation: true,
            lot: true,
            unit: true,
          },
        },
      },
    });
    if (!transfer || transfer.companyId !== companyId) {
      throw new NotFoundException(`Transfer with ID ${id} not found`);
    }
    return transfer;
  }

  /**
   * Dispatches a warehouse transfer.
   * If inTransit is true: creates an IN_TRANSIT balance row, does NOT credit destination usable stock (REV-13).
   * If inTransit is false (direct transfer): moves directly to destination usable stock.
   */
  async createTransfer(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateTransferDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/transfers',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const [fromWh, toWh] = await Promise.all([
          tx.warehouse.findUnique({ where: { id: dto.fromWarehouseId } }),
          tx.warehouse.findUnique({ where: { id: dto.toWarehouseId } }),
        ]);

        if (!fromWh || fromWh.companyId !== companyId) {
          throw new NotFoundException(`Source warehouse ${dto.fromWarehouseId} not found`);
        }
        if (!toWh || toWh.companyId !== companyId) {
          throw new NotFoundException(`Destination warehouse ${dto.toWarehouseId} not found`);
        }

        const transferNumber = await this.sequenceService.getNextNumber(companyId, 'TRF', undefined, tx);
        const inTransit = dto.inTransit ?? true;
        const status = inTransit ? 'DISPATCHED' : 'RECEIVED';

        const transfer = await tx.stockTransfer.create({
          data: {
            companyId,
            transferNumber,
            fromWarehouseId: dto.fromWarehouseId,
            toWarehouseId: dto.toWarehouseId,
            status,
            inTransit,
            requestedBy: userId,
            dispatchedBy: userId,
            dispatchedAt: new Date(),
            receivedBy: inTransit ? null : userId,
            receivedAt: inTransit ? null : new Date(),
            idempotencyKey: idempotencyKey || null,
            notes: dto.notes || null,
          },
        });

        const createdLines: any[] = [];
        const movements: any[] = [];

        for (let i = 0; i < dto.lines.length; i++) {
          const line = dto.lines[i];

          const lineRecord = await tx.stockTransferLine.create({
            data: {
              transferId: transfer.id,
              companyId,
              lineNumber: i + 1,
              itemId: line.itemId,
              lotId: line.lotId || null,
              fromLocationId: line.fromLocationId,
              toLocationId: line.toLocationId,
              dispatchedQuantity: new Prisma.Decimal(line.quantity),
              receivedQuantity: inTransit ? new Prisma.Decimal(0) : new Prisma.Decimal(line.quantity),
              shortfallQuantity: new Prisma.Decimal(0),
              unitId: line.unitId,
            },
          });
          createdLines.push(lineRecord);

          // 1. Outgoing movement from source (debit usable)
          const outMovement = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'warehouse_transfer_out',
            itemId: line.itemId,
            warehouseId: dto.fromWarehouseId,
            locationId: line.fromLocationId,
            lotId: line.lotId,
            status: 'usable',
            quantityDelta: -line.quantity,
            unitId: line.unitId,
            referenceDocType: 'TRF',
            referenceDocId: transfer.id,
            referenceDocNumber: transferNumber,
            transferId: transfer.id,
            transferLineId: lineRecord.id,
            notes: `Transfer dispatched: ${line.quantity} units from ${dto.fromWarehouseId}`,
          });
          movements.push(outMovement);

          // 2. Target balance
          if (inTransit) {
            // Credit in_transit status at destination warehouse (location = toLocationId)
            const transitMovement = await this.ledgerService.postMovement(tx, {
              companyId,
              actorId: userId,
              actorName,
              movementType: 'warehouse_transfer_out',
              itemId: line.itemId,
              warehouseId: dto.toWarehouseId,
              locationId: line.toLocationId,
              lotId: line.lotId,
              status: 'in_transit',
              quantityDelta: line.quantity,
              unitId: line.unitId,
              referenceDocType: 'TRF',
              referenceDocId: transfer.id,
              referenceDocNumber: transferNumber,
              transferId: transfer.id,
              transferLineId: lineRecord.id,
              notes: `Transfer in-transit: ${line.quantity} units en route to ${dto.toWarehouseId}`,
            });
            movements.push(transitMovement);
          } else {
            // Direct transfer: directly credit destination location usable status
            const inMovement = await this.ledgerService.postMovement(tx, {
              companyId,
              actorId: userId,
              actorName,
              movementType: 'warehouse_transfer_in',
              itemId: line.itemId,
              warehouseId: dto.toWarehouseId,
              locationId: line.toLocationId,
              lotId: line.lotId,
              status: 'usable',
              quantityDelta: line.quantity,
              unitId: line.unitId,
              referenceDocType: 'TRF',
              referenceDocId: transfer.id,
              referenceDocNumber: transferNumber,
              transferId: transfer.id,
              transferLineId: lineRecord.id,
              notes: `Direct transfer received: ${line.quantity} units at ${dto.toWarehouseId}`,
            });
            movements.push(inMovement);
          }
        }

        return {
          transfer: {
            ...transfer,
            lines: createdLines,
          },
          movements,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/transfers',
      idempotencyKey,
      dto,
      201,
      result,
      result.transfer.id,
    );

    return result;
  }

  /**
   * Receives an in-transit transfer at the destination warehouse.
   * Debits IN_TRANSIT status and credits USABLE stock at destination.
   */
  async receiveTransfer(
    companyId: string,
    userId: string,
    actorName: string,
    transferId: string,
    dto: ReceiveTransferDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      `/api/v1/transfers/${transferId}/receive`,
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const transfer = await tx.stockTransfer.findUnique({
          where: { id: transferId },
          include: { stockTransferLines: true },
        });

        if (!transfer || transfer.companyId !== companyId) {
          throw new NotFoundException(`Transfer ${transferId} not found`);
        }

        if (transfer.status === 'RECEIVED' || transfer.status === 'CANCELLED') {
          throw new BadRequestException(
            `Transfer ${transfer.transferNumber} cannot be received because its status is already '${transfer.status}'.`,
          );
        }

        const movements: any[] = [];
        let allLinesFullyReceived = true;

        for (const lineDto of dto.lines) {
          const line = transfer.stockTransferLines.find((l) => l.lineNumber === lineDto.lineNumber);
          if (!line) {
            throw new NotFoundException(`Transfer line ${lineDto.lineNumber} not found`);
          }

          const dispatched = Number(line.dispatchedQuantity);
          const alreadyReceived = Number(line.receivedQuantity);
          const remainingToReceive = dispatched - alreadyReceived;

          if (lineDto.receivedQuantity > remainingToReceive) {
            throw new BadRequestException(
              `Received quantity ${lineDto.receivedQuantity} exceeds remaining in-transit quantity (${remainingToReceive}) for line ${lineDto.lineNumber}.`,
            );
          }

          const shortfall = lineDto.shortfallQuantity || 0;
          const newTotalReceived = alreadyReceived + lineDto.receivedQuantity;
          const newTotalShortfall = Number(line.shortfallQuantity) + shortfall;

          if (newTotalReceived + newTotalShortfall < dispatched) {
            allLinesFullyReceived = false;
          }

          // Update line
          await tx.stockTransferLine.update({
            where: { id: line.id },
            data: {
              receivedQuantity: new Prisma.Decimal(newTotalReceived),
              shortfallQuantity: new Prisma.Decimal(newTotalShortfall),
              discrepancyReason: lineDto.discrepancyReason || line.discrepancyReason,
              updatedAt: new Date(),
            },
          });

          // 1. Debit in_transit balance
          const debitTransit = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'warehouse_transfer_in',
            itemId: line.itemId,
            warehouseId: transfer.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'in_transit',
            quantityDelta: -lineDto.receivedQuantity,
            unitId: line.unitId,
            referenceDocType: 'TRF',
            referenceDocId: transfer.id,
            referenceDocNumber: transfer.transferNumber,
            transferId: transfer.id,
            transferLineId: line.id,
            notes: `In-transit cleared: ${lineDto.receivedQuantity} units`,
          });
          movements.push(debitTransit);

          // 2. Credit usable balance at destination
          const creditUsable = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'warehouse_transfer_in',
            itemId: line.itemId,
            warehouseId: transfer.toWarehouseId,
            locationId: line.toLocationId,
            lotId: line.lotId,
            status: 'usable',
            quantityDelta: lineDto.receivedQuantity,
            unitId: line.unitId,
            referenceDocType: 'TRF',
            referenceDocId: transfer.id,
            referenceDocNumber: transfer.transferNumber,
            transferId: transfer.id,
            transferLineId: line.id,
            notes: `Transfer received at destination: ${lineDto.receivedQuantity} units into usable stock`,
          });
          movements.push(creditUsable);
        }

        const newStatus = allLinesFullyReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
        const updatedTransfer = await tx.stockTransfer.update({
          where: { id: transferId },
          data: {
            status: newStatus,
            receivedBy: userId,
            receivedAt: new Date(),
            updatedAt: new Date(),
          },
        });

        return {
          success: true,
          transfer: updatedTransfer,
          movements,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      `/api/v1/transfers/${transferId}/receive`,
      idempotencyKey,
      dto,
      200,
      result,
      transferId,
    );

    return result;
  }
}
