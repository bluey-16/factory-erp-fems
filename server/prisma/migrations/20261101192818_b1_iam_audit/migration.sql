-- ===========================================================================
-- B1 — Identity, Access Management & Audit (Phase B1)
-- FEMS-PLAN-BACKEND-001 §7.1 + FEMS-REVIEW-BACKEND-001 corrections
--
-- This migration arrives ADDITIVELY on top of the B0 baseline migration
-- (20261101000000_init). No destructive operations; no data is dropped.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Tenant anchor
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS companies (
    id        TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    code      TEXT NOT NULL UNIQUE,
    name      TEXT NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- Factory (denormalised reference for B1 user context)
-- Must be created BEFORE user_accounts which references it
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS factories (
    id           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    code         TEXT NOT NULL,
    name         TEXT NOT NULL,
    companyId    TEXT NOT NULL,
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT factories_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT factories_companyId_code_key UNIQUE (companyId, code)
);

-- ---------------------------------------------------------------------------
-- Permission model — normalised (REVIEW REV-06)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS permissions (
    id          TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    code        TEXT NOT NULL,
    module      TEXT NOT NULL,
    action      TEXT NOT NULL CHECK (action IN ('View','Create','Submit','Approve','Post','Reverse','Adjust','Export','Admin')),
    name        TEXT NOT NULL,
    description TEXT,
    companyId   TEXT NOT NULL,
    created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT permissions_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT permissions_companyId_module_action_key UNIQUE (companyId, module, action)
) ;

CREATE INDEX IF NOT EXISTS idx_permissions_companyId_module_action ON permissions(companyId, module, action);

-- ---------------------------------------------------------------------------
-- Role
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    key          TEXT NOT NULL UNIQUE,
    name         TEXT NOT NULL,
    description  TEXT,
    status       TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Suspended','Disabled')),
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
    companyId    TEXT NOT NULL,
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT roles_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_roles_companyId ON roles(companyId);

-- ---------------------------------------------------------------------------
-- RolePermission — per-role permission allowance
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS role_permissions (
    id           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    roleId       TEXT NOT NULL,
    permissionId TEXT NOT NULL,
    allowed      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT role_permissions_roleId_fkey FOREIGN KEY (roleId) REFERENCES roles(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT role_permissions_permissionId_fkey FOREIGN KEY (permissionId) REFERENCES permissions(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT role_permissions_roleId_permissionId_key UNIQUE (roleId, permissionId)
);

-- ---------------------------------------------------------------------------
-- PermissionScope — per-role, per-permission data scoping
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS permission_scopes (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    rolePermissionId TEXT NOT NULL UNIQUE,
    scopeType        TEXT NOT NULL,
    scopeId          TEXT NOT NULL,
    created_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT permission_scopes_rolePermissionId_fkey FOREIGN KEY (rolePermissionId) REFERENCES role_permissions(id) ON UPDATE CASCADE ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- UserAccount — the principal
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_accounts (
    id        TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    username  TEXT NOT NULL,
    email     TEXT NOT NULL,
    full_name TEXT NOT NULL,
    companyId TEXT NOT NULL,
    password_hash TEXT,
    password_salt TEXT,
    status    TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Suspended','Disabled')),
    password_changed_at TIMESTAMP(3),
    password_last_failed_at TIMESTAMP(3),
    consecutive_failed_logins INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMP(3),
    department TEXT,
    factoryId TEXT,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified_at TIMESTAMP(3),
    last_login_at TIMESTAMP(3),
    last_active_at TIMESTAMP(3),
    assigned_manager_id TEXT,
    assigned_manager_name TEXT,
    notify_approvals BOOLEAN NOT NULL DEFAULT TRUE,
    notify_low_stock BOOLEAN NOT NULL DEFAULT TRUE,
    notify_quality_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    notify_production_delays BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_accounts_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT user_accounts_factoryId_fkey FOREIGN KEY (factoryId) REFERENCES factories(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT user_accounts_companyId_username_key UNIQUE (companyId, username),
    CONSTRAINT user_accounts_companyId_email_key UNIQUE (companyId, email)
);

CREATE INDEX IF NOT EXISTS idx_user_accounts_companyId_status ON user_accounts(companyId, status);
CREATE INDEX IF NOT EXISTS idx_user_accounts_companyId_email ON user_accounts(companyId, email);

-- ---------------------------------------------------------------------------
-- Session — access session (REVIEW REV-24)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    userId          TEXT NOT NULL,
    companyId       TEXT NOT NULL,
    access_token_jti TEXT NOT NULL UNIQUE,
    device          TEXT,
    ip_address      TEXT,
    user_agent      TEXT,
    issued_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at      TIMESTAMP(3) NOT NULL,
    status          TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Revoked','Expired','Replaced')),
    replaced_by_session_id TEXT UNIQUE,
    replaced_at     TIMESTAMP(3),
    revoked_at      TIMESTAMP(3),
    revocation_reason TEXT,
    CONSTRAINT sessions_userId_fkey FOREIGN KEY (userId) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT sessions_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_sessions_userId_status ON sessions(userId, status);
CREATE INDEX IF NOT EXISTS idx_sessions_companyId_status ON sessions(companyId, status);
CREATE INDEX IF NOT EXISTS idx_sessions_access_token_jti ON sessions(access_token_jti);

-- ---------------------------------------------------------------------------
-- RefreshToken — single-use, hashed, rotated (REVIEW REV-24)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    sessionId       TEXT NOT NULL UNIQUE,
    companyId       TEXT NOT NULL,
    token_hash      TEXT NOT NULL UNIQUE,
    csrf_token_hash TEXT UNIQUE,
    issued_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at      TIMESTAMP(3) NOT NULL,
    status          TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Revoked','Expired','Replaced')),
    replaced_by_token_id TEXT UNIQUE,
    replaced_at     TIMESTAMP(3),
    revoked_at      TIMESTAMP(3),
    revocation_reason TEXT,
    user_account_id TEXT,
    CONSTRAINT refresh_tokens_sessionId_fkey FOREIGN KEY (sessionId) REFERENCES sessions(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT refresh_tokens_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT refresh_tokens_user_account_id_fkey FOREIGN KEY (user_account_id) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_companyId_status ON refresh_tokens(companyId, status);

-- ---------------------------------------------------------------------------
-- AuditEvent — append-only WORM (REVIEW REV-15; PRD IAM-006/007; NFR-006)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_events (
    id          TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId   TEXT NOT NULL,
    occurred_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_id     TEXT,
    actor_name  TEXT NOT NULL,
    session_id  TEXT,
    correlation_id TEXT,
    ip_address  TEXT,
    module      TEXT NOT NULL,
    action      TEXT NOT NULL,
    object_type TEXT,
    object_id   TEXT,
    object_code TEXT,
    summary     TEXT NOT NULL,
    details     JSONB,
    reason      TEXT,
    prev_hash   TEXT,
    hash        TEXT NOT NULL,
    created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_account_id TEXT,
    CONSTRAINT audit_events_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT audit_events_userAccountId_fkey FOREIGN KEY (user_account_id) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_companyId_occurred_at ON audit_events(companyId, occurred_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_companyId_userId_occurred_at ON audit_events(companyId, user_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_companyId_objectType_objectId ON audit_events(companyId, object_type, object_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_companyId_module_action_occurred_at ON audit_events(companyId, module, action, occurred_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_correlation_id ON audit_events(correlation_id);

-- ---------------------------------------------------------------------------
-- ApprovalThreshold — fail-safe threshold config (REVIEW REV-07 / D-4)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approval_thresholds (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId       TEXT NOT NULL,
    module          TEXT NOT NULL,
    action          TEXT NOT NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    min_amount      DECIMAL(12, 2),
    max_amount      DECIMAL(12, 2),
    approver_role_id TEXT,
    reason_required BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT approval_thresholds_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT approval_thresholds_approver_role_id_fkey FOREIGN KEY (approver_role_id) REFERENCES roles(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT approval_thresholds_companyId_module_action_key UNIQUE (companyId, module, action)
);

-- ---------------------------------------------------------------------------
-- ApprovalRequest — request lifecycle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approval_requests (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId       TEXT NOT NULL,
    module          TEXT NOT NULL,
    object_type     TEXT NOT NULL,
    object_id       TEXT NOT NULL,
    object_code     TEXT,
    requester_id    TEXT NOT NULL,
    amount          DECIMAL(12, 2),
    currency        TEXT,
    status          TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','PendingApproval','Approved','Rejected','Cancelled')),
    reason          TEXT,
    excluded_approval_role_ids TEXT,
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    title           TEXT,
    approval_threshold_id TEXT,
    CONSTRAINT approval_requests_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT approval_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT approval_requests_approval_threshold_id_fkey FOREIGN KEY (approval_threshold_id) REFERENCES approval_thresholds(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT approval_requests_companyId_module_object_type_object_id_key UNIQUE (companyId, module, object_type, object_id)
);

CREATE INDEX IF NOT EXISTS idx_approval_requests_companyId_status_created_at ON approval_requests(companyId, status, created_at);
CREATE INDEX IF NOT EXISTS idx_approval_requests_requester_id_status ON approval_requests(requester_id, status);

-- ---------------------------------------------------------------------------
-- ApprovalDecision — append-only decision history
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approval_decisions (
    id        TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    requestId TEXT NOT NULL,
    companyId TEXT NOT NULL,
    deciderId TEXT NOT NULL,
    decision  TEXT NOT NULL CHECK (decision IN ('Approve','Reject','Cancel')),
    comment   TEXT,
    reason    TEXT,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT approval_decisions_requestId_fkey FOREIGN KEY (requestId) REFERENCES approval_requests(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT approval_decisions_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT approval_decisions_deciderId_fkey FOREIGN KEY (deciderId) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_approval_decisions_requestId ON approval_decisions(requestId);

-- ---------------------------------------------------------------------------
-- Notification — in-app only (REVIEW REV-31 defers delivery tracking)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id              TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    companyId       TEXT NOT NULL,
    userId          TEXT NOT NULL,
    category        TEXT NOT NULL,
    severity        TEXT NOT NULL DEFAULT 'info',
    title           TEXT NOT NULL,
    body            TEXT NOT NULL,
    link_route      TEXT,
    read_at         TIMESTAMP(3),
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approval_request_id TEXT,
    CONSTRAINT notifications_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT notifications_userId_fkey FOREIGN KEY (userId) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT notifications_approval_request_id_fkey FOREIGN KEY (approval_request_id) REFERENCES approval_requests(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_notifications_userId_readAt_created_at ON notifications(userId, read_at, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_userId_created_at ON notifications(userId, created_at);

-- ---------------------------------------------------------------------------
-- UserRoleAssignment — role assignment
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_role_assignments (
    id         TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    userId     TEXT NOT NULL,
    roleId     TEXT NOT NULL,
    assigned_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    assigned_by TEXT,
    companyId  TEXT NOT NULL,
    CONSTRAINT user_role_assignments_userId_fkey FOREIGN KEY (userId) REFERENCES user_accounts(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT user_role_assignments_roleId_fkey FOREIGN KEY (roleId) REFERENCES roles(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT user_role_assignments_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT user_role_assignments_userId_roleId_key UNIQUE (userId, roleId)
);

-- ---------------------------------------------------------------------------
-- WORM trigger for audit_events (REVIEW REV-15)
-- Defence in depth: trigger rejects UPDATE/DELETE even if privileges are widened.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_audit_events_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'audit_events is append-only: UPDATE is not permitted';
  ELSIF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'audit_events is append-only: DELETE is not permitted';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_events_append_only ON audit_events;
CREATE TRIGGER audit_events_append_only
  BEFORE INSERT OR UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION fn_audit_events_append_only();

-- ===========================================================================
-- End of B1 migration
-- ===========================================================================