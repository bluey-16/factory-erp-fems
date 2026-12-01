import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsArray, ValidateNested, Min, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class RecordGoodsReceiptLineDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsNumber()
  @Min(0.0001)
  receivedQuantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsString()
  @IsNotEmpty()
  toWarehouseId: string;

  @IsString()
  @IsNotEmpty()
  toLocationId: string;

  @IsOptional()
  @IsNumber()
  unitPrice?: number;

  @IsOptional()
  @IsString()
  supplierLotNumber?: string;

  @IsOptional()
  @IsString()
  internalLotNumber?: string;

  @IsOptional()
  @IsString()
  manufacturingDate?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;

  @IsOptional()
  @IsBoolean()
  requiresInspection?: boolean;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class CreateGrnDto {
  @IsString()
  @IsNotEmpty()
  supplierId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  purchaseOrderId?: string;

  @IsOptional()
  @IsString()
  deliveryNoteNumber?: string;

  @IsOptional()
  @IsString()
  receivedDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecordGoodsReceiptLineDto)
  lines: RecordGoodsReceiptLineDto[];
}

export class InspectGrnLineResultDto {
  @IsNumber()
  lineNumber: number;

  @IsNumber()
  acceptedQuantity: number;

  @IsOptional()
  @IsNumber()
  rejectedQuantity?: number;

  @IsOptional()
  @IsNumber()
  heldQuantity?: number;

  @IsOptional()
  @IsString()
  qcInspectionId?: string;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class InspectGrnDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectGrnLineResultDto)
  results: InspectGrnLineResultDto[];
}

export class CreateTransferLineDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsOptional()
  @IsString()
  lotId?: string;

  @IsString()
  @IsNotEmpty()
  fromLocationId: string;

  @IsString()
  @IsNotEmpty()
  toLocationId: string;

  @IsNumber()
  @Min(0.0001)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;
}

export class CreateTransferDto {
  @IsString()
  @IsNotEmpty()
  fromWarehouseId: string;

  @IsString()
  @IsNotEmpty()
  toWarehouseId: string;

  @IsOptional()
  @IsBoolean()
  inTransit?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTransferLineDto)
  lines: CreateTransferLineDto[];
}

export class ReceiveTransferLineDto {
  @IsNumber()
  lineNumber: number;

  @IsNumber()
  @Min(0)
  receivedQuantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  shortfallQuantity?: number;

  @IsOptional()
  @IsString()
  discrepancyReason?: string;
}

export class ReceiveTransferDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveTransferLineDto)
  lines: ReceiveTransferLineDto[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateAdjustmentLineDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsString()
  @IsNotEmpty()
  locationId: string;

  @IsOptional()
  @IsString()
  lotId?: string;

  @IsString()
  @IsNotEmpty()
  fromStatus: string;

  @IsOptional()
  @IsString()
  toStatus?: string;

  @IsNumber()
  quantity: number; // Signed delta: positive for gain, negative for shrinkage

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsOptional()
  @IsNumber()
  unitCost?: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateAdjustmentDto {
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsString()
  @IsNotEmpty()
  reasonCode: string;

  @IsOptional()
  @IsString()
  adjustmentType?: string; // QUANTITY | STATUS_CHANGE | WRITE_OFF | CYCLE_COUNT_VARIANCE

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateAdjustmentLineDto)
  lines: CreateAdjustmentLineDto[];
}

export class CreateStockCountDto {
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  plannedDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  itemIds?: string[];
}

export class RecordCountLineDto {
  @IsNumber()
  lineNumber: number;

  @IsNumber()
  @Min(0)
  countedQuantity: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class RecordStockCountLinesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecordCountLineDto)
  lines: RecordCountLineDto[];
}

export class CreateReservationDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  locationId?: string;

  @IsOptional()
  @IsString()
  lotId?: string;

  @IsNumber()
  @Min(0.0001)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsString()
  @IsNotEmpty()
  demandType: string;

  @IsOptional()
  @IsString()
  demandId?: string;

  @IsOptional()
  @IsString()
  demandNumber?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReleaseReservationDto {
  @IsString()
  @IsNotEmpty()
  releaseReason: string;
}

export class CreateIssueLineDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsString()
  @IsNotEmpty()
  locationId: string;

  @IsOptional()
  @IsString()
  lotId?: string;

  @IsNumber()
  @Min(0.0001)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsOptional()
  @IsString()
  reservationId?: string;
}

export class CreateMaterialIssueDto {
  @IsString()
  @IsNotEmpty()
  productionOrderId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateIssueLineDto)
  lines: CreateIssueLineDto[];
}

export class CreateReturnLineDto {
  @IsString()
  @IsNotEmpty()
  originalIssueLineId: string;

  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsString()
  @IsNotEmpty()
  locationId: string;

  @IsOptional()
  @IsString()
  lotId?: string;

  @IsNumber()
  @Min(0.0001)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateMaterialReturnDto {
  @IsString()
  @IsNotEmpty()
  originalIssueId: string;

  @IsString()
  @IsNotEmpty()
  productionOrderId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReturnLineDto)
  lines: CreateReturnLineDto[];
}

export class CreateFgReceiptDto {
  @IsOptional()
  @IsString()
  productionOrderId?: string;

  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsString()
  @IsNotEmpty()
  locationId: string;

  @IsString()
  @IsNotEmpty()
  lotNumber: string;

  @IsOptional()
  @IsString()
  manufacturingDate?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;

  @IsNumber()
  @Min(0)
  goodQuantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  rejectedQuantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  scrapQuantity?: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsOptional()
  @IsNumber()
  unitCost?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReverseMovementDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class CreateLotRestrictionDto {
  @IsString()
  @IsNotEmpty()
  lotId: string;

  @IsString()
  @IsNotEmpty()
  reasonCode: string; // RECALL | QC_HOLD | EXPIRY_HOLD | SUPPLIER_HOLD | SUSPECT

  @IsOptional()
  @IsString()
  scope?: string; // COMPANY | WAREHOUSE | LOCATION

  @IsOptional()
  @IsString()
  warehouseId?: string;

  @IsOptional()
  @IsString()
  locationId?: string;

  @IsOptional()
  @IsString()
  effectiveTo?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReleaseLotRestrictionDto {
  @IsString()
  @IsNotEmpty()
  releaseReason: string;
}

export class CreatePurchaseOrderLineDto {
  @IsString()
  @IsNotEmpty()
  itemId: string;

  @IsNumber()
  @Min(0.0001)
  orderedQuantity: number;

  @IsString()
  @IsNotEmpty()
  unitId: string;

  @IsOptional()
  @IsNumber()
  unitPrice?: number;
}

export class CreatePurchaseOrderDto {
  @IsString()
  @IsNotEmpty()
  supplierId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsOptional()
  @IsString()
  expectedDeliveryDate?: string;

  @IsOptional()
  @IsNumber()
  overReceiptTolerance?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderLineDto)
  lines: CreatePurchaseOrderLineDto[];
}
