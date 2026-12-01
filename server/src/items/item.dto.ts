import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsPositive,
  IsBoolean,
  IsDateString,
  IsArray,
  ValidateIf,
} from 'class-validator';

export enum ItemType {
  RawMaterial = 'raw_material',
  Packaging = 'packaging',
  SemiFinished = 'semi_finished',
  FinishedGood = 'finished_good',
  Consumable = 'consumable',
  SparePart = 'spare_part',
}

export enum ItemLifecycleStatus {
  Draft = 'draft',
  Active = 'active',
  Blocked = 'blocked',
  Obsolete = 'obsolete',
  Discontinued = 'discontinued',
}

export class CreateItemDto {
  @IsString()
  code: string = '';

  @IsString()
  name: string = '';

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ItemType)
  type: ItemType = ItemType.RawMaterial;

  @IsOptional()
  @IsString()
  category?: string;

  @IsString()
  baseUomId: string = '';

  @IsOptional()
  @IsString()
  secondaryUomId?: string;

  @IsOptional()
  @IsEnum(ItemLifecycleStatus)
  lifecycleStatus?: ItemLifecycleStatus;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  reorderPoint?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  safetyStock?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  minOrderQty?: number;

  @IsOptional()
  @IsNumber()
  leadTimeDays?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  shelfLifeDays?: number;

  @IsOptional()
  @IsString()
  batchTracking?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  standardCost?: number;

  @IsOptional()
  @IsString()
  preferredSupplierId?: string;

  @IsOptional()
  @IsString()
  storageWarehouseId?: string;

  @IsOptional()
  @IsString()
  storageLocationId?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  activeConcentration?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  density?: number;

  @IsOptional()
  @IsString()
  specVersion?: string;
}

export class UpdateItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ItemType)
  type?: ItemType;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  baseUomId?: string;

  @IsOptional()
  @IsString()
  secondaryUomId?: string;

  @IsOptional()
  @IsEnum(ItemLifecycleStatus)
  lifecycleStatus?: ItemLifecycleStatus;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  reorderPoint?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  safetyStock?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  minOrderQty?: number;

  @IsOptional()
  @IsNumber()
  leadTimeDays?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  shelfLifeDays?: number;

  @IsOptional()
  @IsString()
  batchTracking?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  standardCost?: number;

  @IsOptional()
  @IsString()
  preferredSupplierId?: string;

  @IsOptional()
  @IsString()
  storageWarehouseId?: string;

  @IsOptional()
  @IsString()
  storageLocationId?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  activeConcentration?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  density?: number;

  @IsOptional()
  @IsString()
  specVersion?: string;
}