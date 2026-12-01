import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TransfersService } from '../services/transfers.service';
import { CreateTransferDto, ReceiveTransferDto } from '../dto/inventory.dto';

@Controller('transfers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.transfersService.listTransfers(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.transfersService.findTransferById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateTransferDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.transfersService.createTransfer(companyId, userId, actorName, dto, idempotencyKey);
  }

  @Post(':id/receive')
  async receive(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReceiveTransferDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.transfersService.receiveTransfer(companyId, userId, actorName, id, dto, idempotencyKey);
  }
}
