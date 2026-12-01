import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  private readonly logger = new StructuredLogger(NotificationsController.name);

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('notification', 'create')
  @Post()
  async create(@Body() body: any, @Req() req: any) {
    const userId = req.user.sub as string;
    const companyId = (await this.prisma.userAccount.findUnique({ where: { id: userId } }))?.companyId ?? '';
    return this.notificationsService.create({
      companyId,
      userId,
      category: body.category,
      severity: body.severity,
      title: body.title,
      body: body.body,
      linkRoute: body.linkRoute,
    });
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('notification', 'view')
  @Get()
  async list(@Req() req: any) {
    const userId = req.user.sub as string;
    return this.notificationsService.list(userId);
  }
}