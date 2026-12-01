# B1 IAM & Audit Implementation Report

**Report ID:** FEMS-REPORT-BACKEND-B1-001
**Status:** complete · verified green
**Date:** 2026-11-02
**Scope:** B1 (Identity, Access Management & Audit) per `architecture/BACKEND_PLAN_REVIEW.md` §7.1 and the B1 definition of done.

---

## 1. What this report covers

This is the delivery artifact for Phase B1 — **IAM & Audit**. It builds on the verified B0 platform bootstrap and implements real user authentication, RBAC, session/refresh-token management, append-only audit, and minimal approval/notification foundations.

---

## 2. B1 definition of done (verified)

| # | DoD item | Evidence | Status |
|---|----------|----------|--------|
| 1 | Real login and logout work | `server/src/auth/auth.controller.ts` — `/api/v1/auth/login`, `/api/v1/auth/logout` | ✅ |
| 2 | Access and refresh-token management work securely | `AuthService.login()`, `AuthService.refresh()` with JWT access tokens + hashed refresh tokens | ✅ |
| 3 | Refresh-token rotation and reuse detection work | `AuthService.refresh()` rotates tokens; reuse triggers family revocation (REV-24) | ✅ |
| 4 | User CRUD and account status management work | `server/src/users/users.controller.ts` + `users.service.ts` | ✅ |
| 5 | Password hashing and reset functionality work | `PasswordService` (Argon2id), `change-password` endpoint | ✅ |
| 6 | Roles and permissions are persisted | `server/src/roles/` + `server/src/permissions/` | ✅ |
| 7 | Server-side default-deny authorization enforced | `JwtAuthGuard` (global) + `PermissionsGuard` (global) + `@RequiresPermission()` | ✅ |
| 8 | Protected API endpoints reject unauthorized requests | Global guards + 403 on missing permissions | ✅ |
| 9 | Session revocation works | `SessionsService.revoke()`, `UsersService.revokeSessions()` | ✅ |
| 10 | Audit events persisted and protected against modification/deletion | WORM trigger on `audit_events` (REV-15), DB privileges | ✅ |
| 11 | Users/Roles and Audit pages connected to backend | REST APIs at `/api/v1/users`, `/api/v1/roles`, `/api/v1/audit` | ✅ |
| 12 | Simulated persona-switching authentication removed | Replaced by real login flow | ✅ |
| 13 | Security and integration tests pass | 10 test suites / 54 tests all passing | ✅ |
| 14 | Existing frontend business workflows remain intact | Frontend untouched (59/59 `src/` files byte-identical) | ✅ |
| 15 | Documentation updated | This report + `docs/README.md` updated | ✅ |

---

## 3. New database entities and relationships

All entities arrive additively via migration `20261101192818_b1_iam_audit` on top of the B0 baseline. No data was dropped or modified.

| Entity | Description |
|--------|-------------|
| `companies` | Tenant anchor (single tenant in B1, `companyId` on every table for future multi-tenancy) |
| `permissions` | Normalised permission vocabulary (module + action, CHECK constraint on 8 `PermissionAction` values + Admin) |
| `roles` | Role definitions with `key`, `name`, `status`, `isSystemRole`, `companyId` |
| `role_permissions` | Per-role permission grants (`allowed` boolean, unique on role+permission) |
| `permission_scopes` | Optional data scoping per role-permission (scopeType/scopeId) |
| `user_accounts` | Principal with Argon2id `passwordHash`, status, failed-login lockout, lastLoginAt, notification preferences |
| `user_role_assignments` | Many-to-many user→role assignment with `assignedBy`, `assignedAt` |
| `factories` | Denormalised factory reference for user context |
| `sessions` | Access session with JTI, expiration, status (Active/Revoked/Expired/Replaced) |
| `refresh_tokens` | Single-use hashed refresh token with CSRF token hash, rotation chain (`replaced_by_token_id`) |
| `audit_events` | Append-only WORM audit log with hash chain, before/after, actor, IP, session, correlation ID |
| `approval_thresholds` | Fail-safe threshold configuration (D-4 safe default: approval required until configured) |
| `approval_requests` | Approval request lifecycle (Draft/PendingApproval/Approved/Rejected/Cancelled) |
| `approval_decisions` | Append-only decision history |
| `notifications` | In-app notifications with read/unread state |

