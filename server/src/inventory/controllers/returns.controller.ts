import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { MaterialReturnsService } from '../services/material-returns.service';
import { CreateMaterialReturnDto } from '../dto/inventory.dto';

@Controller('inventory/returns')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReturnsController {
  constructor(private readonly returnsService: MaterialReturnsService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.returnsService.listReturns(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.returnsService.findReturnById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateMaterialReturnDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.returnsService.createReturn(companyId, userId, actorName, dto, idempotencyKey);
  }
}
