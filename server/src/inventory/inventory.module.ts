import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { DocumentSequenceService } from './services/document-sequence.service';
import { IdempotencyService } from './services/idempotency.service';
import { InventoryLedgerService } from './services/inventory-ledger.service';
import { InventoryBalanceService } from './services/inventory-balance.service';
import { LotService } from './services/lot.service';
import { GrnService } from './services/grn.service';
import { TransfersService } from './services/transfers.service';
import { AdjustmentsService } from './services/adjustments.service';
import { CountsService } from './services/counts.service';
import { ReservationsService } from './services/reservations.service';
import { MaterialIssuesService } from './services/material-issues.service';
import { MaterialReturnsService } from './services/material-returns.service';
import { FgReceiptsService } from './services/fg-receipts.service';
import { ReversalsService } from './services/reversals.service';
import { InventoryReportsService } from './services/reports.service';
import { PurchaseOrdersService } from './services/purchase-orders.service';

import { InventoryController } from './controllers/inventory.controller';
import { GrnController } from './controllers/grn.controller';
import { TransfersController } from './controllers/transfers.controller';
import { AdjustmentsController } from './controllers/adjustments.controller';
import { CountsController } from './controllers/counts.controller';
import { ReservationsController } from './controllers/reservations.controller';
import { IssuesController } from './controllers/issues.controller';
import { ReturnsController } from './controllers/returns.controller';
import { FgReceiptsController } from './controllers/fg-receipts.controller';
import { ReversalsController } from './controllers/reversals.controller';
import { LotsController } from './controllers/lots.controller';
import { ReportsController } from './controllers/reports.controller';
import { PurchaseOrdersController } from './controllers/purchase-orders.controller';

@Module({
  imports: [PrismaModule],
  providers: [
    DocumentSequenceService,
    IdempotencyService,
    InventoryLedgerService,
    InventoryBalanceService,
    LotService,
    GrnService,
    TransfersService,
    AdjustmentsService,
    CountsService,
    ReservationsService,
    MaterialIssuesService,
    MaterialReturnsService,
    FgReceiptsService,
    ReversalsService,
    InventoryReportsService,
    PurchaseOrdersService,
  ],
  controllers: [
    InventoryController,
    GrnController,
    TransfersController,
    AdjustmentsController,
    CountsController,
    ReservationsController,
    IssuesController,
    ReturnsController,
    FgReceiptsController,
    ReversalsController,
    LotsController,
    ReportsController,
    PurchaseOrdersController,
  ],
  exports: [
    DocumentSequenceService,
    IdempotencyService,
    InventoryLedgerService,
    InventoryBalanceService,
    LotService,
    GrnService,
    TransfersService,
    AdjustmentsService,
    CountsService,
    ReservationsService,
    MaterialIssuesService,
    MaterialReturnsService,
    FgReceiptsService,
    ReversalsService,
    InventoryReportsService,
    PurchaseOrdersService,
  ],
})
export class InventoryModule {}
