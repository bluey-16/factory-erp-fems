import {
  Controller,
  Get,
  Query,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { AuditService } from './audit.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';

@Controller('audit')
export class AuditController {
  private readonly logger = new StructuredLogger(AuditController.name);

  constructor(
    private readonly auditService: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('audit', 'view')
  @Get()
  async list(@Req() req: any, @Query() query: any) {
    const requesterId = req.user.sub as string;
    const companyId = (await this.prisma.userAccount.findUnique({ where: { id: requesterId } }))?.companyId ?? '';
    return this.auditService.findMany({
      companyId,
      module: query.module,
      action: query.action,
      objectType: query.objectType,
      userId: query.userId,
      correlationId: query.correlationId,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
      page: query.page,
      limit: query.limit,
    });
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('audit', 'view')
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.auditService.findOne(id);
  }
}