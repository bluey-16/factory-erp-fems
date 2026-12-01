import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';

@Injectable()
export class ApprovalsService {
  private readonly logger = new StructuredLogger(ApprovalsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createRequest(params: {
    companyId: string;
    module: string;
    objectType: string;
    objectId: string;
    requesterId: string;
    amount?: number;
    currency?: string;
    title?: string;
    reason?: string;
  }): Promise<Record<string, unknown>> {
    const threshold = await this.prisma.approvalThreshold.findFirst({
      where: {
        companyId: params.companyId,
        module: params.module,
        active: true,
      },
    });

    let requiresApproval = !!threshold;
    let approvedByRoleId: string | null = null;

    if (threshold) {
      if (params.amount !== undefined && params.currency) {
        const minOk = !threshold.minAmount || params.amount >= Number(threshold.minAmount);
        const maxOk = !threshold.maxAmount || params.amount <= Number(threshold.maxAmount);
        const withinRange = minOk && maxOk;
        requiresApproval = withinRange;
        if (threshold.approverRoleId) {
          approvedByRoleId = threshold.approverRoleId;
        }
      } else {
        requiresApproval = true;
      }
    }

    const request = await this.prisma.approvalRequest.create({
      data: {
        companyId: params.companyId,
        module: params.module,
        // Prisma objectType
        objectType: params.objectType,
        objectId: params.objectId,
        requesterId: params.requesterId,
        amount: params.amount,
        currency: params.currency,
        status: requiresApproval ? 'PendingApproval' : 'Approved',
        title: params.title,
        reason: params.reason,
        approvalThresholdId: threshold?.id ?? null,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        companyId: params.companyId,
        module: params.module,
        action: 'approval_request_create',
        objectType: params.objectType,
        objectId: request.id,
        summary: `Approval request created${requiresApproval ? ' (pending approval)' : ''}`,
        reason: params.reason,
        actorName: 'system',
        prevHash: null,
        hash: '',
      } as any,
    });

    return { id: request.id, status: request.status, requiresApproval, approvedByRoleId };
  }

  async findRequest(requestId: string): Promise<Record<string, unknown>> {
    const request = await this.prisma.approvalRequest.findUnique({
      where: { id: requestId },
    });
    if (!request) {
      throw new NotFoundException('Approval request not found');
    }
    return request;
  }
}