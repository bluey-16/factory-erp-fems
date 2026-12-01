/** User creation DTO (admin only). */
import { IsString, IsEmail, IsOptional, IsEnum, MinLength, IsNotEmpty, IsBoolean, IsNumber } from 'class-validator';
import type { RoleKey } from '../../roles/dto/role.dto';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  factoryId?: string;

  @IsOptional()
  @IsString()
  assignedRoleKey?: RoleKey;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsBoolean()
  notifyApprovals?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyLowStock?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyQualityAlerts?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyProductionDelays?: boolean;
}

/** User update DTO (self or admin). */
export class UpdateUserDto {
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  department?: string;

  @IsString()
  @IsOptional()
  factoryId?: string;

  @IsOptional()
  @IsBoolean()
  status?: 'Active' | 'Suspended' | 'Disabled';

  @IsOptional()
  @IsBoolean()
  notifyApprovals?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyLowStock?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyQualityAlerts?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyProductionDelays?: boolean;
}

/** User filter/pagination query. */
export class ListUsersQuery {
  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsEnum(['Active', 'Suspended', 'Disabled'])
  status?: 'Active' | 'Suspended' | 'Disabled';

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  factoryId?: string;

  @IsOptional()
  @IsBoolean()
  onlyActive?: boolean;

  @IsOptional()
  @IsNumber()
  page?: number;

  @IsOptional()
  @IsNumber()
  limit?: number;
}