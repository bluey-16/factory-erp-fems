import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Param,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApprovalsService } from './approvals.service';

interface AuthenticatedRequest extends Request {
  user?: { sub: string };
}

@Controller('approvals')
export class ApprovalsController {
  private readonly logger = new StructuredLogger(ApprovalsController.name);

  constructor(
    private readonly approvalsService: ApprovalsService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('approval', 'create')
  @Post()
  async createRequest(@Body() body: Record<string, unknown>, @Req() req: AuthenticatedRequest) {
    const requesterId = req.user?.sub as string;
    const companyId = (await this.prisma.userAccount.findUnique({ where: { id: requesterId } }))?.companyId ?? '';
    return this.approvalsService.createRequest({
      companyId,
      module: String(body.module),
      objectType: String(body.objectType),
      objectId: String(body.objectId),
      requesterId,
      amount: body.amount as number | undefined,
      currency: body.currency as string | undefined,
      title: body.title as string | undefined,
      reason: body.reason as string | undefined,
    });
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('approval', 'view')
  @Get(':id')
  async findRequest(@Param('id') requestId: string) {
    return this.approvalsService.findRequest(requestId);
  }
}