import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { LotService } from './lot.service';
import { CreateMaterialIssueDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class MaterialIssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
    private readonly lotService: LotService,
  ) {}

  async listIssues(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.material_issues.count({ where: { companyid: companyId } }),
      this.prisma.material_issues.findMany({
        where: { companyid: companyId },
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
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);
    return { total, page, limit, items };
  }

  async findIssueById(companyId: string, id: string) {
    const issue = await this.prisma.material_issues.findUnique({
      where: { id },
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
    });
    if (!issue || issue.companyid !== companyId) {
      throw new NotFoundException(`Material issue ${id} not found`);
    }
    return issue;
  }

  /**
   * Issues materials to production.
   * Enforces lot eligibility (no expired/quarantined/blocked lots) and updates reservations.
   */
  async createIssue(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateMaterialIssueDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/issues',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const warehouse = await tx.warehouse.findUnique({ where: { id: dto.warehouseId } });
        if (!warehouse || warehouse.companyid !== companyId) {
          throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);
        }

        const issueNumber = await this.sequenceService.getNextNumber(companyId, 'ISS', undefined, tx);

        const issue = await tx.material_issues.create({
          data: {
            companyid: companyId,
            issuenumber: issueNumber,
            productionorderid: dto.productionOrderId,
            warehouseid: dto.warehouseId,
            status: 'POSTED',
            issuedby: userId,
            issuedat: new Date(),
            idempotencykey: idempotencyKey || null,
            notes: dto.notes || null,
          },
        });

        const createdLines: any[] = [];
        const postedMovements: any[] = [];

        for (let i = 0; i < dto.lines.length; i++) {
          const line = dto.lines[i];

          // Assert lot eligibility: Quarantined, damaged, blocked, or expired lots cannot be issued!
          if (line.lotId) {
            await this.lotService.assertLotEligibleForIssue(
              companyId,
              line.lotId,
              dto.warehouseId,
              line.locationId,
            );
          }

          const lineRecord = await tx.material_issue_lines.create({
            data: {
              issueid: issue.id,
              companyid: companyId,
              linenumber: i + 1,
              itemid: line.itemId,
              locationid: line.locationId,
              lotid: line.lotId || null,
              quantity: new Prisma.Decimal(line.quantity),
              unitid: line.unitId,
              reservationid: line.reservationId || null,
              returnedquantity: new Prisma.Decimal(0),
            },
          });
          createdLines.push(lineRecord);

          // Update reservation if linked
          if (line.reservationId) {
            const reservation = await tx.reservations.findUnique({ where: { id: line.reservationId } });
            if (reservation) {
              const newConsumed = Number(reservation.consumedquantity) + line.quantity;
              const isFullyConsumed = newConsumed >= Number(reservation.quantity);
              await tx.reservations.update({
                where: { id: reservation.id },
                data: {
                  consumedquantity: new Prisma.Decimal(newConsumed),
                  status: isFullyConsumed ? 'CONSUMED' : reservation.status,
                  updated_at: new Date(),
                },
              });
            }
          }

          // Post ledger movement: debits usable stock
          const postRes = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: userId,
            actorName,
            movementType: 'production_issue',
            itemId: line.itemId,
            warehouseId: dto.warehouseId,
            locationId: line.locationId,
            lotId: line.lotId,
            status: 'usable',
            quantityDelta: -line.quantity,
            unitId: line.unitId,
            referenceDocType: 'ISS',
            referenceDocId: issue.id,
            referenceDocNumber: issueNumber,
            reservationId: line.reservationId,
            notes: `Material issued to production order ${dto.productionOrderId}`,
          });
          postedMovements.push(postRes);
        }

        return {
          issue: {
            ...issue,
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
      '/api/v1/inventory/issues',
      idempotencyKey,
      dto,
      201,
      result,
      result.issue.id,
    );

    return result;
  }
}
