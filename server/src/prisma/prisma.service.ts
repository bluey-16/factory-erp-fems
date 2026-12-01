import { Injectable, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { redactSecrets } from '../common/utils/redact';
import { StructuredLogger } from '../common/logger/structured-logger.service';

/**
 * Prisma lifecycle wrapper. Connection failure at boot does NOT abort the
 * process: the health endpoint must be able to report `degraded` with HTTP 503
 * while the database is down (BACKEND_PLAN_REVIEW.md §7.1 B0 DoD).
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new StructuredLogger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log({ message: 'database_connected' }, PrismaService.name);
    } catch (error) {
      this.logger.warn(
        {
          message: 'database_connection_failed',
          error: redactSecrets(error instanceof Error ? error.message : String(error)),
        },
        PrismaService.name,
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
    this.logger.log({ message: 'database_disconnected' }, PrismaService.name);
  }
}
