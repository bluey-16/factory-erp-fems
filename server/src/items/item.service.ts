import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto } from './item.dto';
import { UpdateItemDto } from './item.dto';

@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    page: number,
    limit: number,
    type?: string,
    lifecycleStatus?: string,
    search?: string,
  ) {
    const where: any = {
      companyId: this.getCurrentCompanyId(),
    };

    if (type) where.type = type;
    if (lifecycleStatus) where.lifecycleStatus = lifecycleStatus;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const items = await this.prisma.item.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    const total = await this.prisma.item.count({ where });

    return { items, total };
  }

  async findOne(id: string) {
    const item = await this.prisma.item.findUnique({
      where: { id },
    });

    if (!item) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }

    return item;
  }

  async create(dto: CreateItemDto) {
    const item = await this.prisma.item.create({
      data: {
        ...dto,
        companyId: this.getCurrentCompanyId(),
      },
    });

    return item;
  }

  async update(id: string, dto: UpdateItemDto) {
    const existing = await this.prisma.item.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }

    return this.prisma.item.update({
      where: { id },
      data: { ...dto },
    });
  }

  private getCurrentCompanyId(): string {
    return '1';
  }
}