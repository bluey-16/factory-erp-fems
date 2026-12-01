import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreateAdjustmentDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class AdjustmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: InventoryLedgerService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listAdjustments(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.stockAdjustment.count({ where: { companyId } }),
      this.prisma.stockAdjustment.findMany({
        where: { companyId },
        include: {
          warehouse: true,
          stockAdjustmentLines: {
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

  async findAdjustmentById(companyId: string, id: string) {
    const adj = await this.prisma.stockAdjustment.findUnique({
      where: { id },
      include: {
        warehouse: true,
        stockAdjustmentLines: {
          include: {
            item: true,
            location: true,
            lot: true,
            unit: true,
          },
        },
      },
    });
    if (!adj || adj.companyId !== companyId) {
      throw new NotFoundException(`Adjustment ${id} not found`);
    }
    return adj;
  }

  /**
   * Creates and optionally posts a Stock Adjustment.
   * If sensitive/threshold requires approval, places in PENDING_APPROVAL and creates ApprovalRequest.
   */
  async createAdjustment(
    companyId: string,
    userId: string,
    actorName: string,
    dto: CreateAdjustmentDto,
    autoApprove = false,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/adjustments',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const warehouse = await tx.warehouse.findUnique({ where: { id: dto.warehouseId } });
        if (!warehouse || warehouse.companyId !== companyId) {
          throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);
        }

        const adjustmentNumber = await this.sequenceService.getNextNumber(companyId, 'ADJ', undefined, tx);

        // Check if approval required per D-4 fail-safe rule
        // In D-4, sensitive transactions (like adjustments) require approval unless autoApprove is set by privileged caller
        const threshold = await tx.approvalThreshold.findFirst({
          where: { companyId, module: 'inventory', action: 'adjust', active: true },
        });

        // Calculate total absolute value of adjustment
        let totalValue = 0;
        for (const line of dto.lines) {
          const cost = line.unitCost || 0;
          totalValue += Math.abs(line.quantity) * cost;
        }

        const requiresApproval = !autoApprove && (threshold ? totalValue >= Number(threshold.minAmount || 0) : true);
        const status = requiresApproval ? 'PENDING_APPROVAL' : 'POSTED';

        let approvalRequestId: string | null = null;
        if (requiresApproval) {
          const approvalReq = await tx.approvalRequest.create({
            data: {
              companyId,
              module: 'inventory',
              objectType: 'StockAdjustment',
              objectId: 'TEMP_PLACEHOLDER',
              objectCode: adjustmentNumber,
              requesterId: userId,
              amount: new Prisma.Decimal(totalValue),
              currency: 'ETB',
              status: 'PendingApproval',
              reason: dto.notes || `Stock adjustment for ${dto.reasonCode}`,
              title: `Stock Adjustment ${adjustmentNumber} (${dto.reasonCode})`,
            },
          });
          approvalRequestId = approvalReq.id;
        }

        const adjustment = await tx.stockAdjustment.create({
          data: {
            companyId,
            adjustmentNumber,
            warehouseId: dto.warehouseId,
            adjustmentType: dto.adjustmentType || 'QUANTITY',
            reasonCode: dto.reasonCode,
            status,
            requestedBy: userId,
            approvedBy: requiresApproval ? null : userId,
            approvedAt: requiresApproval ? null : new Date(),
            postedBy: requiresApproval ? null : userId,
            postedAt: requiresApproval ? null : new Date(),
            approvalRequestId,
            idempotencyKey: idempotencyKey || null,
            totalValue: new Prisma.Decimal(totalValue),
            notes: dto.notes || null,
          },
        });

        // Update placeholder if approval was created
        if (approvalRequestId) {
          await tx.approvalRequest.update({
            where: { id: approvalRequestId },
            data: { objectId: adjustment.id },
          });
        }

        const createdLines: any[] = [];
        const postedMovements: any[] = [];

        for (let i = 0; i < dto.lines.length; i++) {
          const line = dto.lines[i];

          const lineRecord = await tx.stockAdjustmentLine.create({
            data: {
              adjustmentId: adjustment.id,
              companyId,
              lineNumber: i + 1,
              itemId: line.itemId,
              locationId: line.locationId,
              lotId: line.lotId || null,
              fromStatus: line.fromStatus || 'usable',
              toStatus: line.toStatus || null,
              quantity: new Prisma.Decimal(line.quantity),
              unitId: line.unitId,
              unitCost: line.unitCost !== undefined ? new Prisma.Decimal(line.unitCost) : null,
              totalCost: line.unitCost !== undefined ? new Prisma.Decimal(Math.abs(line.quantity) * line.unitCost) : null,
              reason: line.reason || null,
            },
          });
          createdLines.push(lineRecord);

          // If directly posted, execute movements and update balances
          if (!requiresApproval) {
            const mvtType = line.quantity > 0 ? 'inventory_adjustment_pos' : 'inventory_adjustment_neg';

            // Post movement
            const postRes = await this.ledgerService.postMovement(tx, {
              companyId,
              actorId: userId,
              actorName,
              movementType: mvtType,
              itemId: line.itemId,
              warehouseId: dto.warehouseId,
              locationId: line.locationId,
              lotId: line.lotId,
              status: line.fromStatus || 'usable',
              quantityDelta: line.quantity,
              unitId: line.unitId,
              unitCost: line.unitCost,
              totalCost: line.unitCost ? Math.abs(line.quantity) * line.unitCost : null,
              referenceDocType: 'ADJ',
              referenceDocId: adjustment.id,
              referenceDocNumber: adjustmentNumber,
              adjustmentId: adjustment.id,
              adjustmentLineId: lineRecord.id,
              notes: line.reason || `Stock adjustment: ${dto.reasonCode}`,
            });
            postedMovements.push(postRes);

            // If this is a status change adjustment, credit the toStatus
            if (line.toStatus && line.quantity < 0) {
              const transferMvt = await this.ledgerService.postMovement(tx, {
                companyId,
                actorId: userId,
                actorName,
                movementType: 'inventory_adjustment_pos',
                itemId: line.itemId,
                warehouseId: dto.warehouseId,
                locationId: line.locationId,
                lotId: line.lotId,
                status: line.toStatus,
                quantityDelta: Math.abs(line.quantity),
                unitId: line.unitId,
                unitCost: line.unitCost,
                referenceDocType: 'ADJ',
                referenceDocId: adjustment.id,
                referenceDocNumber: adjustmentNumber,
                adjustmentId: adjustment.id,
                notes: `Status change adjustment to ${line.toStatus}`,
              });
              postedMovements.push(transferMvt);
            }
          }
        }

        return {
          adjustment: {
            ...adjustment,
            lines: createdLines,
          },
          postedMovements,
          requiresApproval,
        };
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/inventory/adjustments',
      idempotencyKey,
      dto,
      201,
      result,
      result.adjustment.id,
    );

    return result;
  }

  /**
   * Approves and posts a pending stock adjustment (SoD: approver must not be the requester).
   */
  async approveAdjustment(
    companyId: string,
    approverId: string,
    approverName: string,
    adjustmentId: string,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const adjustment = await tx.stockAdjustment.findUnique({
          where: { id: adjustmentId },
          include: { stockAdjustmentLines: true },
        });

        if (!adjustment || adjustment.companyId !== companyId) {
          throw new NotFoundException(`Adjustment ${adjustmentId} not found`);
        }

        if (adjustment.status !== 'PENDING_APPROVAL') {
          throw new BadRequestException(`Adjustment is in status '${adjustment.status}', cannot approve.`);
        }

        // Enforce SoD maker-checker rule
        if (adjustment.requestedBy === approverId) {
          throw new ForbiddenException(
            'SOD_VIOLATION: Segregation of Duties prohibits self-approving your own stock adjustment.',
          );
        }

        const postedMovements: any[] = [];

        // Apply ledger movements and balance updates
        for (const line of adjustment.stockAdjustmentLines) {
          const qty = Number(line.quantity);
          const mvtType = qty > 0 ? 'inventory_adjustment_pos' : 'inventory_adjustment_neg';

          const postRes = await this.ledgerService.postMovement(tx, {
            companyId,
            actorId: approverId,
            actorName: approverName,
            movementType: mvtType,
            itemId: line.itemId,
            warehouseId: adjustment.warehouseId,
            locationId: line.locationId,
            lotId: line.lotId,
            status: line.fromStatus,
            quantityDelta: qty,
            unitId: line.unitId,
            unitCost: line.unitCost ? Number(line.unitCost) : undefined,
            totalCost: line.totalCost ? Number(line.totalCost) : undefined,
            referenceDocType: 'ADJ',
            referenceDocId: adjustment.id,
            referenceDocNumber: adjustment.adjustmentNumber,
            adjustmentId: adjustment.id,
            adjustmentLineId: line.id,
            notes: line.reason || `Approved adjustment: ${adjustment.reasonCode}`,
          });
          postedMovements.push(postRes);
        }

        // Update adjustment status
        const updated = await tx.stockAdjustment.update({
          where: { id: adjustmentId },
          data: {
            status: 'POSTED',
            approvedBy: approverId,
            approvedAt: new Date(),
            postedBy: approverId,
            postedAt: new Date(),
            updatedAt: new Date(),
          },
        });

        // Update approval request if linked
        if (adjustment.approvalRequestId) {
          await tx.approvalRequest.update({
            where: { id: adjustment.approvalRequestId },
            data: { status: 'Approved' },
          });
          await tx.approvalDecision.create({
            data: {
              requestId: adjustment.approvalRequestId,
              companyId,
              deciderId: approverId,
              decision: 'Approve',
              comment: 'Approved stock adjustment',
            },
          });
        }

        return {
          success: true,
          adjustment: updated,
          postedMovements,
        };
      },
      { timeout: 15000 },
    );
  }
}
