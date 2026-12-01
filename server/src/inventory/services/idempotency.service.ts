import { Injectable, ConflictException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  private hashPayload(body: any): string {
    const serialized = JSON.stringify(body || {}, Object.keys(body || {}).sort());
    return crypto.createHash('sha256').update(serialized).digest('hex');
  }

  async checkOrReplay(
    principalId: string,
    companyId: string,
    method: string,
    route: string,
    idempotencyKey?: string,
    body?: any,
  ): Promise<{ isReplay: boolean; cachedResponse?: any; responseStatus?: number }> {
    if (!idempotencyKey) {
      return { isReplay: false };
    }

    const record = await this.prisma.idempotencyRecord.findFirst({
      where: {
        principalId,
        method,
        route,
        idempotencyKey,
      },
    });

    if (!record) {
      return { isReplay: false };
    }

    const currentHash = this.hashPayload(body);
    if (record.requestHash !== currentHash) {
      throw new ConflictException(
        'IDEMPOTENCY_KEY_REUSE: The same idempotency key was previously used with a different request payload.',
      );
    }

    return {
      isReplay: true,
      cachedResponse: record.responseBody,
      responseStatus: record.responseStatus,
    };
  }

  async saveResponse(
    principalId: string,
    companyId: string,
    method: string,
    route: string,
    idempotencyKey?: string,
    body?: any,
    status: number = 200,
    responseBody?: any,
    resourceId?: string,
    txClient?: any,
  ): Promise<void> {
    if (!idempotencyKey) return;

    const client = txClient || this.prisma;
    const requestHash = this.hashPayload(body);

    await client.idempotencyRecord.upsert({
      where: {
        principalId_method_route_idempotencyKey: {
          principalId,
          method,
          route,
          idempotencyKey,
        },
      },
      update: {
        responseStatus: status,
        responseBody,
        resourceId: resourceId || null,
      },
      create: {
        principalId,
        companyId,
        method,
        route,
        idempotencyKey,
        requestHash,
        responseStatus: status,
        responseBody,
        resourceId: resourceId || null,
      },
    }).catch(() => {
      // Ignore conflict on duplicate save
    });
  }
}
