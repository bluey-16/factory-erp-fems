import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { redactSecrets } from '../utils/redact';
import { StructuredLogger } from '../logger/structured-logger.service';
import {
  ERROR_CODES,
  codeForStatus,
  messageForStatus,
} from './error-codes';

export interface ErrorEnvelope {
  code: string;
  message: string;
  details?: unknown;
  traceId: string;
}

interface MappedError {
  status: number;
  code: string;
  message: string;
  details?: unknown;
}

const CONNECTION_ERROR_PATTERN =
  /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EPIPE|can't reach database/i;

/**
 * Converts every thrown exception into the documented error envelope
 * `{ code, message, details?, traceId }`. Never leaks stack traces, SQL,
 * connection strings or secrets to the client (NFR-006); the redacted detail
 * is written to the structured log instead.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new StructuredLogger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<
      Request & { correlationId?: string; method: string; originalUrl?: string; url: string }
    >();

    const traceId = request.correlationId ?? randomUUID();
    const mapped = this.mapException(exception);

    const logFields: Record<string, unknown> = {
      message: 'request_failed',
      traceId,
      method: request.method,
      path: redactSecrets(request.originalUrl ?? request.url ?? ''),
      status: mapped.status,
      code: mapped.code,
      error: redactSecrets(this.describe(exception)),
    };
    if (mapped.status >= 500) {
      this.logger.error(logFields, this.extractStack(exception), AllExceptionsFilter.name);
    } else {
      this.logger.warn(logFields, AllExceptionsFilter.name);
    }

    const envelope: ErrorEnvelope = {
      code: mapped.code,
      message: mapped.message,
      traceId,
    };
    if (mapped.details !== undefined) {
      envelope.details = mapped.details;
    }

    response.status(mapped.status).json(envelope);
  }

  private mapException(exception: unknown): MappedError {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    if (exception instanceof Prisma.PrismaClientInitializationError) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        code: ERROR_CODES.DATABASE_UNAVAILABLE,
        message: 'Database is unavailable',
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.fromPrismaKnownError(exception);
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Invalid data provided',
      };
    }

    const message = exception instanceof Error ? exception.message : String(exception);
    if (CONNECTION_ERROR_PATTERN.test(message)) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        code: ERROR_CODES.DATABASE_UNAVAILABLE,
        message: 'Database is unavailable',
      };
    }

    // Unknown errors always collapse to a generic 500: the raw message may
    // contain internals (file paths, driver strings, connection details).
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: messageForStatus(HttpStatus.INTERNAL_SERVER_ERROR),
    };
  }

  private fromHttpException(exception: HttpException): MappedError {
    const status = exception.getStatus();
    const payload = exception.getResponse();

    if (typeof payload === 'string') {
      return { status, code: String(codeForStatus(status)), message: payload };
    }

    const body = payload as Record<string, unknown>;
    const rawCode = body.code;
    const rawMessage = body.message;
    const code =
      typeof rawCode === 'string' && rawCode.length > 0
        ? rawCode
        : String(codeForStatus(status));

    if (Array.isArray(rawMessage)) {
      // class-validator / ValidationPipe shape: details carry the violations.
      return {
        status,
        code,
        message: messageForStatus(status),
        details: rawMessage,
      };
    }

    return {
      status,
      code,
      message:
        typeof rawMessage === 'string' && rawMessage.length > 0
          ? rawMessage
          : messageForStatus(status),
    };
  }

  private fromPrismaKnownError(
    exception: Prisma.PrismaClientKnownRequestError,
  ): MappedError {
    switch (exception.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'Resource already exists',
        };
      case 'P2003':
        return {
          status: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'Operation conflicts with related records',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          code: ERROR_CODES.NOT_FOUND,
          message: messageForStatus(HttpStatus.NOT_FOUND),
        };
      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          code: ERROR_CODES.INTERNAL_ERROR,
          message: messageForStatus(HttpStatus.INTERNAL_SERVER_ERROR),
        };
    }
  }

  private describe(exception: unknown): string {
    if (exception instanceof Error) {
      return `${exception.name}: ${exception.message}`;
    }
    return String(exception);
  }

  private extractStack(exception: unknown): string | undefined {
    return exception instanceof Error ? exception.stack : undefined;
  }
}
