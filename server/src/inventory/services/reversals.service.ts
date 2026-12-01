import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { IdempotencyService } from './idempotency.service';
import { ReverseMovementDto } from '../dto/inventory.dto';

@Injectable()
export class ReversalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  /**
   * Reverses a posted stock movement by creating a linked compensating movement.
   * Guarantees at most one reversal per movement (BR-001, REV-04).
   * Original movement is never mutated or deleted.
   */
  async reverseMovement(
    companyId: string,
    userId: string,
    actorName: string,
    movementId: string,
    dto: ReverseMovementDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      `/api/v1/movements/${movementId}/reversal`,
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const movement = await tx.stock_movements.findUnique({
          where: { id: movementId },
        });

        if (!movement || movement.companyid !== companyId) {
          throw new NotFoundException(`Stock movement ${movementId} not found`);
        }

        // Prevent reversing a reversal
        if (movement.reversalofmovementid) {
          throw new BadRequestException('A reversal movement cannot itself be reversed.');
        }

        // Check if movement has already been reversed
        const existingReversal = await tx.stock_movements.findFirst({
          where: { reversalofmovementid: movementId },
        });

        if (existingReversal) {
          throw new ConflictException(
            `ALREADY_REVERSED: Movement ${movement.movementnumber} was already reversed by ${existingReversal.movementnumber}.`,
          );
        }

        const originalQty = Number(movement.quantity);
        const compensatingQtyDelta = -originalQty;

        // Post the compensating reversal movement
        const postRes = await this.ledgerService.postMovement(tx, {
          companyId,
          actorId: userId,
          actorName,
          movementType: 'reversal',
          itemId: movement.itemid,
          warehouseId: movement.warehouseid,
          locationId: movement.locationid,
          lotId: movement.lotid,
          status: movement.status,
          quantityDelta: compensatingQtyDelta,
          unitId: movement.unitid,
          unitCost: movement.unitcost ? Number(movement.unitcost) : undefined,
          totalCost: movement.totalcost ? -Number(movement.totalcost) : undefined,
          referenceDocType: 'REV',
          referenceDocId: movement.id,
          referenceDocNumber: movement.movementnumber,
          reversalOfMovementId: movement.id,
          reversalReason: dto.reason,
          notes: `Reversal of movement ${movement.movementnumber}: ${dto.reason}`,
        });

        return {
          success: true,
          originalMovementId: movement.id,
          originalMovementNumber: movement.movementnumber,
          reversalMovementId: postRes.movementId,
          reversalMovementNumber: postRes.movementNumber,
          netEffect: 0,
          reason: dto.reason,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      `/api/v1/movements/${movementId}/reversal`,
      idempotencyKey,
      dto,
      200,
      result,
      result.reversalMovementId,
    );

    return result;
  }
}
