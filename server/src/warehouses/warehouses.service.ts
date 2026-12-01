import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(type?: string, status?: string) {
    const where: any = {
      companyId: this.getCurrentCompanyId(),
    };

    if (type) where.type = type;
    if (status) where.status = status;

    return this.prisma.warehouse.findMany({ where });
  }

  async findOne(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
    });

    if (!warehouse) {
      throw new NotFoundException(`Warehouse with ID ${id} not found`);
    }

    return warehouse;
  }

  async create(dto: any) {
    return this.prisma.warehouse.create({
      data: {
        ...dto,
        companyId: this.getCurrentCompanyId(),
      },
    });
  }

  async update(id: string, dto: any) {
    const existing = await this.prisma.warehouse.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`Warehouse with ID ${id} not found`);
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: { ...dto },
    });
  }

  private getCurrentCompanyId(): string {
    return '1';
  }
}