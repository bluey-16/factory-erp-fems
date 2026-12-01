import { Controller, Get, Post, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { MaterialIssuesService } from '../services/material-issues.service';
import { CreateMaterialIssueDto } from '../dto/inventory.dto';

@Controller('inventory/issues')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class IssuesController {
  constructor(private readonly issuesService: MaterialIssuesService) {}

  @Get()
  async list(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId = req.user.companyId || '1';
    return this.issuesService.listIssues(companyId, parseInt(page, 10), parseInt(limit, 10));
  }

  @Get(':id')
  async findById(@Req() req: any, @Param('id') id: string) {
    const companyId = req.user.companyId || '1';
    return this.issuesService.findIssueById(companyId, id);
  }

  @Post()
  async create(
    @Req() req: any,
    @Body() dto: CreateMaterialIssueDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const companyId = req.user.companyId || '1';
    const userId = req.user.sub;
    const actorName = req.user.fullName || req.user.username || 'System User';
    return this.issuesService.createIssue(companyId, userId, actorName, dto, idempotencyKey);
  }
}
