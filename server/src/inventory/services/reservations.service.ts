import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentSequenceService } from './document-sequence.service';
import { IdempotencyService } from './idempotency.service';
import { LotService } from './lot.service';
import { CreateReservationDto, ReleaseReservationDto } from '../dto/inventory.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly idempotencyService: IdempotencyService,
    private readonly lotService: LotService,
  ) {}

  async listReservations(companyId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.reservation.count({ where: { companyId } }),
      this.prisma.reservation.findMany({
        where: { companyId },
        include: {
          item: true,
          warehouse: true,
          location: true,
          lot: true,
          unit: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);
    return { total, page, limit, items };
  }

  async findReservationById(companyId: string, id: string) {
    const res = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        item: true,
        warehouse: true,
        location: true,
        lot: true,
        unit: true,
      },
    });
    if (!res || res.companyId !== companyId) {
      throw new NotFoundException(`Reservation ${id} not found`);
    }
    return res;
  }

  /**
   * Creates an active stock reservation against usable inventory.
   * Enforces aggregate bound: Σ active reservations <= usable stock (BR-004, REV-14).
   */
  async createReservation(
    companyId: string,
    userId: string,
    dto: CreateReservationDto,
    idempotencyKey?: string,
  ) {
    const check = await this.idempotencyService.checkOrReplay(
      userId,
      companyId,
      'POST',
      '/api/v1/reservations',
      idempotencyKey,
      dto,
    );
    if (check.isReplay) return check.cachedResponse;

    const result = await this.prisma.$transaction(
      async (tx) => {
        // Validate lot eligibility if specified
        if (dto.lotId) {
          await this.lotService.assertLotEligibleForIssue(
            companyId,
            dto.lotId,
            dto.warehouseId,
            dto.locationId,
          );
        }

        // Lock usable balance rows for this dimension
        const balanceWhere: any = {
          companyId,
          itemId: dto.itemId,
          warehouseId: dto.warehouseId,
          status: 'usable',
        };
        if (dto.locationId) balanceWhere.locationId = dto.locationId;
        if (dto.lotId) balanceWhere.lotId = dto.lotId;

        const usableBalances = await tx.inventoryBalance.findMany({
          where: balanceWhere,
        });

        const totalUsable = usableBalances.reduce((acc, b) => acc + Number(b.quantity), 0);

        // Sum existing active reservations for this dimension
        const resWhere: any = {
          companyId,
          itemId: dto.itemId,
          warehouseId: dto.warehouseId,
          status: 'ACTIVE',
        };
        if (dto.locationId) resWhere.locationId = dto.locationId;
        if (dto.lotId) resWhere.lotId = dto.lotId;

        const existingReservations = await tx.reservation.findMany({
          where: resWhere,
        });

        const alreadyReserved = existingReservations.reduce(
          (acc, r) => acc + (Number(r.quantity) - Number(r.consumedQuantity)),
          0,
        );

        const availableToReserve = totalUsable - alreadyReserved;

        if (dto.quantity > availableToReserve) {
          throw new BadRequestException(
            `OVER_RESERVATION: Cannot reserve ${dto.quantity} units. Only ${availableToReserve} units are available for reservation (Usable: ${totalUsable}, Already Reserved: ${alreadyReserved}).`,
          );
        }

        const reservationNumber = await this.sequenceService.getNextNumber(companyId, 'RES', undefined, tx);

        const reservation = await tx.reservation.create({
          data: {
            companyId,
            reservationNumber,
            itemId: dto.itemId,
            warehouseId: dto.warehouseId,
            locationId: dto.locationId || null,
            lotId: dto.lotId || null,
            quantity: new Prisma.Decimal(dto.quantity),
            consumedQuantity: new Prisma.Decimal(0),
            unitId: dto.unitId,
            status: 'ACTIVE',
            demandType: dto.demandType,
            demandId: dto.demandId || null,
            demandNumber: dto.demandNumber || null,
            createdBy: userId,
            notes: dto.notes || null,
          },
        });

        return reservation;
      },
      { timeout: 15000 },
    );

    await this.idempotencyService.saveResponse(
      userId,
      companyId,
      'POST',
      '/api/v1/reservations',
      idempotencyKey,
      dto,
      201,
      result,
      result.id,
    );

    return result;
  }

  /**
   * Releases or cancels an active reservation.
   */
  async releaseReservation(
    companyId: string,
    userId: string,
    reservationId: string,
    dto: ReleaseReservationDto,
  ) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!reservation || reservation.companyId !== companyId) {
      throw new NotFoundException(`Reservation ${reservationId} not found`);
    }

    if (reservation.status !== 'ACTIVE') {
      throw new BadRequestException(`Reservation is already in status '${reservation.status}'.`);
    }

    const updated = await this.prisma.reservation.update({
      where: { id: reservationId },
      data: {
        status: 'RELEASED',
        releasedBy: userId,
        releasedAt: new Date(),
        releaseReason: dto.releaseReason,
        updatedAt: new Date(),
      },
    });

    return updated;
  }
}
