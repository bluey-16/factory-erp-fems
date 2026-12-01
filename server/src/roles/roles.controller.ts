import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { RolesService } from './roles.service';
import { ListRolesQuery } from './dto/role.dto';
import { CreateRoleDto } from './dto/role.dto';
import { UpdateRoleDto } from './dto/role.dto';

@Controller('roles')
export class RolesController {
  private readonly logger = new StructuredLogger(RolesController.name);

  constructor(
    private readonly rolesService: RolesService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('role', 'view')
  @Get()
  async list(@Query() query: ListRolesQuery, @Req() req: any) {
    const requesterId = req.user.sub as string;
    const result = await this.rolesService.list(query, requesterId);
    return result;
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('role', 'view')
  @Get(':id')
  async findById(@Param('id') roleId: string, @Req() req: any) {
    const requesterId = req.user.sub as string;
    const role = await this.rolesService.findById(roleId, requesterId);
    return { id: role.id, key: role.key, name: role.name, description: role.description, status: role.status, isSystemRole: role.isSystemRole };
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('role', 'create')
  @Post()
  async create(@Body() dto: CreateRoleDto, @Req() req: any) {
    const assignedById = req.user.sub as string;
    return this.rolesService.create(dto, assignedById);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('role', 'update')
  @Post(':id')
  async update(@Param('id') roleId: string, @Body() dto: UpdateRoleDto, @Req() req: any) {
    const requesterId = req.user.sub as string;
    return this.rolesService.update(roleId, dto, requesterId);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('role', 'suspend')
  @Post(':id/suspend')
  async suspend(@Param('id') roleId: string, @Req() req: any) {
    const requesterId = req.user.sub as string;
    await this.rolesService.suspend(roleId, requesterId);
    return { message: 'Role suspended' };
  }
}