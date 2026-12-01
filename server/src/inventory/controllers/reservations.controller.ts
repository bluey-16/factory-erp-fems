import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ReservationsService } from '../services/reservations.service';
import { CreateReservationDto, ReleaseReservationDto } from '../dto/inventory.dto';

@Controller('reservations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.reservationsService.listReservations(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.reservationsService.findReservationById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateReservationDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.reservationsService.createReservation(companyId, userId, dto, idempotencyKey);
  }

  @Post(':id/release')
  async release(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReleaseReservationDto,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    return this.reservationsService.releaseReservation(companyId, userId, id, dto);
  }
}
