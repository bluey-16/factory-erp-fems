import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Param,
  Ip,
  Req,
  Query,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { SessionsService } from './sessions.service';

@Controller('sessions')
export class SessionsController {
  private readonly logger = new StructuredLogger(SessionsController.name);

  constructor(private readonly sessionsService: SessionsService) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('session', 'view')
  @Get()
  async list(@Req() req: any, @Query() query: any) {
    const userId = req.user.sub as string;
    return this.sessionsService.list(userId);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('session', 'revoke')
  @Post(':id/revoke')
  async revoke(@Param('id') sessionId: string, @Req() req: any) {
    const userId = req.user.sub as string;
    await this.sessionsService.revoke(userId, sessionId);
    return { message: 'Session revoked' };
  }
}