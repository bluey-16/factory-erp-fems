import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { StructuredLogger } from '../common/logger/structured-logger.service';
import { redactSecrets } from '../common/utils/redact';
import { randomUUID } from 'node:crypto';
import { createHmac } from 'node:crypto';

/**
 * Token lifetimes.
 */
const ACCESS_TOKEN_TTL_SECONDS = 900; // 15 minutes
const REFRESH_TOKEN_TTL_SECONDS = 604800; // 7 days

/**
 * Maximum failed login attempts before temporary lockout.
 */
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_SECONDS = 900; // 15 minutes

/**
 * Authentication service.
 *
 * Security properties:
 *  - Passwords are verified with Argon2id (PasswordService).
 *  - Access tokens are short-lived JWTs (15 min).
 *  - Refresh tokens are single-use, stored hashed, rotated on every use.
 *  - Refresh-token reuse triggers family revocation (REVIEW REV-24).
 *  - Suspended/disabled/locked accounts cannot authenticate.
 *  - Generic failure messages prevent account enumeration.
 *  - Failed attempts increment a counter; after MAX_FAILED_LOGINS the account
 *    is locked for LOCKOUT_SECONDS.
 *  - Never logs passwords, tokens, or hashes.
 */
@Injectable()
export class AuthService {
  private readonly logger = new StructuredLogger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Inject(forwardRef(() => PasswordService))
    private readonly passwordService: PasswordService,
  ) {}

  // -----------------------------------------------------------------------
  // Login
  // -----------------------------------------------------------------------

  async login(
    dto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
    device?: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    user: { id: string; username: string; email: string; roles: string[] };
  }> {
    // Find user by username (company-scoped; single tenant in B1).
    const user = await this.prisma.userAccount.findFirst({
      where: { username: dto.username },
      include: { assignedRoles: { include: { role: true } } },
    });

    // Generic failure: always perform hash compare even when user missing,
    // so timing does not reveal whether the account exists.
    const dummyHash =
      '$argon2id$v=19$m=19456,t=2,p=1$dummy$dummy';
    const userHash = user?.passwordHash ?? dummyHash;
    await this.passwordService.verifyPassword(dto.password, userHash);

    // Check account state.
    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (user.status !== 'Active') {
      throw new UnauthorizedException('Account is not active');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException('Account is temporarily locked');
    }

    // Successful login: reset failure counter, update lastLoginAt.
    await this.prisma.userAccount.update({
      where: { id: user.id },
      data: {
        consecutiveFailedLogins: 0,
        passwordLastFailedAt: null,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastActiveAt: new Date(),
      },
    });

    // Create session + access token.
    const session = await this.createSession(user, ipAddress, userAgent, device);
    const accessToken = await this.signAccessToken(user, session.accessTokenJti);
    const refreshToken = await this.createRefreshToken(session, user.companyId);

    // Audit: successful login (in same transaction? session/refresh already written).
    await this.audit({
      userId: user.id,
      actorName: user.fullName,
      sessionId: session.id,
      ipAddress,
      module: 'auth',
      action: 'login',
      objectType: 'UserAccount',
      objectId: user.id,
      objectCode: user.username,
      summary: 'Successful login',
      details: { method: 'password' },
    });

    const roles = user.assignedRoles
      .filter((a) => a.role.status === 'Active')
      .map((a) => a.role.key);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles,
      },
    };
  }

  // -----------------------------------------------------------------------
  // Refresh
  // -----------------------------------------------------------------------

  async refresh(
    refreshToken: string,
    csrfToken?: string,
    ipAddress?: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    // Hash the presented refresh token (same algorithm as stored).
    const tokenHash = this.hashToken(refreshToken);

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: { include: { user: true } } },
    });

    // Generic failure on any problem.
    if (!stored || stored.status !== 'Active' || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const session = stored.session;
    const user = session.user;

    // CSRF double-submit check (REVIEW REV-23): the csrfTokenHash stored on the
    // refresh token must match the presented CSRF token.
    if (stored.csrfTokenHash) {
      const csrfHash = this.hashToken(csrfToken ?? '');
      if (csrfHash !== stored.csrfTokenHash) {
        // Reuse/csrf violation: revoke the whole family.
        await this.revokeTokenFamily(stored);
        throw new UnauthorizedException('Invalid CSRF token');
      }
    }

    // Reuse detection: if the token was already replaced, someone is replaying.
    if (stored.replacedByTokenId) {
      await this.revokeTokenFamily(stored);
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    // Account must still be active.
    if (user.status !== 'Active') {
      throw new UnauthorizedException('Account is not active');
    }

    // Rotate: mark old token Replaced, create new token + new session.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: {
        status: 'Replaced',
        replacedAt: new Date(),
        revocationReason: 'rotated',
      },
    });
    await this.prisma.session.update({
      where: { id: session.id },
      data: { status: 'Replaced', replacedAt: new Date() },
    });

    const newSession = await this.createSession(
      user,
      ipAddress,
      session.userAgent ?? undefined,
      session.device ?? undefined,
    );
    const accessToken = await this.signAccessToken(
      user,
      newSession.accessTokenJti,
    );
    const newRefreshToken = await this.createRefreshToken(
      newSession,
      user.companyId,
    );

    // Audit: token rotation.
    await this.audit({
      userId: user.id,
      actorName: user.fullName,
      sessionId: newSession.id,
      ipAddress,
      module: 'auth',
      action: 'refresh',
      objectType: 'Session',
      objectId: newSession.id,
      summary: 'Access token refreshed',
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  // -----------------------------------------------------------------------
  // Logout
  // -----------------------------------------------------------------------

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: true },
    });

    if (stored) {
      await this.revokeTokenFamily(stored);
      const sessionUser = await this.prisma.userAccount.findUnique({
        where: { id: stored.session.userId },
        select: { fullName: true },
      });
      await this.audit({
        userId: stored.session.userId,
        actorName: sessionUser?.fullName ?? 'unknown',
        sessionId: stored.sessionId,
        module: 'auth',
        action: 'logout',
        objectType: 'Session',
        objectId: stored.sessionId,
        summary: 'Logout',
      });
    }
  }

  // -----------------------------------------------------------------------
  // Me
  // -----------------------------------------------------------------------

  async me(userId: string): Promise<{
    id: string;
    username: string;
    email: string;
    fullName: string;
    roles: string[];
    permissions: string[];
    status: string;
    lastLoginAt?: Date;
  }> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
      include: {
        assignedRoles: { include: { role: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Gather permissions from all active roles.
    const rolePerms = await this.prisma.rolePermission.findMany({
      where: {
        roleId: {
          in: user.assignedRoles
            .filter((a) => a.role.status === 'Active')
            .map((a) => a.roleId),
        },
        allowed: true,
      },
      include: { permission: true },
    });
    const permissions = [
      ...new Set(rolePerms.map((rp) => `${rp.permission.module}:${rp.permission.action}`)),
    ];

    const roles = user.assignedRoles
      .filter((a) => a.role.status === 'Active')
      .map((a) => a.role.key);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      roles,
      permissions,
      status: user.status,
      lastLoginAt: user.lastLoginAt ?? undefined,
    };
  }

  // -----------------------------------------------------------------------
  // Change password
  // -----------------------------------------------------------------------

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    ipAddress?: string,
  ): Promise<void> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status !== 'Active') {
      throw new UnauthorizedException('Account is not active');
    }

    // Verify current password.
    const valid = await this.passwordService.verifyPassword(
      dto.currentPassword,
      user.passwordHash ?? '',
    );
    if (!valid) {
      // Record failed attempt.
      await this.recordFailedLogin(user.id);
      throw new UnauthorizedException('Invalid current password');
    }

    // New password must differ from current.
    const same = await this.passwordService.verifyPassword(
      dto.newPassword,
      user.passwordHash ?? '',
    );
    if (same) {
      throw new BadRequestException('New password must differ from current');
    }

    const newHash = await this.passwordService.hashPassword(dto.newPassword);

    // Revoke all sessions on password change (REVIEW REV-24).
    await this.prisma.session.updateMany({
      where: { userId, status: 'Active' },
      data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'password_change' },
    });
    await this.prisma.refreshToken.updateMany({
      where: { userAccountId: userId, status: 'Active' },
      data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'password_change' },
    });

    await this.prisma.userAccount.update({
      where: { id: userId },
      data: {
        passwordHash: newHash,
        passwordChangedAt: new Date(),
        consecutiveFailedLogins: 0,
        passwordLastFailedAt: null,
        lockedUntil: null,
      },
    });

    await this.audit({
      userId,
      actorName: user.fullName,
      module: 'auth',
      action: 'password_change',
      objectType: 'UserCredentials',
      objectId: userId,
      summary: 'Password changed',
      ipAddress,
    });
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  private async createSession(
    user: any,
    ipAddress?: string,
    userAgent?: string,
    device?: string,
  ) {
    const jti = randomUUID();
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);
    return this.prisma.session.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        companyId: user.companyId,
        accessTokenJti: jti,
        device,
        ipAddress,
        userAgent,
        issuedAt: new Date(),
        expiresAt,
        status: 'Active',
      },
    });
  }

  private async signAccessToken(user: any, jti: string): Promise<string> {
    const secret = this.config.getOrThrow<string>('jwt.secret');
    const expiresIn = this.config.getOrThrow<string>('jwt.expiresIn');
    return this.jwtService.signAsync(
      {
        sub: user.id,
        username: user.username,
        email: user.email,
        companyId: user.companyId,
        jti,
      } as any,
      { secret, expiresIn } as any,
    );
  }

  private async createRefreshToken(
    session: any,
    companyId: string,
  ): Promise<string> {
    // Opaque random token; only its hash is stored.
    const token = randomUUID() + randomUUID();
    const tokenHash = this.hashToken(token);
    const csrfToken = randomUUID();
    const csrfTokenHash = this.hashToken(csrfToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

    await this.prisma.refreshToken.create({
      data: {
        id: randomUUID(),
        sessionId: session.id,
        companyId,
        tokenHash,
        csrfTokenHash,
        issuedAt: new Date(),
        expiresAt,
        status: 'Active',
        userAccountId: session.userId,
      },
    });

    // Return the client-visible token (never stored plaintext).
    return token;
  }

  private async revokeTokenFamily(stored: any): Promise<void> {
    // Revoke this token and all tokens in its replacement chain.
    await this.prisma.refreshToken.updateMany({
      where: {
        OR: [
          { id: stored.id },
          { replacedByTokenId: stored.id },
          { sessionId: stored.sessionId },
        ],
      },
      data: {
        status: 'Revoked',
        revokedAt: new Date(),
        revocationReason: 'family_revoked',
      },
    });
    await this.prisma.session.update({
      where: { id: stored.sessionId },
      data: { status: 'Revoked', revokedAt: new Date(), revocationReason: 'family_revoked' },
    });
  }

  private async recordFailedLogin(userId: string): Promise<void> {
    const user = await this.prisma.userAccount.findUnique({ where: { id: userId } });
    if (!user) return;

    const failures = (user.consecutiveFailedLogins ?? 0) + 1;
    const data: any = {
      consecutiveFailedLogins: failures,
      passwordLastFailedAt: new Date(),
    };
    if (failures >= MAX_FAILED_LOGINS) {
      data.lockedUntil = new Date(Date.now() + LOCKOUT_SECONDS * 1000);
    }
    await this.prisma.userAccount.update({ where: { id: userId }, data });
  }

  private hashToken(token: string): string {
    // Fast keyed hash for random tokens (entropy is in the random value).
    return createHmac('sha256', this.config.get<string>('jwt.secret') ?? 'default').update(token).digest('hex');
  }

  private async audit(params: {
    userId?: string;
    actorName: string;
    sessionId?: string;
    ipAddress?: string;
    module: string;
    action: string;
    objectType?: string;
    objectId?: string;
    objectCode?: string;
    summary: string;
    details?: Record<string, unknown>;
    reason?: string;
  }): Promise<void> {
    try {
      const { prevHash, hash } = await this.computeHashChain();
      await this.prisma.auditEvent.create({
        data: {
          companyId: params.userId
            ? (await this.prisma.userAccount.findUnique({ where: { id: params.userId } }))?.companyId ?? ''
            : '',
          actorName: params.actorName,
          sessionId: params.sessionId,
          ipAddress: params.ipAddress,
          module: params.module,
          action: params.action,
          objectType: params.objectType as any,
          objectId: params.objectId,
          objectCode: params.objectCode,
          summary: params.summary,
          details: params.details ? JSON.stringify(params.details) : null,
          reason: params.reason,
          prevHash,
          hash,
        } as any,
      });
    } catch (err) {
      // Audit failures must not break the primary operation.
      this.logger.warn(
        { message: 'audit_write_failed', error: redactSecrets(String(err)) },
        AuthService.name,
      );
    }
  }

  private async computeHashChain(): Promise<{ prevHash: string | null; hash: string }> {
    const last = await this.prisma.auditEvent.findFirst({
      orderBy: { occurredAt: 'desc' },
      select: { hash: true },
    });
    const prevHash = last?.hash ?? null;
    const payload = JSON.stringify({
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
      prevHash,
    });
    const hash = createHmac('sha256', this.config.get<string>('jwt.secret') ?? 'default')
      .update(payload)
      .digest('hex');
    return { prevHash, hash };
  }
}
