import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Reads the package version at runtime. Works from both `src/config` (tests)
 * and `dist/config` (production) because the relative depth is identical.
 */
function readPackageVersion(): string {
  try {
    const raw = readFileSync(resolve(__dirname, '..', '..', 'package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * Typed application configuration assembled from validated environment
 * variables (see env.validation.ts). No secrets are logged anywhere this
 * object is consumed.
 */
export const configuration = (): {
  env: string;
  port: number;
  version: string;
  cors: { origins: string[] };
  jwt: { secret: string; expiresIn: string };
  database: { url: string };
  logLevel: string;
} => ({
  env: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3001),
  version: readPackageVersion(),
  cors: {
    origins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? '',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
  },
  database: {
    url: process.env.DATABASE_URL ?? '',
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
});
