import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CountsService } from '../services/counts.service';
import { CreateStockCountDto, RecordStockCountLinesDto } from '../dto/inventory.dto';

@Controller('counts')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CountsController {
  constructor(private readonly countsService: CountsService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.countsService.listCounts(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.countsService.findCountById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateStockCountDto,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.countsService.createCount(companyId, userId, dto);
  }

  @Post(':id/lines')
  async recordLines(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RecordStockCountLinesDto,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.countsService.recordCountLines(companyId, userId, id, dto);
  }

  @Post(':id/post')
  async postVariance(
    @Req() req: any,
    @Param('id') id: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'Approver';
    return this.countsService.postCountVariance(companyId, userId, actorName, id, idempotencyKey);
  }
}
