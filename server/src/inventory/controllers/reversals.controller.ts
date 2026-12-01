import { Controller, Post, Body, Param, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ReversalsService } from '../services/reversals.service';
import { ReverseMovementDto } from '../dto/inventory.dto';

@Controller('movements')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReversalsController {
  constructor(private readonly reversalsService: ReversalsService) {}

  @Post(':id/reversal')
  async reverse(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReverseMovementDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.reversalsService.reverseMovement(companyId, userId, actorName, id, dto, idempotencyKey);
  }
}
