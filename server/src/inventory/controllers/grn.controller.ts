import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { GrnService } from '../services/grn.service';
import { CreateGrnDto, InspectGrnDto } from '../dto/inventory.dto';

@Controller('grns')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class GrnController {
  constructor(private readonly grnService: GrnService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.grnService.listGrns(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.grnService.findGrnById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateGrnDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.grnService.createGrn(companyId, userId, actorName, dto, idempotencyKey);
  }

  @Post(':id/inspect')
  async inspect(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: InspectGrnDto,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'QC Inspector';
    return this.grnService.inspectGrn(companyId, userId, actorName, id, dto);
  }
}
