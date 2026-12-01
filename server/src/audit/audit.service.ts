import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';

@Injectable()
export class AuditService {
  private readonly logger = new StructuredLogger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findMany(params: {
    companyId?: string;
    userId?: string;
    module?: string;
    action?: string;
    objectType?: string;
    objectId?: string;
    correlationId?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }): Promise<{ items: any[]; total: number; page: number; limit: number }> {
    const where: any = {};
    if (params.companyId) {
      where.companyId = params.companyId;
    }
    if (params.userId) {
      where.user_id = params.userId;
    }
    if (params.module) {
      where.module = params.module;
    }
    if (params.action) {
      where.action = params.action;
    }
    if (params.objectType) {
      where.objectType = params.objectType;
    }
    if (params.objectId) {
      where.objectId = params.objectId;
    }
    if (params.correlationId) {
      where.correlationId = params.correlationId;
    }
    if (params.startDate || params.endDate) {
      where.occurred_at = {};
      if (params.startDate) {
        where.occurred_at.gte = params.startDate;
      }
      if (params.endDate) {
        where.occurred_at.lte = params.endDate;
      }
    }

    const page = params.page ?? 1;
    const limit = params.limit ?? 50;
    const page0 = page - 1;
    const offset = page0 * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditEvent.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        select: {
          id: true,
          occurredAt: true,
          userId: true,
          actorName: true,
          sessionId: true,
          correlationId: true,
          ipAddress: true,
          module: true,
          action: true,
          objectType: true,
          objectId: true,
          objectCode: true,
          summary: true,
          details: true,
          reason: true,
          prevHash: true,
          hash: true,
          createdAt: true,
        },
        take: limit,
        skip: offset,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async findOne(id: string): Promise<any> {
    const event = await this.prisma.auditEvent.findUnique({
      where: { id },
      select: {
        id: true,
        occurredAt: true,
        userId: true,
        actorName: true,
        sessionId: true,
        correlationId: true,
        ipAddress: true,
        module: true,
        action: true,
        objectType: true,
        objectId: true,
        objectCode: true,
        summary: true,
        details: true,
        reason: true,
        prevHash: true,
        hash: true,
        createdAt: true,
      },
    });
    if (!event) {
      throw new NotFoundException('Audit event not found');
    }
    return event;
  }
}