import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

export const REQUIRES_PERMISSION_KEY = 'requiresPermission';

/**
 * Requires the caller to hold the given (module, action) permission.
 * Combined with the global default-deny JwtAuthGuard, this enforces
 * server-side authorization on every protected route (REVIEW REV-06;
 * PRD NFR-001, IAM-002/003).
 *
 * Usage:
 *   @RequiresPermission('user', 'view')
 *   @Get('users')
 *   listUsers() { ... }
 *
 * Multiple permissions can be required; the caller must hold ALL of them.
 */
export const RequiresPermission = (
  module: string,
  action: string,
): ReturnType<typeof SetMetadata> =>
  SetMetadata(REQUIRES_PERMISSION_KEY, [{ module, action }]);

/**
 * Multiple permissions: caller must hold ALL of them.
 */
export const RequiresPermissions = (
  perms: Array<{ module: string; action: string }>,
): ReturnType<typeof SetMetadata> =>
  SetMetadata(REQUIRES_PERMISSION_KEY, perms);

/**
 * Extracts the authenticated user's permissions from the request.
 * Populated by PermissionsGuard.
 */
export const UserPermissions = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.permissions ?? [];
  },
);

/**
 * Extracts the authenticated user's roles from the request.
 */
export const UserRoles = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.roles ?? [];
  },
);
