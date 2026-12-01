import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const TRACE_HEADER = 'X-Trace-Id';

/**
 * Accepts a well-formed incoming correlation id (8-128 chars of
 * [A-Za-z0-9._-]) or mints a new one, exposes it on the request and echoes it
 * as the `X-Trace-Id` response header. Strict validation prevents log/header
 * injection through attacker-controlled values.
 */
export function correlationMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header('x-trace-id');
  const traceId =
    incoming && /^[A-Za-z0-9._-]{8,128}$/.test(incoming) ? incoming : randomUUID();

  (req as Request & { correlationId?: string }).correlationId = traceId;
  res.setHeader(TRACE_HEADER, traceId);
  next();
}
