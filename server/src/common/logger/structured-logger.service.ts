import { LoggerService } from '@nestjs/common';
import { redactSecrets } from '../utils/redact';

type NestLevel = 'log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal';

const LEVEL_SEVERITY: Record<NestLevel, string> = {
  log: 'info',
  error: 'error',
  warn: 'warn',
  debug: 'debug',
  verbose: 'verbose',
  fatal: 'fatal',
};

const LEVEL_RANK: Record<string, number> = {
  verbose: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
  fatal: 5,
};

type LogFields = Record<string, unknown>;

/**
 * Structured JSON logger: one JSON object per line with timestamp, severity,
 * message and optional context/request fields (correlation id, method, path,
 * status, duration). Writes directly to stdout so entries survive Nest's
 * internal buffering and can be consumed by any log shipper.
 */
export class StructuredLogger implements LoggerService {
  private readonly minRank: number;

  constructor(private readonly context?: string) {
    const configured = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
    this.minRank = LEVEL_RANK[configured] ?? LEVEL_RANK.info;
  }

  log(message: unknown, context?: string): void {
    this.write('log', message, context);
  }

  error(message: unknown, stack?: string, context?: string): void {
    // Nest sometimes calls error(message, context) with a single trailing
    // string; disambiguate so a context name never lands in the stack field.
    const looksLikeStack =
      typeof stack === 'string' && (stack.includes('\n') || stack.includes(' at '));
    if (stack && !context && !looksLikeStack) {
      context = stack;
      stack = undefined;
    }
    this.write('error', message, context, stack);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('verbose', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  private write(
    level: NestLevel,
    message: unknown,
    context?: string,
    stack?: string,
  ): void {
    if (LEVEL_RANK[LEVEL_SEVERITY[level]] < this.minRank) {
      return;
    }

    const base: LogFields = {
      timestamp: new Date().toISOString(),
      level: LEVEL_SEVERITY[level],
    };
    const resolvedContext = context ?? this.context;
    if (resolvedContext) {
      base.context = resolvedContext;
    }

    let payload: LogFields;
    if (typeof message === 'object' && message !== null && !Array.isArray(message)) {
      payload = { ...base, ...(message as LogFields) };
      if (typeof payload.message === 'string') {
        payload.message = redactSecrets(payload.message);
      }
    } else {
      payload = { ...base, message: redactSecrets(String(message)) };
    }
    if (stack) {
      payload.stack = redactSecrets(stack);
    }

    try {
      process.stdout.write(`${JSON.stringify(payload)}\n`);
    } catch {
      process.stdout.write(
        `${JSON.stringify({ timestamp: new Date().toISOString(), level: LEVEL_SEVERITY[level], message: 'unserializable log payload' })}\n`,
      );
    }
  }
}
