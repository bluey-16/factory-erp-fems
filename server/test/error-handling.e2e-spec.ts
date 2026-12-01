import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap/configure-app';
import { PlatformFixtureController } from './fixtures/platform.fixture.controller';

/**
 * End-to-end proof of the documented error envelope
 * `{ code, message, details?, traceId }` through the real pipeline:
 * global ValidationPipe -> AllExceptionsFilter -> correlation middleware.
 */
describe('Error handling pipeline (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PlatformFixtureController],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the envelope for unknown routes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/definitely-not-a-route')
      .expect(404);

    expect(res.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Cannot GET /api/v1/definitely-not-a-route',
      traceId: expect.any(String),
    });
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
    expect(res.body).not.toHaveProperty('stack');
  });

  it('returns the envelope for a wrong method on a known path', async () => {
    const res = await request(app.getHttpServer())
      .delete('/api/v1/health')
      .expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
  });

  it('returns 400 VALIDATION_ERROR with details when a required field is missing', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/fixture/echo')
      .send({})
      .expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message).toBe('Validation failed');
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.join(' ')).toContain('name');
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
    expect(res.body).not.toHaveProperty('stack');
  });

  it('rejects properties that are not on the DTO (whitelist + forbid)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/fixture/echo')
      .send({ name: 'ok', rogue: 1 })
      .expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.join(' ')).toContain('rogue');
  });

  it('accepts a valid body with 200', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/fixture/echo')
      .send({ name: 'ok' })
      .expect(200);

    expect(res.body).toEqual({ received: { name: 'ok' } });
  });

  it('maps ConflictException to 409 CONFLICT with the original message', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/conflict')
      .expect(409);

    expect(res.body).toEqual({
      code: 'CONFLICT',
      message: 'duplicate fixture',
      traceId: expect.any(String),
    });
  });

  it('collapses unexpected errors to a generic 500 without stack or internals', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/boom')
      .expect(500);

    expect(res.body.code).toBe('INTERNAL_ERROR');
    expect(res.body.message).toBe('Internal server error');
    expect(res.body).not.toHaveProperty('stack');
    expect(JSON.stringify(res.body)).not.toContain('intentional fixture failure');
    expect(Object.keys(res.body).sort()).toEqual(['code', 'message', 'traceId']);
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
  });
});
