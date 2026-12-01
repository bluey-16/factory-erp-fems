import { Module } from '@nestjs/common';
import { UomController } from './uom.controller';
import { UomService } from './uom.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [UomController],
  providers: [UomService, PrismaService],
  exports: [UomService],
})
export class UomModule {}