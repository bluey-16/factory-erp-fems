import { Module } from '@nestjs/common';
import { ItemsController } from './item.controller';
import { ItemsService } from './item.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [ItemsController],
  providers: [ItemsService, PrismaService],
  exports: [ItemsService],
})
export class ItemsModule {}