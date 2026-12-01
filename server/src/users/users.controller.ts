import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Param,
  Query,
  Ip,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequiresPermission } from '../common/decorators/permissions.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { ListUsersQuery } from './dto/user.dto';
import { CreateUserDto } from './dto/user.dto';
import { UpdateUserDto } from './dto/user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  private readonly logger = new StructuredLogger(UsersController.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('user', 'view')
  @Get()
  async list(@Query() query: ListUsersQuery, @Req() req: any) {
    const requesterId = req.user.sub as string;
    const result = await this.usersService.list(query, requesterId);
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findById(@Param('id') userId: string, @Req() req: any) {
    const requesterId = req.user.sub as string;
    const user = await this.usersService.findById(userId, requesterId);
    return { id: user.id, username: user.username, email: user.email, fullName: user.fullName, status: user.status, lastLoginAt: user.lastLoginAt };
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('user', 'create')
  @Post()
  async create(@Body() dto: CreateUserDto, @Req() req: any) {
    const assignedById = req.user.sub as string;
    return this.usersService.create(dto, assignedById);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('user', 'update')
  @Post(':id')
  async update(@Param('id') userId: string, @Body() dto: UpdateUserDto, @Req() req: any) {
    const requesterId = req.user.sub as string;
    return this.usersService.update(userId, dto, requesterId);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiresPermission('user', 'suspend')
  @Post(':id/suspend')
  async suspend(@Param('id') userId: string, @Req() req: any) {
    const requesterId = req.user.sub as string;
    await this.usersService.suspend(userId, requesterId);
    return { message: 'User suspended' };
  }
}