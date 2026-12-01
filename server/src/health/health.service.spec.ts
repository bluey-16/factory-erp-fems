import { ConfigService } from '@nestjs/config';
import { HealthService } from './health.service';
import { PrismaService } from '../prisma/prisma.service';

type PrismaMock = Pick<PrismaService, '$queryRaw'>;

function buildService(prismaMock: PrismaMock, environment = 'test'): HealthService {
  const config = {
    get: jest.fn((key: string, fallback?: unknown) => {
      if (key === 'env') return environment;
      if (key === 'version') return '0.1.0-test';
      return fallback;
    }),
  } as unknown as ConfigService;
  return new HealthService(prismaMock as unknown as PrismaService, config);
}

describe('HealthService', () => {
  it('reports status ok with the database up and latency measured', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as PrismaMock;

    const report = await buildService(prisma).getReport();

    expect(report.status).toBe('ok');
    expect(report.checks.database.status).toBe('up');
    expect(report.checks.database.latencyMs).toBeGreaterThanOrEqual(0);
    expect(report.environment).toBe('test');
    expect(report.version).toBe('0.1.0-test');
    expect(report.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(report.timestamp))).toBe(false);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('reports status degraded with a fixed, sanitized message when the query fails', async () => {
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockRejectedValue(
          new Error(
            "Can't reach database server at `127.0.0.1:5433` (password=hunter2)",
          ),
        ),
    } as unknown as PrismaMock;

    const report = await buildService(prisma).getReport();

    expect(report.status).toBe('degraded');
    expect(report.checks.database).toEqual({
      status: 'down',
      message: 'Database connection failed',
    });

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('hunter2');
    expect(serialized).not.toContain('5433');
    expect(serialized).not.toContain('postgresql://');
  });
});
