import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AdjustmentsService } from '../services/adjustments.service';
import { CreateAdjustmentDto } from '../dto/inventory.dto';

@Controller('inventory/adjustments')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdjustmentsController {
  constructor(private readonly adjustmentsService: AdjustmentsService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.adjustmentsService.listAdjustments(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.adjustmentsService.findAdjustmentById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateAdjustmentDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.adjustmentsService.createAdjustment(companyId, userId, actorName, dto, false, idempotencyKey);
  }

  @Post(':id/approve')
  async approve(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'Approver';
    return this.adjustmentsService.approveAdjustment(companyId, userId, actorName, id);
  }
}
