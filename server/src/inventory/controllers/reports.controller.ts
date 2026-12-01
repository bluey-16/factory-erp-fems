import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { InventoryReportsService } from '../services/reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly reportsService: InventoryReportsService) {}

  @Get('stock-balance')
  async getStockBalance(@Req() req: any, @Query() query: any) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getStockBalanceReport(companyId, query);
  }

  @Get('stock-by-warehouse')
  async getStockByWarehouse(@Req() req: any) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getStockByWarehouseReport(companyId);
  }

  @Get('stock-by-location')
  async getStockByLocation(@Req() req: any, @Query('warehouseId') warehouseId?: string) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getStockByLocationReport(companyId, warehouseId);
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

  @Get('receiving')
  async getReceiving(
    @Req() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getReceivingRegisterReport(companyId, startDate, endDate);
  }

  @Get('issues-returns')
  async getIssuesAndReturns(
    @Req() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getIssuesAndReturnsReport(companyId, startDate, endDate);
  }

  @Get('transfers')
  async getTransfers(@Req() req: any) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getTransferRegisterReport(companyId);
  }

  @Get('adjustments')
  async getAdjustments(@Req() req: any) {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getAdjustmentRegisterReport(companyId);
  }

  @Get('expiry')
  async getExpiry(@Req() req: any, @Query('days') days = '60') {
    const companyId = req.user.companyId || '1';
    return this.reportsService.getExpiryReport(companyId, parseInt(days, 10));
  }
}
