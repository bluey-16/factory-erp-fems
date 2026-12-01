import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';

@Injectable()
export class SessionsService {
  private readonly logger = new StructuredLogger(SessionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<any[]> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.session.findMany({
      where: { userId },
      orderBy: { issuedAt: 'desc' },
      select: {
        id: true,
        issuedAt: true,
        expiresAt: true,
        status: true,
        ipAddress: true,
        device: true,
      },
    });
  }

  async revoke(userId: string, sessionId: string): Promise<void> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    if (session.userId !== userId) {
      throw new BadRequestException('Session does not belong to this user');
    }

    await this.prisma.session.update({
      where: { id: sessionId },
      data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'session_revoked' },
    });

    // Audit: session revocation
    await this.prisma.auditEvent.create({
      data: {
        companyId: user.companyId,
        module: 'sessions',
        action: 'session_revoke',
        objectType: 'Session',
        objectId: sessionId,
        summary: 'Session revoked',
        actorName: user.fullName,
        prevHash: null,
        hash: '',
      },
    });
  }
}