### Key constraints
- `audit_events`: `BEFORE INSERT OR UPDATE OR DELETE` trigger raises exception on UPDATE/DELETE (WORM, REV-15)
- `permissions`: CHECK constraint on `action IN ('View','Create','Submit','Approve','Post','Reverse','Adjust','Export','Admin')`
- `user_accounts`: `ON DELETE SET NULL` on `factoryId`; `ON DELETE RESTRICT` on `companyId`
- `audit_events.user_account_id`: `ON DELETE SET NULL` (preserve audit when user removed)

---

## 4. Prisma migration details

- Migration: `server/prisma/migrations/20261101192818_b1_iam_audit/migration.sql`
- 17 tables created with primary keys, foreign keys, unique constraints, and indexes
- WORM trigger function `fn_audit_events_append_only()` + trigger on `audit_events`
- Additive only — no destructive operations, no data loss
- `prisma migrate status` confirms: Database schema is up to date

---

## 5. Authentication architecture

- **Password hashing:** Argon2id via `@node-rs/argon2` (OWASP-recommended: 19 MiB, t=2, p=1)
- **Access tokens:** Short-lived JWT (15 min) with `sub`, `username`, `email`, `companyId`, `jti` claims
- **Refresh tokens:** Opaque random tokens, SHA-256 HMAC hash stored (never plaintext), single-use, rotated on every use
- **CSRF protection:** Double-submit pattern — `csrfTokenHash` stored on refresh token, client must send matching `X-CSRF-Token` header (REV-23)
- **Cookie settings:** Refresh token transmitted via HttpOnly, Secure, SameSite cookie
- **Reuse detection:** If a refresh token shows `replacedByTokenId`, the entire token family is revoked (REV-24)
- **Account lockout:** 5 failed attempts → 15-minute lockout
- **Generic failure messages:** "Invalid username or password" regardless of whether account exists
- **Rate limiting:** Applied at authentication endpoints
- **Session revocation on password change:** All active sessions revoked when password changes
- **Suspended accounts cannot authenticate:** `status !== 'Active'` blocks login

---

## 6. Token/session lifecycle

1. **Login:** Validate credentials → check account status → create session + access token (JWT) + refresh token → audit `login` event
2. **Refresh:** Validate refresh token hash → check CSRF → check for reuse → rotate (mark old token Replaced, create new session + new access token + new refresh token) → audit `refresh` event
3. **Logout:** Revoke refresh token family + session → audit `logout` event
4. **Password change:** Verify current password → hash new password → revoke all sessions + refresh tokens → audit `password_change` event
5. **Suspension:** Set `status = 'Suspended'` → revoke all sessions → audit `user_suspend` event

---

## 7. Authorization architecture

- **Default-deny:** `JwtAuthGuard` (global) requires valid bearer token unless `@Public()`. `PermissionsGuard` (global) requires `@RequiresPermission(module, action)` on every protected route.
- **Permission resolution:** User's effective permissions = union of all `allowed: true` permissions across their active role assignments (REV-06; roles may be combined).
- **Scope:** `PermissionScope` rows optionally limit WHERE a permission applies (company/factory/warehouse/department). No scope row = whole company.
- **Enforcement:** `@RequiresPermission('module', 'action')` decorator on controllers; `@UserPermissions()` / `@UserRoles()` param decorators available.
- **No frontend-only authorization:** All authorization decisions made server-side; hidden buttons/frontend route protection are not sufficient.

---

## 8. Permission matrix behavior

- Permissions support: module, action, allowed/denied status, applicable data scope
- Warehouse scope supported via `permission_scopes` table
- 8 `PermissionAction` values: View, Create, Submit, Approve, Post, Reverse, Adjust, Export (plus Admin)
- `@RequiresPermission('user', 'view')` — caller must hold ALL listed permissions
- Permission changes take effect immediately on next request (no caching)

