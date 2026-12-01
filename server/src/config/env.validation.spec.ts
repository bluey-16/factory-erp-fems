import { validateEnv } from './env.validation';

describe('validateEnv (environment validation)', () => {
  const valid: Record<string, unknown> = {
    DATABASE_URL: 'postgresql://postgres:pw@127.0.0.1:5433/factory_erp_dev?schema=public',
    JWT_SECRET: 'x'.repeat(48),
    JWT_EXPIRES_IN: '15m',
    NODE_ENV: 'test',
    PORT: '3001',
    CORS_ORIGINS: 'http://localhost:3000',
    LOG_LEVEL: 'info',
  };

  it('accepts a complete environment and returns the typed values', () => {
    const result = validateEnv(valid);
    expect(result.DATABASE_URL).toBe(valid.DATABASE_URL);
    expect(result.PORT).toBe('3001');
    expect(result.NODE_ENV).toBe('test');
  });

  it('allows optional variables to be absent', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: valid.DATABASE_URL, JWT_SECRET: valid.JWT_SECRET }),
    ).not.toThrow();
  });

  it('fails fast when DATABASE_URL or JWT_SECRET is missing', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({})).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short-secret' })).toThrow(
      /at least 32/,
    );
  });

  it('rejects malformed PORT, NODE_ENV, LOG_LEVEL and JWT_EXPIRES_IN values', () => {
    expect(() => validateEnv({ ...valid, PORT: 'not-a-port' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...valid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    expect(() => validateEnv({ ...valid, LOG_LEVEL: 'loud' })).toThrow(/LOG_LEVEL/);
    expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: 'soon' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
  });

  it('reports every offending property in a single aggregated message', () => {
    let message = '';
    try {
      validateEnv({ ...valid, DATABASE_URL: '', JWT_SECRET: 'short' });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('JWT_SECRET');
  });
});
