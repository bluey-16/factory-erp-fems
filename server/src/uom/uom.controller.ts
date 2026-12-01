import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { UomService } from './uom.service';

@Controller('uom')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UomController {
  constructor(private readonly uomService: UomService) {}

  @Get()
  async findAll(
    @Query('family') family?: string,
    @Query('active') active?: boolean,
  ) {
    return this.uomService.findAll(family, active);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.uomService.findOne(id);
  }
}