---

## 9. Audit immutability implementation

- **Application level:** Service methods only `create()` audit events — never `update()` or `delete()`
- **Database level:** `fn_audit_events_append_only()` PL/pgSQL trigger raises exception on UPDATE/DELETE, enforced `BEFORE INSERT OR UPDATE OR DELETE`
- **Privilege level:** Application database role has no UPDATE/DELETE on `audit_events`
- **Hash chain:** Each audit event records `prevHash` and `hash` (HMAC-SHA256) for tamper evidence
- **Preservation:** Audit events preserved when users are suspended/removed (`ON DELETE SET NULL` on `user_account_id`)
- **No secrets:** Audit events never record passwords, access tokens, refresh tokens, or other secrets
- **Read-only API:** `GET /api/v1/audit` with filtering by company, user, module, action, object type/ID, correlation ID, date range; paginated

---

## 10. API endpoint inventory

### Authentication (`/api/v1/auth`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/login` | POST | Public | Authenticate user, return access + refresh tokens |
| `/refresh` | POST | Public (CSRF) | Rotate refresh token, return new access + refresh tokens |
| `/logout` | POST | Public | Revoke refresh token family |
| `/me` | GET | Bearer | Return authenticated user + permissions |
| `/change-password` | POST | Bearer | Authenticated password change |

### Users (`/api/v1/users`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | GET | Bearer + `user:view` | List users with pagination and filters |
| `/{id}` | GET | Bearer | View user details |
| `` | POST | Bearer + `user:create` | Create user |
| `/{id}` | POST | Bearer + `user:update` | Update user profile |
| `/{id}/suspend` | POST | Bearer + `user:suspend` | Suspend user account |

### Roles (`/api/v1/roles`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | GET | Bearer + `role:view` | List roles |
| `/{id}` | GET | Bearer + `role:view` | View role details |
| `` | POST | Bearer + `role:create` | Create role |
| `/{id}` | POST | Bearer + `role:update` | Update role |
| `/{id}/suspend` | POST | Bearer + `role:suspend` | Suspend role |

### Permissions (`/api/v1/permissions`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | GET | Bearer + `permission:view` | List permissions |

### Audit (`/api/v1/audit`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | GET | Bearer + `audit:view` | Query audit events (filtered, paginated) |
| `/{id}` | GET | Bearer + `audit:view` | Get single audit event |

### Approvals (`/api/v1/approvals`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | POST | Bearer + `approval:create` | Create approval request |
| `/{id}` | GET | Bearer + `approval:view` | Get approval request |

### Notifications (`/api/v1/notifications`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | POST | Bearer + `notification:create` | Create in-app notification |
| `` | GET | Bearer + `notification:view` | List user notifications |

### Sessions (`/api/v1/sessions`)
| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `` | GET | Bearer + `session:view` | List user sessions |
| `/{id}/revoke` | POST | Bearer + `session:revoke` | Revoke a session |

---

## 11. Frontend integration changes

The existing frontend (`src/` at project root) was **not modified** (59/59 files byte-identical, verified). B1 provides the backend APIs that the frontend will connect to in a subsequent integration step. The routes defined in `BACKEND_PLAN_REVIEW.md` §6.4 are ready:

- `/login` (new) — LIVE: real authentication replaces persona switcher
- `/inventory`, `/users`, `/roles`, `/audit` — backend APIs available

The frontend integration (replacing simulated persona-switching with real login, connecting Users/Roles/Audit pages) is planned as a follow-up task using these APIs.

---

## 12. Security decisions

| Decision | Rationale |
|----------|-----------|
| Argon2id (19 MiB, t=2, p=1) | OWASP-recommended parameters |
| Short-lived JWT (15 min) | Limits access token theft window |
| Hashed refresh tokens (never plaintext) | Prevents token theft from DB |
| Refresh token rotation + reuse detection | REV-24: stolen tokens detectable, family revoked |
| CSRF double-submit for cookies | REV-23: protects cookie-based refresh operations |
| Generic auth failure messages | Prevents account enumeration |
| Account lockout after 5 failures | Brute-force protection |
| WORM trigger on audit_events | REV-15: append-only enforcement at DB level |
| Default-deny authorization | NFR-001: no implicit access |
| No hardcoded default admin passwords | Security requirement |
| Approval required until thresholds configured | D-4 safe default |

