import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DocumentSequenceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically allocates the next document number for the specified type and company.
   * If no sequence exists, initializes one with standard prefix and starts at 1.
   */
  async getNextNumber(
    companyId: string,
    documentType: string,
    periodKey?: string,
    txClient?: any,
  ): Promise<string> {
    const client = txClient || this.prisma;
    const defaultPrefixes: Record<string, string> = {
      GRN: 'GRN-',
      TRF: 'TRF-',
      ADJ: 'ADJ-',
      CC: 'CC-',
      ISS: 'ISS-',
      RET: 'RET-',
      FGR: 'FGR-',
      MVT: 'MVT-',
      RES: 'RES-',
      PO: 'PO-',
      LOT: 'LOT-',
    };

    const prefix = defaultPrefixes[documentType] || `${documentType}-`;
    const digitLength = 4;

    // Use raw query for atomic PostgreSQL UPDATE ... RETURNING
    const rows: any[] = await client.$queryRaw`
      INSERT INTO document_sequences (id, companyid, documenttype, prefix, nextvalue, digitlength, periodkey, created_at, updated_at)
      VALUES (gen_random_uuid(), ${companyId}, ${documentType}, ${prefix}, 2, ${digitLength}, ${periodKey || null}, NOW(), NOW())
      ON CONFLICT (companyid, documenttype, COALESCE(periodkey, ''))
      DO UPDATE SET nextvalue = document_sequences.nextvalue + 1, updated_at = NOW()
      RETURNING prefix, (document_sequences.nextvalue - 1) as allocated, digitlength;
    `.catch(async () => {
      // Fallback in case constraint name differs or on duplicate key
      const existing = await client.documentSequence.findFirst({
        where: {
          companyId,
          documentType,
          periodKey: periodKey || null,
        },
      });

      if (!existing) {
        const created = await client.documentSequence.create({
          data: {
            companyId,
            documentType,
            prefix,
            nextValue: 2,
            digitLength,
            periodKey: periodKey || null,
          },
        });
        return [{ prefix: created.prefix, allocated: 1, digitlength: created.digitLength }];
      }

      const updated = await client.documentSequence.update({
        where: { id: existing.id },
        data: { nextValue: { increment: 1 } },
      });
      return [{ prefix: updated.prefix, allocated: updated.nextValue - 1, digitlength: updated.digitLength }];
    });

    const alloc = rows[0];
    const num = Number(alloc.allocated || 1);
    const pad = String(num).padStart(alloc.digitlength || 4, '0');
    return `${alloc.prefix}${pad}`;
  }
}
