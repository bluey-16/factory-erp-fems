import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { InventoryBalanceService } from '../services/inventory-balance.service';
import { InventoryReportsService } from '../services/reports.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class InventoryController {
  constructor(
    private readonly balanceService: InventoryBalanceService,
    private readonly reportsService: InventoryReportsService,
  ) {}

  @Get('balances')
  async getBalances(
    @Req() req: any,
    @Query('itemId') itemId?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('locationId') locationId?: string,
    @Query('lotId') lotId?: string,
    @Query('search') search?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.balanceService.getPivotedBalances(companyId, {
      itemId,
      warehouseId,
      locationId,
      lotId,
      search,
    });
  }

  @Get('availability')
  async getAvailability(
    @Req() req: any,
    @Query('itemId') itemId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('locationId') locationId?: string,
    @Query('lotId') lotId?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.balanceService.getAvailability(companyId, itemId, warehouseId, locationId, lotId);
  }

  @Get('movements')
  async getMovements(
    @Req() req: any,
    @Query('itemId') itemId?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('movementType') movementType?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getMovementsLedgerReport(companyId, {
      itemId,
      warehouseId,
      movementType,
      startDate,
      endDate,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
  }

  @Get('stock-cards')
  async getStockCard(
    @Req() req: any,
    @Query('itemId') itemId: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.balanceService.getStockCard(companyId, itemId, warehouseId, startDate, endDate);
  }

  @Get('reconcile')
  async reconcileLedger(
    @Req() req: any,
    @Query('itemId') itemId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.balanceService.reconcileLedger(companyId, itemId, warehouseId);
  }
}
