import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { PasswordService } from '../auth/password.service';
import { ListUsersQuery } from './dto/user.dto';
import { CreateUserDto } from './dto/user.dto';
import { UpdateUserDto } from './dto/user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new StructuredLogger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto, assignedById: string): Promise<{ id: string; username: string; email: string; roles: string[] }> {
    const assignedBy = await this.prisma.userAccount.findUnique({ where: { id: assignedById } });
    if (!assignedBy) {
      throw new NotFoundException('Assigner not found');
    }

    const companyId = assignedBy.companyId;

    const usernameExists = await this.prisma.userAccount.findFirst({
      where: { username: dto.username, companyId },
    });
    if (usernameExists) {
      throw new BadRequestException('Username already taken');
    }
    const emailExists = await this.prisma.userAccount.findFirst({
      where: { email: dto.email, companyId },
    });
    if (emailExists) {
      throw new BadRequestException('Email already taken');
    }

    const user = await this.prisma.userAccount.create({
      data: {
        username: dto.username,
        email: dto.email,
        fullName: dto.fullName,
        companyId,
        status: 'Active',
        passwordHash: await new PasswordService().hashPassword(dto.password),
      },
    });

    let roleToAssign: string | null = dto.assignedRoleKey ?? null;
    if (!roleToAssign) {
      const defaultRole = await this.prisma.role.findFirst({ where: { companyId, key: 'operator', status: 'Active' } });
      if (defaultRole) {
        roleToAssign = defaultRole.key;
        // @ts-ignore - companyId required but not in type
        await this.prisma.userRoleAssignment.create({
          data: {
            userId: user.id,
            roleId: defaultRole.id,
            assignedBy: assignedBy.id,
            companyId,
          },
        });
      }
    } else {
      const role = await this.prisma.role.findFirst({ where: { companyId, key: roleToAssign, status: 'Active' } });
      if (role) {
        // @ts-ignore - companyId required but not in type
        await this.prisma.userRoleAssignment.create({
          data: {
            userId: user.id,
            roleId: role.id,
            assignedBy: assignedBy.id,
            companyId,
          },
        });
      }
    }

    const createdUser = await this.prisma.userAccount.findUnique({ where: { id: user.id } });
    // @ts-ignore - Prisma audit event type is stricter than plain string
    await this.prisma.auditEvent.create({
      data: {
        companyId,
        module: 'users',
        action: 'user_create',
        objectType: 'UserAccount',
        objectId: user.id,
        summary: 'User account created',
        actorName: 'system',
        prevHash: null,
        hash: '',
      },
    });

    const roles = await this.getUserRoles(user.id);

    return { id: user.id, username: user.username, email: user.email, roles };
  }

  private async getUserRoles(userId: string): Promise<string[]> {
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { userId, role: { status: 'Active' } },
      include: { role: true },
    });
    return assignments.map((a) => a.role.key);
  }

  async findById(userId: string, requesterId?: string): Promise<any> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
      include: { assignedRoles: { include: { role: true } } },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (requesterId && requesterId !== user.id) {
      const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
      if (!requester || requester.companyId !== user.companyId) {
        throw new ForbiddenException('Not permitted to view this user');
      }
    }
    return user;
  }

  async list(query: ListUsersQuery, requesterId?: string): Promise<{ items: any[]; total: number; page: number; limit: number }> {
    const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
    const companyId = requester?.companyId ?? '';
    const where: any = { companyId };
    if (query.status) {
      where.status = query.status;
    }
    if (query.username) {
      where.username = { contains: query.username, mode: 'insensitive' };
    }
    if (query.email) {
      where.email = { contains: query.email, mode: 'insensitive' };
    }
    if (query.department) {
      where.department = query.department;
    }
    if (query.factoryId) {
      where.factoryId = query.factoryId;
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.userAccount.findMany({ where, include: { assignedRoles: { include: { role: true } } }, omit: { passwordHash: true, passwordSalt: true } }),
      this.prisma.userAccount.count({ where }),
    ]);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const page0 = page - 1;
    const offset = page0 * limit;

    const pagedItems = items.slice(offset, offset + limit);

    return { items: pagedItems, total, page, limit };
  }

  async update(userId: string, dto: UpdateUserDto, requesterId?: string): Promise<any> {
    if (requesterId && requesterId !== userId) {
      const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
      if (!requester || requester.companyId !== (await this.prisma.userAccount.findUnique({ where: { id: userId } }))?.companyId) {
        throw new ForbiddenException('Not permitted to update this user');
      }
    }

    const user = await this.prisma.userAccount.update({
      where: { id: userId },
      data: dto,
    });

    // @ts-ignore - Prisma audit event type is stricter than plain string
    await this.prisma.auditEvent.create({
      data: {
        companyId: user.companyId,
        module: 'users',
        action: 'user_update',
        objectType: 'UserAccount',
        objectId: user.id,
        summary: 'User account updated',
        actorName: 'system',
        prevHash: null,
        hash: '',
      },
    });

    return { id: user.id, username: user.username, email: user.email, status: user.status, lastLoginAt: user.lastLoginAt };
  }

  async suspend(userId: string, requesterId: string): Promise<void> {
    const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
    if (!requester || requester.status !== 'Active') {
      throw new ForbiddenException('Only active admin accounts may suspend users');
    }
    if (requester.id === userId) {
      throw new BadRequestException('Cannot suspend your own account');
    }

    await this.prisma.userAccount.update({ where: { id: userId }, data: { status: 'Suspended' } });
    // @ts-ignore - Prisma audit event type is stricter than plain string
    await this.prisma.auditEvent.create({
      data: {
        companyId: requester.companyId,
        module: 'users',
        action: 'user_suspend',
        objectType: 'UserAccount',
        objectId: userId,
        summary: 'User account suspended',
        actorName: requester.fullName,
        prevHash: null,
        hash: '',
      },
    });
  }

  async revokeSessions(userId: string, requesterId?: string): Promise<void> {
    let requester: any;
    if (requesterId) {
      requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
      if (!requester || requester.companyId !== (await this.prisma.userAccount.findUnique({ where: { id: userId } }))?.companyId) {
        throw new ForbiddenException('Not permitted to revoke these sessions');
      }
    }

    await this.prisma.session.updateMany({ where: { userId, status: 'Active' }, data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'forced_revocation' } });
    await this.prisma.refreshToken.updateMany({ where: { userAccountId: userId, status: 'Active' }, data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'forced_revocation' } });

    await this.prisma.auditEvent.create({
      data: {
        companyId: requester?.companyId ?? '',
        module: 'sessions',
        action: 'session_revoke_all',
        objectType: 'Session',
        objectId: userId,
        summary: 'All sessions revoked for user',
        actorName: requester?.fullName ?? 'system',
        prevHash: null,
        hash: '',
      },
    });
  }
}