import { IsString, IsOptional, IsEnum, IsBoolean, IsNumber, IsNotEmpty } from 'class-validator';

export type RoleKey = 'administrator' | 'factory_manager' | 'operator' | 'auditor';

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  key!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsOptional()
  @IsEnum(['Active', 'Suspended', 'Disabled'])
  status?: 'Active' | 'Suspended' | 'Disabled';

  @IsOptional()
  @IsBoolean()
  is_system_role?: boolean;

  @IsOptional()
  @IsEnum(['View', 'Create', 'Submit', 'Approve', 'Post', 'Reverse', 'Adjust', 'Export', 'Admin'])
  defaultPermissionAction?: 'View' | 'Create' | 'Submit' | 'Approve' | 'Post' | 'Reverse' | 'Adjust' | 'Export' | 'Admin';

  @IsOptional()
  @IsString()
  parentRoleKey?: string;
}

export class UpdateRoleDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsOptional()
  @IsEnum(['Active', 'Suspended', 'Disabled'])
  status?: 'Active' | 'Suspended' | 'Disabled';

  @IsOptional()
  @IsBoolean()
  is_system_role?: boolean;

  @IsOptional()
  @IsEnum(['View', 'Create', 'Submit', 'Approve', 'Post', 'Reverse', 'Adjust', 'Export', 'Admin'])
  defaultPermissionAction?: 'View' | 'Create' | 'Submit' | 'Approve' | 'Post' | 'Reverse' | 'Adjust' | 'Export' | 'Admin';

  @IsOptional()
  @IsString()
  parentRoleKey?: string;
}

export class ListRolesQuery {
  @IsOptional()
  @IsString()
  key?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(['Active', 'Suspended', 'Disabled'])
  status?: 'Active' | 'Suspended' | 'Disabled';

  @IsOptional()
  @IsBoolean()
  only_system?: boolean;

  @IsOptional()
  @IsNumber()
  page?: number;

  @IsOptional()
  @IsNumber()
  limit?: number;
}