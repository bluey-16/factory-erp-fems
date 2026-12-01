import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route as explicitly public (no bearer token required).
 * Used only for health/infrastructure endpoints in B0 — every other route is
 * protected by the global JwtAuthGuard (default-deny, NFR-001).
 */
export const Public = (): ReturnType<typeof SetMetadata> =>
  SetMetadata(IS_PUBLIC_KEY, true);
