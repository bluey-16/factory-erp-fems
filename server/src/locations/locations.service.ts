import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(warehouseId?: string) {
    const where: any = {};

    if (warehouseId) where.warehouseId = warehouseId;

    return this.prisma.location.findMany({ where });
  }

  async findOne(id: string) {
    const location = await this.prisma.location.findUnique({
      where: { id },
    });

    if (!location) {
      throw new NotFoundException(`Location with ID ${id} not found`);
    }

    return location;
  }

  async create(dto: any) {
    return this.prisma.location.create({
      data: {
        ...dto,
        companyId: this.getCurrentCompanyId(),
      },
    });
  }

  async update(id: string, dto: any) {
    const existing = await this.prisma.location.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`Location with ID ${id} not found`);
    }

    return this.prisma.location.update({
      where: { id },
      data: { ...dto },
    });
  }

  private getCurrentCompanyId(): string {
    return '1';
  }
}