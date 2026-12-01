import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap/configure-app';
import { PlatformFixtureController } from './fixtures/platform.fixture.controller';

interface LogLine {
  timestamp?: string;
  level?: string;
  message?: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  correlationId?: string;
  traceId?: string;
  code?: string;
  error?: string;
}

/**
 * Structured logging (NFR-006): one JSON line per request with timestamp,
 * severity, method, path, status, duration and correlation id — and no
 * secrets anywhere in the stream.
 */
describe('Structured logging (e2e)', () => {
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

  function captureStdout(): { stop: () => string[] } {
    const chunks: string[] = [];
    const spy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(((chunk: string | Uint8Array) => {
        chunks.push(String(chunk));
        return true;
      }) as never);
    return {
      stop: () => {
        spy.mockRestore();
        return chunks;
      },
    };
  }

  function parseLines(chunks: string[]): LogLine[] {
    return chunks
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.startsWith('{'))
      .flatMap((chunk) => {
        try {
          return [JSON.parse(chunk) as LogLine];
        } catch {
          return [];
        }
      });
  }

  it('emits exactly one http_request line per request', async () => {
    const capture = captureStdout();
    let chunks: string[] = [];
    try {
      await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('X-Trace-Id', 'logging-trace-0001')
        .expect(200);
    } finally {
      chunks = capture.stop();
    }

    const requestLines = parseLines(chunks).filter(
      (entry) => entry.message === 'http_request',
    );
    expect(requestLines).toHaveLength(1);
    expect(requestLines[0].correlationId).toBe('logging-trace-0001');
  });

  it('records request fields and correlation id for successful requests', async () => {
    const capture = captureStdout();
    let chunks: string[] = [];
    try {
      await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('X-Trace-Id', 'logging-trace-0002')
        .expect(200);
    } finally {
      chunks = capture.stop();
    }

    const line = parseLines(chunks).find(
      (entry) => entry.message === 'http_request' && entry.correlationId === 'logging-trace-0002',
    );

    expect(line).toBeDefined();
    expect(line).toMatchObject({
      level: 'info',
      method: 'GET',
      path: '/api/v1/health',
      status: 200,
    });
    expect(typeof line?.durationMs).toBe('number');
    expect(line?.durationMs as number).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(line?.timestamp as string))).toBe(false);
  });

  it('records failed requests with the trace id and server-side detail', async () => {
    const capture = captureStdout();
    let chunks: string[] = [];
    try {
      await request(app.getHttpServer())
        .get('/api/v1/fixture/boom')
        .set('X-Trace-Id', 'logging-trace-0003')
        .expect(500);
    } finally {
      chunks = capture.stop();
    }

    const line = parseLines(chunks).find(
      (entry) => entry.message === 'request_failed' && entry.traceId === 'logging-trace-0003',
    );

    expect(line).toBeDefined();
    expect(line).toMatchObject({
      level: 'error',
      status: 500,
      code: 'INTERNAL_ERROR',
      method: 'GET',
      path: '/api/v1/fixture/boom',
    });
    // Full detail stays on the server for operators...
    expect(line?.error).toContain('intentional fixture failure');
    // ...but the client only ever saw the generic envelope (asserted in the
    // error-handling spec).
  });

  it('never writes secrets into the log stream', async () => {
    const capture = captureStdout();
    let chunks: string[] = [];
    try {
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
      await request(app.getHttpServer()).get('/api/v1/fixture/boom').expect(500);
    } finally {
      chunks = capture.stop();
    }

    const stream = chunks.join('');
    expect(stream.length).toBeGreaterThan(0);
    expect(stream).not.toContain('FactoryErpLocal2026');
    expect(stream).not.toContain('postgresql://');
    expect(stream).not.toContain(process.env.JWT_SECRET as string);
  });
});
