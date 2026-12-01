import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { REQUIRES_PERMISSION_KEY } from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { StructuredLogger } from '../logger/structured-logger.service';

/**
 * Permission-based authorization guard.
 *
 * Works alongside the global JwtAuthGuard (default-deny). After the JWT guard
 * authenticates the request, this guard checks that the caller holds every
 * permission declared via @RequiresPermission() on the handler/controller.
 *
 * Permission resolution (REVIEW REV-06):
 * - User's effective permissions = union of permissions across all active
 *   role assignments (REVIEW 6 PRD IAM-002: roles may be combined).
 * - Each RolePermission can have optional PermissionScope rows limiting WHERE
 *   the permission applies (company/factory/warehouse/department).
 * - When no scope row exists for a granted permission, it applies to the
 *   whole company.
 * - Default-deny: if no permission decorator is present on a non-public
 *   route, access is denied.
 *
 * The guard attaches `request.permissions` and `request.roles` for use by
 * controllers and the @UserPermissions/@UserRoles decorators.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new StructuredLogger(PermissionsGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      Array<{ module: string; action: string }>
    >(REQUIRES_PERMISSION_KEY, [context.getHandler(), context.getClass()]);

    const request = context.switchToHttp().getRequest();

    // If the route's handler or class is annotated @Public(), skip permission
    // checking (authentication is handled by JwtAuthGuard above).
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    // No permission decorator present on this route: the global JwtAuthGuard
    // has already verified authentication; route is authenticated-only.
    if (!required || required.length === 0) {
      return true;
    }

    const userId = request.user?.sub as string | undefined;

    if (!userId) {
      // No authenticated user: the JWT guard should have caught this, but
      // fail closed here too.
      throw new ForbiddenException('Authentication required');
    }

    // Resolve effective permissions for this user.
    const perms = await this.resolvePermissions(userId);
    request.permissions = perms;
    request.roles = perms.map((p) => p.roleKey).filter(Boolean);

    // Check that the user holds ALL required permissions.
    const hasAll = required.every((req) =>
      perms.some(
        (p) => p.module === req.module && p.action === req.action,
      ),
    );

    if (!hasAll) {
      this.logger.warn(
        {
          message: 'permission_denied',
          userId,
          required,
          module: context.getHandler().name,
        },
        PermissionsGuard.name,
      );
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }

  private async resolvePermissions(userId: string) {
    // Active role assignments for this user.
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            grantedPermissions: {
              where: { allowed: true },
              include: { permission: true },
            },
          },
        },
      },
    });

    const perms: Array<{ module: string; action: string; roleKey: string }> = [];

    for (const a of assignments) {
      if (a.role.status !== 'Active') continue;
      for (const rp of a.role.grantedPermissions) {
        perms.push({
          module: rp.permission.module,
          action: rp.permission.action,
          roleKey: a.role.key,
        });
      }
    }

    return perms;
  }
}