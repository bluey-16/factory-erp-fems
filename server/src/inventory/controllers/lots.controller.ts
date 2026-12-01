import { Controller, Get, Post, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { LotService } from '../services/lot.service';
import { CreateLotRestrictionDto, ReleaseLotRestrictionDto } from '../dto/inventory.dto';

@Controller('lots')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LotsController {
  constructor(private readonly lotService: LotService) {}

  @Get()
  async getLots(
    @Req() req: any,
    @Query('itemId') itemId?: string,
    @Query('search') search?: string,
    @Query('expiringWithinDays') expiringWithinDays?: string,
    @Query('expiredOnly') expiredOnly?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.lotService.getLots(companyId, {
      itemId,
      search,
      expiringWithinDays: expiringWithinDays ? parseInt(expiringWithinDays, 10) : undefined,
      expiredOnly: expiredOnly === 'true',
    });
  }

  @Get('fefo')
  async getFefoAllocation(
    @Req() req: any,
    @Query('itemId') itemId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('quantity') quantity: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.lotService.allocateFefo(companyId, itemId, warehouseId, parseFloat(quantity));
  }

  @Post('restrictions')
  async addRestriction(@Req() req: any, @Body() dto: CreateLotRestrictionDto) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.lotService.addRestriction(companyId, userId, dto);
  }

  @Post('restrictions/:id/release')
  async releaseRestriction(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReleaseLotRestrictionDto,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.lotService.releaseRestriction(companyId, userId, id, dto);
  }
}
