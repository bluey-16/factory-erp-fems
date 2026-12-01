import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  Ip,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { Public } from '../common/decorators/public.decorator';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';

/**
 * Authentication endpoints.
 *
 * All credential-bearing endpoints are @Public() (no bearer token required)
 * because the client authenticates with username/password. The refresh and
 * logout endpoints require a valid refresh token (presented as a cookie or
 * body field) and are protected by CSRF double-submit where applicable.
 */
@Controller('auth')
export class AuthController {
  private readonly logger = new StructuredLogger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Public()
  @HttpCode(200)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Req() req: any,
  ) {
    const userAgent = req.headers['user-agent'];
    const device = req.headers['x-device-id'] ?? undefined;
    const result = await this.authService.login(dto, ip, userAgent, device);

    // Never log tokens.
    this.logger.log(
      { message: 'login', username: dto.username },
      AuthController.name,
    );

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
    };
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Body() body: { refreshToken?: string },
    @Req() req: any,
    @Ip() ip: string,
  ) {
    const refreshToken = body.refreshToken ?? req.cookies?.refresh_token;
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    // CSRF double-submit: client sends X-CSRF-Token header matching the
    // csrfTokenHash stored on the refresh token record (REVIEW REV-23).
    const csrfToken = req.headers['x-csrf-token'] as string | undefined;

    return this.authService.refresh(refreshToken, csrfToken, ip);
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(
    @Body() body: { refreshToken?: string },
    @Req() req: any,
    @Ip() ip: string,
  ) {
    const refreshToken = body.refreshToken ?? req.cookies?.refresh_token;
    if (!refreshToken) {
      // Nothing to revoke; still return success.
      return;
    }
    await this.authService.logout(refreshToken);
    this.logger.log({ message: 'logout', ip: redactSecrets(ip ?? '') }, AuthController.name);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@Req() req: any) {
    const userId = req.user.sub as string;
    return this.authService.me(userId);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('change-password')
  async changePassword(
    @Req() req: any,
    @Body() dto: ChangePasswordDto,
    @Ip() ip: string,
  ) {
    const userId = req.user.sub as string;
    await this.authService.changePassword(userId, dto, ip);
    return { message: 'Password changed' };
  }
}
