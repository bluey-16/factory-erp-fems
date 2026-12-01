import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';

export class PermissionVm {
  constructor(module: string, action: string, name: string, description?: string, allowed?: boolean) {
    this.module = module;
    this.action = action;
    this.name = name;
    this.description = description;
    this.allowed = allowed;
  }

  module!: string;
  action!: string;
  name!: string;
  description?: string;
  allowed?: boolean;
}

export class PermissionUpdateDto {
  @IsBoolean()
  @IsNotEmpty()
  allowed!: boolean;
}

export class PermissionScopeUpdateDto {
  @IsString()
  @IsNotEmpty()
  scopeType!: string; // e.g. 'company', 'factory', 'warehouse', 'department'

  @IsString()
  @IsNotEmpty()
  scopeId!: string; // the ID of the scoped entity
}