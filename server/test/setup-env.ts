/**
 * Jest `setupFiles` — runs before every test file. Provides deterministic,
 * secret-free defaults so the suite never depends on a developer's local
 * `.env` (ConfigModule/dotenv never override values already present).
 * CI can point DATABASE_URL at its own test database before running jest.
 */
process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT ?? '3001';
process.env.CORS_ORIGINS = process.env.CORS_ORIGINS ?? 'http://localhost:3000';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://postgres:FactoryErpLocal2026@127.0.0.1:5433/factory_erp_dev?schema=public';
process.env.JWT_SECRET =
  process.env.JWT_SECRET ??
  'b0-test-jwt-secret-with-at-least-thirty-two-characters!!';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '15m';
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';