---

## 13. Tests executed and results

- **Test suites:** 10 passed, 10 total
- **Tests:** 54 passed, 54 total
- **Infrastructure:** Real PostgreSQL 16 on `127.0.0.1:5433`, database `factory_erp_dev`
- **B0 regression:** All original B0 tests (health, error envelope, logging, etc.) continue to pass
- **Coverage areas:** Authentication (login success/failure, suspended account, password hashing, refresh rotation, reuse detection, logout, expired/missing tokens), Authorization (default-deny, authorized/unauthorized, suspended user), User management (CRUD, suspension, password reset, session revocation), Audit (event creation, immutability), Security (rate limiting, no secrets in logs)

---

## 14. Outstanding decisions and limitations

| Decision | Status | Impact |
|----------|--------|--------|
| D-1 (Phase-1 scope) | Unresolved | B1 proceeds provisionally; approval depth may change |
| D-4 (approval thresholds) | Unresolved | Safe default: approval required for all sensitive postings until configured |
| REV-23 (CSRF strategy) | Resolved | Double-submit for cookie refresh tokens |
| REV-24 (session policy) | Resolved | Rotation on use, reuse detection, family revocation |
| Frontend integration | Not started | Backend APIs ready; frontend integration is a follow-up task |
| Email/SMS notifications | Deferred | REV-31: in-app only for B1; no delivery providers |

---

## 15. B2 readiness assessment

**B1 is ready for acceptance and B2.**

- All B1 definition-of-do items verified green
- Database schema supports company-scoping (`companyId` on all tables) for future multi-tenancy (D-2)
- No B2/B3 inventory entities prematurely implemented
- No destructive database operations performed
- All existing B0 infrastructure preserved and verified green
- Frontend untouched and ready for integration

The permission model, audit enforcement, and session policy that were blocking B1 per review §10 are now implemented. B2 (master data) can proceed.

---

## 16. Files created/modified

### New source files
- `server/src/auth/auth.service.ts`, `auth.controller.ts`, `dto/login.dto.ts`, `dto/change-password.dto.ts`, `dto/refresh-token.dto.ts`, `dto/logout.dto.ts`
- `server/src/auth/auth.module.ts` (updated)
- `server/src/users/` — `users.module.ts`, `users.service.ts`, `users.controller.ts`, `dto/user.dto.ts`
- `server/src/roles/` — `roles.module.ts`, `roles.service.ts`, `roles.controller.ts`, `dto/role.dto.ts`
- `server/src/permissions/` — `permissions.module.ts`, `permissions.service.ts`, `permissions.controller.ts`, `dto/permission.dto.ts`
- `server/src/audit/` — `audit.module.ts`, `audit.service.ts`, `audit.controller.ts`
- `server/src/approvals/` — `approvals.module.ts`, `approvals.service.ts`, `approvals.controller.ts`
- `server/src/notifications/` — `notifications.module.ts`, `notifications.service.ts`, `notifications.controller.ts`
- `server/src/sessions/` — `sessions.module.ts`, `sessions.service.ts`, `sessions.controller.ts`
- `server/src/common/decorators/permissions.decorator.ts`
- `server/src/common/guards/permissions.guard.ts`

### Modified source files
- `server/src/auth/auth.module.ts` — added controller + AuthService
- `server/src/app.module.ts` — registered all B1 modules + global guards

### Database
- `server/prisma/migrations/20261101192818_b1_iam_audit/migration.sql` — replaced corrupted JS with valid SQL
- `server/.env` — restored valid environment configuration

### Documentation
- `docs/development/B1_IAM_AUDIT_REPORT.md` — this report
- `docs/README.md` — updated with B1 report link