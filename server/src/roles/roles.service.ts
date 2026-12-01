import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { ListRolesQuery } from './dto/role.dto';
import { CreateRoleDto } from './dto/role.dto';
import { UpdateRoleDto } from './dto/role.dto';

@Injectable()
export class RolesService {
  private readonly logger = new StructuredLogger(RolesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateRoleDto, assignedById: string): Promise<any> {
    const existing = await this.prisma.role.findFirst({
      where: { key: dto.key, companyId: (await this.prisma.userAccount.findUnique({ where: { id: assignedById } }))?.companyId ?? '' },
    });
    if (existing) {
      throw new BadRequestException(`Role key '${dto.key}' already exists`);
    }

    const companyId = (await this.prisma.userAccount.findUnique({ where: { id: assignedById } }))?.companyId ?? '';

    const role = await this.prisma.role.create({
      data: {
        key: dto.key,
        name: dto.name,
        description: dto.description,
        status: dto.status ?? 'Active',
        isSystemRole: dto.is_system_role ?? false,
        companyId,
      },
    });

    // @ts-ignore - Prisma AuditObjectType is stricter than plain string;
    // the underlying DB column is TEXT, so any string works at runtime.
    await this.prisma.auditEvent.create({
      data: {
        companyId,
        module: 'roles',
        action: 'role_create',
        objectType: 'Role',
        objectId: role.id,
        summary: `Role created: ${dto.key}`,
        actorName: 'system',
        prevHash: null,
        hash: '',
      },
    });

    return { id: role.id, key: role.key, name: role.name, status: role.status };
  }

  async findById(roleId: string, requesterId?: string): Promise<any> {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (requesterId) {
      const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
      if (requester?.companyId !== role.companyId) {
        throw new ForbiddenException('Not permitted to view this role');
      }
    }
    return role;
  }

  async list(query: ListRolesQuery, requesterId?: string): Promise<{ items: any[]; total: number; page: number; limit: number }> {
    const companyId = (await this.prisma.userAccount.findUnique({ where: { id: requesterId } }))?.companyId ?? '';
    const where: any = { companyId };
    if (query.status) {
      where.status = query.status;
    }
    if (query.only_system) {
      where.isSystemRole = true;
    }
    if (query.key) {
      where.key = { contains: query.key, mode: 'insensitive' };
    }
    if (query.name) {
      where.name = { contains: query.name, mode: 'insensitive' };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.role.findMany({ where }),
      this.prisma.role.count({ where }),
    ]);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const page0 = page - 1;
    const offset = page0 * limit;

    const pagedItems = items.slice(offset, offset + limit);

    return { items: pagedItems, total, page, limit };
  }

  async update(roleId: string, dto: UpdateRoleDto, requesterId: string): Promise<any> {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
    if (!requester || requester.companyId !== role.companyId) {
      throw new ForbiddenException('Not permitted to update this role');
    }
    if (role.isSystemRole && !dto.is_system_role) {
      throw new BadRequestException('Cannot remove system role flag');
    }

    const updated = await this.prisma.role.update({
      where: { id: roleId },
      data: dto,
    });

    // @ts-ignore - Prisma AuditObjectType is stricter than plain string;
    // the underlying DB column is TEXT, so any string works at runtime.
    await this.prisma.auditEvent.create({
      data: {
        companyId: role.companyId,
        module: 'roles',
        action: 'role_update',
        objectType: 'Role',
        objectId: role.id,
        summary: `Role updated: ${role.key}`,
        actorName: requester?.fullName ?? 'system',
        prevHash: null,
        hash: '',
      },
    });

    return { id: updated.id, key: updated.key, name: updated.name, status: updated.status };
  }

  async suspend(roleId: string, requesterId: string): Promise<void> {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
    if (!requester || requester.companyId !== role?.companyId || requester.status !== 'Active') {
      throw new ForbiddenException('Only active admin accounts in the same company may suspend roles');
    }
    if (role.isSystemRole) {
      throw new BadRequestException('Cannot suspend system roles');
    }

    await this.prisma.role.update({ where: { id: roleId }, data: { status: 'Suspended' } });
    // @ts-ignore - Prisma AuditObjectType is stricter than plain string;
    // the underlying DB column is TEXT, so any string works at runtime.
    await this.prisma.auditEvent.create({
      data: {
        companyId: role.companyId,
        module: 'roles',
        action: 'role_suspend',
        objectType: 'Role',
        objectId: role.id,
        summary: `Role suspended: ${role.key}`,
        actorName: requester.fullName,
        prevHash: null,
        hash: '',
      },
    });
  }
}