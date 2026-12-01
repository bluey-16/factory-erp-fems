import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface DatabaseCheck {
  status: 'up' | 'down';
  latencyMs?: number;
  /** Fixed, sanitized message — never includes host, port or credentials. */
  message?: string;
}

export interface HealthReport {
  status: 'ok' | 'degraded';
  timestamp: string;
  environment: string;
  version: string;
  uptimeSeconds: number;
  checks: {
    database: DatabaseCheck;
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getReport(): Promise<HealthReport> {
    const database = await this.checkDatabase();

    return {
      status: database.status === 'up' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: this.config.get<string>('env', 'unknown'),
      version: this.config.get<string>('version', '0.0.0'),
      uptimeSeconds: Math.round(process.uptime() * 1000) / 1000,
      checks: { database },
    };
  }

  private async checkDatabase(): Promise<DatabaseCheck> {
    const start = process.hrtime.bigint();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const latencyMs = Number(process.hrtime.bigint() - start) / 1e6;
      return { status: 'up', latencyMs: Math.round(latencyMs * 1000) / 1000 };
    } catch {
      // Deliberately static: driver error messages can embed the connection
      // string (host/port/password), which must never leave the process.
      return { status: 'down', message: 'Database connection failed' };
    }
  }
}
