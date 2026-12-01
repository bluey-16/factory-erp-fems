import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface MockResponse {
  status: jest.Mock;
  json: jest.Mock;
}

function createHost(correlationId?: string): { res: MockResponse; host: ArgumentsHost } {
  const res: MockResponse = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const req = { correlationId, method: 'GET', originalUrl: '/api/v1/test' };
  const host = {
    switchToHttp: () => ({
      getResponse: () => res,
      getRequest: () => req,
    }),
  } as unknown as ArgumentsHost;
  return { res, host };
}

function payloadOf(res: MockResponse): Record<string, unknown> {
  return res.json.mock.calls[0][0] as Record<string, unknown>;
}

describe('AllExceptionsFilter (error envelope)', () => {
  const filter = new AllExceptionsFilter();

  it('maps NotFoundException to NOT_FOUND with the request correlation id', () => {
    const { res, host } = createHost('trace-abc-123');
    filter.catch(new NotFoundException('gone'), host);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(payloadOf(res)).toEqual({
      code: 'NOT_FOUND',
      message: 'gone',
      traceId: 'trace-abc-123',
    });
  });

  it('maps ValidationPipe BadRequestException to VALIDATION_ERROR with details', () => {
    const { res, host } = createHost();
    const exception = new BadRequestException({
      message: ['name must be a string'],
      error: 'Bad Request',
      statusCode: 400,
    });
    filter.catch(exception, host);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(payloadOf(res)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: ['name must be a string'],
      traceId: expect.any(String),
    });
  });

  it('maps ConflictException to CONFLICT and keeps the caller message', () => {
    const { res, host } = createHost();
    filter.catch(new ConflictException('duplicate fixture'), host);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(payloadOf(res)).toEqual({
      code: 'CONFLICT',
      message: 'duplicate fixture',
      traceId: expect.any(String),
    });
  });

  it('maps UnauthorizedException to UNAUTHORIZED', () => {
    const { res, host } = createHost();
    filter.catch(new UnauthorizedException('Missing access token'), host);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(payloadOf(res)).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Missing access token',
      traceId: expect.any(String),
    });
  });

  it('collapses unknown errors to a generic INTERNAL_ERROR with no leak and no stack', () => {
    const { res, host } = createHost();
    filter.catch(
      new Error('boom postgresql://postgres:hunter2@127.0.0.1:5433/factory_erp_dev'),
      host,
    );

    const payload = payloadOf(res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(payload.code).toBe('INTERNAL_ERROR');
    expect(payload.message).toBe('Internal server error');
    expect(payload).not.toHaveProperty('stack');
    expect(JSON.stringify(payload)).not.toContain('hunter2');
    expect(Object.keys(payload).sort()).toEqual(['code', 'message', 'traceId']);
  });

  it('maps Prisma connection failures to DATABASE_UNAVAILABLE / 503', () => {
    const { res, host } = createHost();
    const exception = new Prisma.PrismaClientInitializationError(
      "Can't reach database server at `127.0.0.1:5433`",
      '6.19.3',
    );
    filter.catch(exception, host);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(payloadOf(res)).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database is unavailable',
      traceId: expect.any(String),
    });
  });

  it('maps unique-constraint violations (P2002) to CONFLICT', () => {
    const { res, host } = createHost();
    const exception = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    filter.catch(exception, host);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(payloadOf(res)).toMatchObject({ code: 'CONFLICT' });
  });

  it('maps missing-record errors (P2025) to NOT_FOUND', () => {
    const { res, host } = createHost();
    const exception = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '6.19.3',
    });
    filter.catch(exception, host);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(payloadOf(res)).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('writes a redacted structured log line carrying the correlation id', () => {
    const chunks: string[] = [];
    const spy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(((chunk: string | Uint8Array) => {
        chunks.push(String(chunk));
        return true;
      }) as never);

    try {
      const { host } = createHost('trace-log-0001');
      filter.catch(
        new Error('failed postgresql://postgres:hunter2@127.0.0.1:5433/db'),
        host,
      );
    } finally {
      spy.mockRestore();
    }

    const line = chunks
      .map((chunk) => chunk.trim())
      .find((chunk) => chunk.includes('request_failed'));
    expect(line).toBeDefined();

    const parsed = JSON.parse(line as string) as Record<string, unknown>;
    expect(parsed).toMatchObject({
      level: 'error',
      traceId: 'trace-log-0001',
      status: 500,
      code: 'INTERNAL_ERROR',
      method: 'GET',
      path: '/api/v1/test',
    });
    expect(typeof parsed.timestamp).toBe('string');
    expect(line).not.toContain('hunter2');
  });
});
