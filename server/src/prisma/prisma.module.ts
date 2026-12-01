import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Infrastructure-only Prisma provider. The schema is intentionally empty of
 * business models in B0; entities arrive with their reviewed phases (B2/B3).
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
