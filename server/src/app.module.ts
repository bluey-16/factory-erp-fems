import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { configuration } from './config/configuration';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { RolesModule } from './roles/roles.module';
import { PermissionsModule } from './permissions/permissions.module';
import { AuditModule } from './audit/audit.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SessionsModule } from './sessions/sessions.module';
import { ItemsModule } from './items/item.module';
import { UomModule } from './uom/uom.module';
import { WarehousesModule } from './warehouses/warehouses.module';
import { LocationsModule } from './locations/locations.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { InventoryModule } from './inventory/inventory.module';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { StructuredLogger } from './common/logger/structured-logger.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    AuditModule,
    ApprovalsModule,
    NotificationsModule,
    SessionsModule,
    HealthModule,
    ItemsModule,
    UomModule,
    WarehousesModule,
    LocationsModule,
    SuppliersModule,
    InventoryModule,
  ],
  providers: [
    StructuredLogger,
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Global default-deny authentication: every route requires a valid bearer
    // token unless explicitly annotated with @Public() (NFR-001).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Global default-deny authorization: every protected route requires the
    // caller to hold all permissions declared via @RequiresPermission()
    // (NFR-001, REVIEW REV-06). Routes without a permission decorator still
    // require authentication via JwtAuthGuard above.
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}