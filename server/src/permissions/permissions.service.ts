import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { ListRolesQuery } from '../roles/dto/role.dto';
import { PermissionUpdateDto } from './dto/permission.dto';
import { PermissionScopeUpdateDto } from './dto/permission.dto';

@Injectable()
export class PermissionsService {
  private readonly logger = new StructuredLogger(PermissionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // -----------------------------------------------------------------------\n  // Get all permissions for a company (read-only matrix)\n  // -----------------------------------------------------------------------\n  async listCompanyPermissions(companyId: string): Promise<{ module: string; action: string; name: string }[]> {
  //   const perms = await this.prisma.permission.findMany({
  //     where: { companyId },
  //     select: { module: true, action: true, name: true },
  //   });
  //   return perms;
  // }

  // -----------------------------------------------------------------------\n  // Get permissions granted to a role\n  // -----------------------------------------------------------------------\n  async getRolePermissions(roleId: string): Promise<{ permission: { module: string; action: string }; allowed: boolean; scope?: { scopeType: string; scopeId: string } }[]> {
  //   const role = await this.prisma.role.findUnique({ where: { id: roleId } });
  //   if (!role) {
  //     throw new NotFoundException('Role not found');
  //   }

  //   const rps = await this.prisma.rolePermission.findMany({
  //     where: { roleId },
  //     include: { permission: true, scope: true },
  //   });

  //   return rps.map((rp) => ({
  //     permission: { module: rp.permission.module, action: rp.permission.action },
  //     allowed: rp.allowed,
  //     scope: rp.scope ? { scopeType: rp.scope.scopeType, scopeId: rp.scope.scopeId } : undefined,
  //   }));
  // }

  // -----------------------------------------------------------------------\n  // Grant / revoke a permission for a role\n  // -----------------------------------------------------------------------\n  async setRolePermission(roleId: string, permissionCode: string, allowed: boolean, requesterId: string): Promise<void> {
  //   // Find the permission by its module:action code (e.g. 'user:view').
  //   // In B1 we use compound lookups; callers pass module+action.\n    // For now, resolve the permission id from the code.\n    const [module, action] = permissionCode.split(':');\n    if (!module || !action) {
  //     throw new BadRequestException('Invalid permission code format: use module:action');
  //   }

  //   const permission = await this.prisma.permission.findFirst({ where: { module, action, companyId: (await this.prisma.userAccount.findUnique({ where: { id: requesterId } }))?.companyId ?? '' } });
  //   if (!permission) {
  //     throw new NotFoundException(`Permission ${permissionCode} not found`);
  //   }

  //   const role = await this.prisma.role.findUnique({ where: { id: roleId } });
  //   if (!role || role.companyId !== permission.companyId) {
  //     throw new ForbiddenException('Role and permission must belong to the same company');
  //   }

  //   // Check requester has admin permission.
  //   const requester = await this.prisma.userAccount.findUnique({ where: { id: requesterId } });
  //   if (!requester || requester.status !== 'Active') {
  //     throw new ForbiddenException('Only active admin accounts may grant permissions');
  //   }

  //   await this.prisma.rolePermission.upsert({
  //     where: { roleId_permissionId: { roleId, permissionId: permission.id } },
  //     update: { allowed },
  //     create: { roleId, permissionId: permission.id, allowed },
  //   });

  //   // Audit: permission change
  //   await this.prisma.auditEvent.create({
  //     data: {
  //       companyId: permission.companyId,
  //       actorName: requester.fullName,
  //       action: 'permission_grant',
  //       objectType: 'RolePermission',
  //       objectId: `${roleId}:${permission.id}`,
  //       summary: `Permission ${permissionCode} ${allowed ? 'granted' : 'revoked'}`,
  //     },
  //   });
  // }

  // -----------------------------------------------------------------------\n  // Update permission scope\n  // -----------------------------------------------------------------------\n  // async updatePermissionScope(rolePermissionId: string, scope: PermissionScopeUpdateDto, requesterId: string): Promise<void> { ... }
}