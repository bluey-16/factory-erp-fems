import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { FgReceiptsService } from '../services/fg-receipts.service';
import { CreateFgReceiptDto } from '../dto/inventory.dto';

@Controller('inventory/fg-receipts')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FgReceiptsController {
  constructor(private readonly fgReceiptsService: FgReceiptsService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.fgReceiptsService.listFgReceipts(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.fgReceiptsService.findFgReceiptById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateFgReceiptDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.fgReceiptsService.createFgReceipt(companyId, userId, actorName, dto, idempotencyKey);
  }
}
