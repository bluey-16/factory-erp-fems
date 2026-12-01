import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UomService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(family?: string, active?: boolean) {
    const where: any = {
      companyId: this.getCurrentCompanyId(),
    };

    if (family) where.family = family;
    if (active !== undefined) where.active = active;

    return this.prisma.unitOfMeasure.findMany({ where });
  }

  async findOne(id: string) {
    const uom = await this.prisma.unitOfMeasure.findUnique({
      where: { id },
    });

    if (!uom) {
      throw new NotFoundException(`Unit of measure with ID ${id} not found`);
    }

    return uom;
  }

  private getCurrentCompanyId(): string {
    return '1';
  }
}