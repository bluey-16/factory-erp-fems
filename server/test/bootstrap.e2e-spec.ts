import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Platform bootstrap (e2e)', () => {
  let app: INestApplication;
  let connectSpy: jest.SpyInstance;
  let disconnectSpy: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    const prisma = app.get(PrismaService);
    connectSpy = jest.spyOn(prisma, '$connect');
    disconnectSpy = jest.spyOn(prisma, '$disconnect');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    // Graceful shutdown must disconnect the database (main.ts wires the same
    // lifecycle through enableShutdownHooks).
    expect(disconnectSpy).toHaveBeenCalled();
  });

  it('connects to PostgreSQL during startup', () => {
    expect(connectSpy).toHaveBeenCalled();
  });

  it('serves GET /api/v1/health with 200 and the database up', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.body).toMatchObject({
      status: 'ok',
      environment: 'test',
      checks: { database: { status: 'up' } },
    });
    expect(typeof res.body.version).toBe('string');
    expect(res.body.version.length).toBeGreaterThan(0);
    expect(res.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);

    // The health payload must never expose secrets or connection strings.
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('postgresql://');
    expect(serialized).not.toContain('FactoryErpLocal2026');
    expect(serialized).not.toContain(process.env.JWT_SECRET as string);
  });

  it('serves the /healthz alias outside the global prefix', async () => {
    const res = await request(app.getHttpServer()).get('/healthz').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('returns the error envelope for the un-prefixed /health path', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(404);

    expect(res.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Cannot GET /health',
      traceId: expect.any(String),
    });
    expect(res.headers['x-trace-id']).toBeDefined();
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
  });

  it('echoes a valid incoming correlation id and mints a fresh one otherwise', async () => {
    const echoed = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Trace-Id', 'client-supplied-trace-01')
      .expect(200);
    expect(echoed.headers['x-trace-id']).toBe('client-supplied-trace-01');

    const generated = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Trace-Id', 'bad trace!')
      .expect(200);
    expect(generated.headers['x-trace-id']).not.toBe('bad trace!');
    expect(generated.headers['x-trace-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('applies the CORS allow-list for the SPA dev origin', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('reports the package version in the health payload', async () => {
    const pkg = JSON.parse(
      readFileSync(resolve(__dirname, '..', 'package.json'), 'utf8'),
    ) as { version: string };
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.version).toBe(pkg.version);
  });
});
