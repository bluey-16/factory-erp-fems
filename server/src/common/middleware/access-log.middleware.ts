import type { NextFunction, Request, Response, RequestHandler } from 'express';
import { redactSecrets } from '../utils/redact';
import { StructuredLogger } from '../logger/structured-logger.service';

/**
 * Access logging on the response `finish` event: emits exactly one structured
 * line per request with method, path, status, duration and correlation id.
 * Registered at the Express level (not as a Nest interceptor) so unmatched
 * routes/404s are logged too. Bodies and the Authorization header are never
 * logged.
 */
export function createAccessLogMiddleware(logger: StructuredLogger): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const trace = (req as Request & { correlationId?: string }).correlationId;

      logger.log({
        message: 'http_request',
        method: req.method,
        path: redactSecrets(req.originalUrl || req.url),
        status: res.statusCode,
        durationMs: Math.round(durationMs * 1000) / 1000,
        ...(trace ? { correlationId: trace } : {}),
      });
    });

    next();
  };
}
