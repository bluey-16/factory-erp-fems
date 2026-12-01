import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { correlationMiddleware } from '../common/middleware/correlation.middleware';
import { createAccessLogMiddleware } from '../common/middleware/access-log.middleware';
import { StructuredLogger } from '../common/logger/structured-logger.service';

/**
 * Shared application wiring used by both `main.ts` and the e2e test harness so
 * that tests exercise exactly the same prefix/CORS/middleware/404 behaviour as
 * production.
 */
export function configureApp(app: INestApplication): INestApplication {
  const config = app.get(ConfigService);

  // Global API prefix; `/healthz` is excluded so infrastructure probes can use
  // the conventional path (BACKEND_PLAN_REVIEW.md §7.1 B0 row).
  app.setGlobalPrefix('api/v1', { exclude: ['healthz'] });

  const origins = config.get<string[]>('cors.origins', ['http://localhost:3000']);
  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  // Express-level middleware: runs for every request, including routes that do
  // not match any controller (404s).
  app.use(correlationMiddleware);
  app.use(createAccessLogMiddleware(new StructuredLogger('http')));

  return app;
}
