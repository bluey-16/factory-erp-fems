import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { CreatePurchaseOrderDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class PurchaseOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async listPurchaseOrders(companyId: string, page = 1, limit = 50, status?: string) {
    const where: any = { companyid: companyId };
    if (status) where.status = status;

    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.purchase_orders.count({ where }),
      this.prisma.purchase_orders.findMany({
        where,
        include: {
          suppliers: true,
          warehouses: true,
          purchase_order_lines: {
            include: {
              items: true,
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

  async findPoById(companyId: string, id: string) {
    const po = await this.prisma.purchase_orders.findUnique({
      where: { id },
      include: {
        suppliers: true,
        warehouses: true,
        purchase_order_lines: {
          include: {
            items: true,
            unit_of_measures: true,
          },
        },
      },
    });
    if (!po || po.companyid !== companyId) {
      throw new NotFoundException(`Purchase Order ${id} not found`);
    }
    return po;
  }

  async createPurchaseOrder(
    companyId: string,
    userId: string,
    dto: CreatePurchaseOrderDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/purchase-orders',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(async (tx) => {
      const [supplier, warehouse] = await Promise.all([
        tx.supplier.findUnique({ where: { id: dto.supplierId } }),
        tx.warehouse.findUnique({ where: { id: dto.warehouseId } }),
      ]);

      if (!supplier || supplier.companyid !== companyId) {
        throw new NotFoundException(`Supplier ${dto.supplierId} not found`);
      }
      if (!warehouse || warehouse.companyid !== companyId) {
        throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);
      }

      const poNumber = await this.sequenceService.getNextNumber(companyId, 'PO', undefined, tx);

      let totalAmount = 0;
      for (const line of dto.lines) {
        if (line.unitPrice) {
          totalAmount += line.orderedQuantity * line.unitPrice;
        }
      }

      const po = await tx.purchase_orders.create({
        data: {
          companyid: companyId,
          ponumber: poNumber,
          supplierid: dto.supplierId,
          warehouseid: dto.warehouseId,
          expecteddeliverydate: dto.expectedDeliveryDate ? new Date(dto.expectedDeliveryDate) : null,
          status: 'APPROVED',
          currency: 'ETB',
          totalamount: totalAmount > 0 ? new Prisma.Decimal(totalAmount) : null,
          overreceipttolerance: new Prisma.Decimal(dto.overReceiptTolerance ?? 5.0),
          approvedby: userId,
          approvedat: new Date(),
          idempotencykey: idempotencyKey || null,
          notes: dto.notes || null,
        },
      });

      const lines: any[] = [];
      for (let i = 0; i < dto.lines.length; i++) {
        const line = dto.lines[i];
        const linePrice = line.unitPrice ? line.orderedQuantity * line.unitPrice : null;

        const createdLine = await tx.purchase_order_lines.create({
          data: {
            purchaseorderid: po.id,
            companyid: companyId,
            linenumber: i + 1,
            itemid: line.itemId,
            orderedquantity: new Prisma.Decimal(line.orderedQuantity),
            receivedquantity: new Prisma.Decimal(0),
            unitprice: line.unitPrice !== undefined ? new Prisma.Decimal(line.unitPrice) : null,
            totalprice: linePrice !== null ? new Prisma.Decimal(linePrice) : null,
            unitid: line.unitId,
          },
        });
        lines.push(createdLine);
      }

      return {
        ...po,
        lines,
      };
    });

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/purchase-orders',
      idempotencyKey,
      dto,
      201,
      result,
      result.id,
    );

    return result;
  }

  async cancelPurchaseOrder(companyId: string, userId: string, id: string) {
    const po = await this.prisma.purchase_orders.findUnique({
      where: { id },
      include: { purchase_order_lines: true },
    });

    if (!po || po.companyid !== companyId) {
      throw new NotFoundException(`Purchase Order ${id} not found`);
    }

    const hasReceipts = po.purchase_order_lines.some((l) => Number(l.receivedquantity) > 0);
    if (hasReceipts) {
      throw new BadRequestException('Cannot cancel Purchase Order with recorded goods receipts.');
    }

    return this.prisma.purchase_orders.update({
      where: { id },
      data: { status: 'CANCELLED', updated_at: new Date() },
    });
  }
}
