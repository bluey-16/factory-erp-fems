import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';

@Injectable()
export class NotificationsService {
  private readonly logger = new StructuredLogger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(params: {
    companyId: string;
    userId: string;
    category: string;
    severity?: 'info' | 'warning' | 'error' | 'critical';
    title: string;
    body: string;
    linkRoute?: string;
  }): Promise<any> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: params.userId } });
    if (!user || user.companyId !== params.companyId) {
      throw new NotFoundException('User not found in company');
    }

    const notification = await this.prisma.notification.create({
      data: {
        companyId: params.companyId,
        userId: params.userId,
        category: params.category,
        severity: params.severity ?? 'info',
        title: params.title,
        body: params.body,
        linkRoute: params.linkRoute,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        companyId: params.companyId,
        module: 'notifications',
        action: 'notification_create',
        objectType: 'Notification',
        objectId: notification.id,
        summary: `Notification created: ${params.title}`,
        actorName: 'system',
        prevHash: null,
        hash: '',
      },
    });

    return { id: notification.id, read: false, createdAt: notification.createdAt };
  }

  async list(userId: string): Promise<any[]> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, body: true, severity: true, readAt: true, createdAt: true, linkRoute: true },
    });
  }

  async markRead(notificationId: string, userId: string): Promise<void> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification || notification.userId !== userId) {
      throw new BadRequestException('Notification not found or not accessible');
    }

    await this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
  }
}