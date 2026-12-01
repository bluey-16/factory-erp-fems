import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateMaterialReturnDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class MaterialReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listReturns(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.material_returns.count({ where: { companyid: companyId } }),
      this.prisma.material_returns.findMany({
        where: { companyid: companyId },
        include: {
          warehouses: true,
          original_issue: true,
          material_return_lines: {
            include: {
              items: true,
              locations: true,
              lots: true,
              unit_of_measures: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);
    return { total, page, limit, items };
  }

  async findReturnById(companyId: string, id: string) {
    const ret = await this.prisma.material_returns.findUnique({
      where: { id },
      include: {
        warehouses: true,
        original_issue: true,
        material_return_lines: {
          include: {
            items: true,
            locations: true,
            lots: true,
            unit_of_measures: true,
          },
        },
      },
    });
    if (!ret || ret.companyid !== companyId) {
      throw new NotFoundException(`Material return ${id} not found`);
    }
    return ret;
  }

  /**
   * Records material returned from production back to inventory.
   * Strictly enforces: returnedQuantity <= issuedQuantity - alreadyReturnedQuantity.
   */
  async createReturn(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateMaterialReturnDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/returns',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const issue = await tx.material_issues.findUnique({
          where: { id: dto.originalIssueId },
          include: { material_issue_lines: true },
        });

        if (!issue || issue.companyid !== companyId) {
          throw new NotFoundException(`Original issue ${dto.originalIssueId} not found`);
        }

        const returnNumber = await this.sequenceService.getNextNumber(companyId, 'RET', undefined, tx);

        const returnDoc = await tx.material_returns.create({
          data: {
            companyid: companyId,
            returnnumber: returnNumber,
            originalissueid: dto.originalIssueId,
            productionorderid: dto.productionOrderId,
            warehouseid: dto.warehouseId,
            status: 'POSTED',
            returnedby: userId,
            returnedat: new Date(),
            idempotencykey: idempotencyKey || null,
            notes: dto.notes || null,
          },
        });

        const createdLines: any[] = [];
        const postedMovements: any[] = [];

        for (let i = 0; i < dto.lines.length; i++) {
          const line = dto.lines[i];

          const issueLine = issue.material_issue_lines.find((il) => il.id === line.originalIssueLineId);
          if (!issueLine) {
            throw new NotFoundException(`Original issue line ${line.originalIssueLineId} not found`);
          }

          const issuedQty = Number(issueLine.quantity);
          const alreadyReturned = Number(issueLine.returnedquantity);
          const maxReturnable = issuedQty - alreadyReturned;

          if (line.quantity > maxReturnable) {
            throw new BadRequestException(
              `RETURN_EXCEEDS_ISSUE: Cannot return ${line.quantity} units for line ${i + 1}. Max returnable is ${maxReturnable} (Issued: ${issuedQty}, Already Returned: ${alreadyReturned}).`,
            );
          }

          // Update issue line returned quantity
          await tx.material_issue_lines.update({
            where: { id: issueLine.id },
            data: {
              returnedquantity: new Prisma.Decimal(alreadyReturned + line.quantity),
              updated_at: new Date(),
            },
          });

          const returnLineRecord = await tx.material_return_lines.create({
            data: {
              returnid: returnDoc.id,
              companyid: companyId,
              linenumber: i + 1,
              originalissuelineid: line.originalIssueLineId,
              itemid: line.itemId,
              locationid: line.locationId,
              lotid: line.lotId || null,
              quantity: new Prisma.Decimal(line.quantity),
              unitid: line.unitId,
              reason: line.reason || null,
            },
          });
          createdLines.push(returnLineRecord);

          // Post ledger movement: credits usable stock
          const postRes = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'production_return',
            itemId: line.itemId,
            warehouseId: dto.warehouseId,
            locationId: line.locationId,
            lotId: line.lotId,
            status: 'usable',
            quantityDelta: line.quantity,
            unitId: line.unitId,
            referenceDocType: 'RET',
            referenceDocId: returnDoc.id,
            referenceDocNumber: returnNumber,
            notes: line.reason || `Material returned from production order ${dto.productionOrderId}`,
          });
          postedMovements.push(postRes);
        }

        return {
          returnDoc: {
            ...returnDoc,
            lines: createdLines,
          },
          postedMovements,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/returns',
      idempotencyKey,
      dto,
      201,
      result,
      result.returnDoc.id,
    );

    return result;
  }
}
