import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsPort,
  IsString,
  Matches,
  MinLength,
  validateSync,
} from 'class-validator';

/**
 * Contract for every environment variable the server consumes. Validation
 * runs once at boot (ConfigModule.validate) and fails fast with an aggregated,
 * secret-free message when the environment is incomplete or malformed.
 */
export class EnvironmentVariables {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsString()
  @MinLength(32, { message: 'must be at least 32 characters' })
  JWT_SECRET!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{1,4}[smhd]$/, {
    message: 'must be a timespan such as 15m, 1h or 7d',
  })
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV?: string;

  @IsOptional()
  @IsPort()
  PORT?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  CORS_ORIGINS?: string;

  @IsOptional()
  @IsIn(['error', 'warn', 'info', 'debug', 'verbose'])
  LOG_LEVEL?: string;
}

/**
 * ConfigModule `validate` hook. Throws on any invalid variable so the process
 * refuses to start with a broken environment (fail-fast, NFR-002).
 */
export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((error) => {
        const constraints = Object.values(error.constraints ?? {}).join(', ');
        return `${error.property}: ${constraints}`;
      })
      .join('; ');
    throw new Error(`Invalid environment configuration — ${details}`);
  }

  return validated;
}
