import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap/configure-app';

/**
 * Boots the full application against an unreachable database port and proves
 * the platform degrades instead of crashing: health endpoints answer 503 with
 * a sanitized report while every other route keeps working (B0 DoD: health
 * reports the appropriate status when the DB is down).
 */
describe('Health with the database unreachable (e2e)', () => {
  let app: INestApplication;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeAll(async () => {
    process.env.DATABASE_URL =
      'postgresql://postgres:testpassword@127.0.0.1:59999/factory_erp_dev?schema=public';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it('returns 503 with a degraded report on /api/v1/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(503);

    expect(res.body.status).toBe('degraded');
    expect(res.body.checks.database).toEqual({
      status: 'down',
      message: 'Database connection failed',
    });

    // Sanitized: no host, port, credentials or driver internals escape.
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('59999');
    expect(serialized).not.toContain('testpassword');
    expect(serialized).not.toContain('postgresql://');
    expect(serialized).not.toContain('ECONNREFUSED');
  });

  it('returns 503 on the /healthz alias as well', async () => {
    const res = await request(app.getHttpServer()).get('/healthz').expect(503);
    expect(res.body.status).toBe('degraded');
  });

  it('keeps serving other routes while the database is down', async () => {
    // The process must stay up: an unknown route still yields the standard
    // 404 envelope rather than a crashed/empty server.
    const res = await request(app.getHttpServer())
      .get('/api/v1/no-such-route')
      .expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
  });
});
