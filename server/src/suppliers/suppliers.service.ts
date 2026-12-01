import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(status?: string) {
    const where: any = {};

    if (status) where.status = status;

    return this.prisma.supplier.findMany({ where });
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
    });

    if (!supplier) {
      throw new NotFoundException(`Supplier with ID ${id} not found`);
    }

    return supplier;
  }

  async create(dto: any) {
    return this.prisma.supplier.create({
      data: {
        ...dto,
        companyId: this.getCurrentCompanyId(),
      },
    });
  }

  async update(id: string, dto: any) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`Supplier with ID ${id} not found`);
    }

    return this.prisma.supplier.update({
      where: { id },
      data: { ...dto },
    });
  }

  private getCurrentCompanyId(): string {
    return '1';
  }
}