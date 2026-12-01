import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap/configure-app';
import { PlatformFixtureController } from './fixtures/platform.fixture.controller';

/**
 * Default-deny authentication (NFR-001): the global JwtAuthGuard protects
 * every route unless it is explicitly @Public(). This exercises the guard
 * end-to-end; login/refresh endpoints arrive with phase B1.
 */
describe('Default-deny JWT guard (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PlatformFixtureController],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows @Public() routes without a token', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    await request(app.getHttpServer()).get('/healthz').expect(200);
  });

  it('rejects a protected route without a token (401 envelope)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .expect(401);

    expect(res.body.code).toBe('UNAUTHORIZED');
    expect(res.body.message).toBe('Missing access token');
    expect(res.body.traceId).toBe(res.headers['x-trace-id']);
  });

  it('rejects a malformed token', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);

    expect(res.body.code).toBe('UNAUTHORIZED');
    expect(res.body.message).toBe('Invalid or expired access token');
  });

  it('rejects a non-Bearer authorization scheme', async () => {
    const token = await jwt.signAsync({ sub: 'user-1' });
    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .set('Authorization', `Basic ${token}`)
      .expect(401);
    expect(res.body.message).toBe('Missing access token');
  });

  it('rejects a token signed with a different secret', async () => {
    const foreign = new JwtService({
      secret: 'a-different-secret-value-longer-than-32-chars',
    });
    const token = await foreign.signAsync({ sub: 'user-1' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
    expect(res.body.message).toBe('Invalid or expired access token');
  });

  it('rejects an expired token', async () => {
    const token = await jwt.signAsync({ sub: 'user-1' }, { expiresIn: '-60s' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('accepts a valid token and exposes the verified claims to the handler', async () => {
    const token = await jwt.signAsync({ sub: 'user-42', role: 'admin' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/fixture/private-ping')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body).toEqual({ pong: true, sub: 'user-42' });
  });
});
