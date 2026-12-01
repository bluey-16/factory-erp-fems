import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { PurchaseOrdersService } from '../services/purchase-orders.service';
import { CreatePurchaseOrderDto } from '../dto/inventory.dto';

@Controller('purchase-orders')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PurchaseOrdersController {
  constructor(private readonly poService: PurchaseOrdersService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
    @Query('status') status?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.poService.listPurchaseOrders(companyId, parseInt(page, 10), parseInt(limit, 10), status);
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.poService.findPoById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreatePurchaseOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.poService.createPurchaseOrder(companyId, userId, dto, idempotencyKey);
  }

  @Post(':id/cancel')
  async cancel(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.poService.cancelPurchaseOrder(companyId, userId, id);
  }
}
