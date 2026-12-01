import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PasswordService } from './password.service';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

/**
 * Authentication *foundation* (B0) + endpoints (B1):
 * JWT configuration, password hashing strategy, global guard wiring,
 * and the login/refresh/logout/me/change-password endpoints.
 * Session management, users, roles and permissions belong to separate
 * B1 modules (users.module, roles.module, sessions.module).
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('jwt.secret'),
        signOptions: {
          // jwt.SignOptions.expiresIn uses an internal branded StringValue type
          // that is not exported; a plain string is the correct runtime value.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          expiresIn: config.getOrThrow<string>('jwt.expiresIn') as any,
        },
      }),
    }),
  ],
  providers: [PasswordService, AuthService],
  controllers: [AuthController],
  exports: [PasswordService, AuthService],
})
export class AuthModule {}
