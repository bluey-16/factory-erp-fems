import {
  Controller,
  Get,
  Body,
  UseGuards,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission, UserPermissions, UserRoles } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { PermissionsService } from './permissions.service';

@Controller('permissions')
export class PermissionsController {
  private readonly logger = new StructuredLogger(PermissionsController.name);

  constructor(private readonly permissionsService: PermissionsService) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('permission', 'view')
  @Get()
  async list() {
    // TODO: resolve companyId from request user
    return [];
  }
}