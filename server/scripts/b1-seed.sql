-- B1 idempotent seed - generated via Node
-- Company ID: comp-aster-mfg

insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('comp-aster-mfg-factory-01', 'FAC-01', 'Aster Stamping Plant #1', 'comp-aster-mfg', now(), now())
on conflict ("companyId", code) do update set "name" = excluded."name", "updated_at" = now();

insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")
values
  ('comp-aster-mfg-perm-auth-login', 'auth.login', 'auth', $$View$$, 'View auth status', 'See own authentication state', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-auth-change_password', 'auth.change_password', 'auth', $$Submit$$, 'Change own password', 'Submit a password-change request', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-auth-revoke_session', 'auth.revoke_session', 'auth', $$Post$$, 'Revoke own session', 'Revoke a session that belongs to the acting user', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-view', 'user.view', 'user', $$View$$, 'View users', 'List and view user accounts', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-create', 'user.create', 'user', $$Create$$, 'Create user', 'Create a new user account', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-update', 'user.update', 'user', $$Update$$, 'Update user', 'Update a user profile', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-suspend', 'user.suspend', 'user', $$Post$$, 'Suspend user', 'Suspend / deactivate a user account', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-activate', 'user.activate', 'user', $$Post$$, 'Activate user', 'Activate a suspended user account', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-reset_password', 'user.reset_password', 'user', $$Post$$, 'Reset user password', 'Administrative password reset', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-revoke_session', 'user.revoke_session', 'user', $$Post$$, 'Revoke a user session', 'Revoke an active session for another user', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-revoke_sessions', 'user.revoke_sessions', 'user', $$Post$$, 'Revoke user sessions', 'Revoke all active sessions for a user', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-assign_role', 'user.assign_role', 'user', $$Post$$, 'Assign role', 'Assign / revoke a role from a user', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-user-view_sessions', 'user.view_sessions', 'user', $$View$$, 'View user sessions', 'List active sessions for a user', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-view', 'role.view', 'role', $$View$$, 'View roles', 'List and view roles', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-create', 'role.create', 'role', $$Create$$, 'Create role', 'Create a new role', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-update', 'role.update', 'role', $$Update$$, 'Update role', 'Update a role (name/description/status)', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-delete', 'role.delete', 'role', $$Delete$$, 'Delete role', 'Delete a custom role (not a system role)', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-grant_permission', 'role.grant_permission', 'role', $$Post$$, 'Grant permission', 'Grant a permission to a role', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-role-revoke_permission', 'role.revoke_permission', 'role', $$Post$$, 'Revoke permission', 'Revoke a permission from a role', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-approval-view', 'approval.view', 'approval', $$View$$, 'View approvals', 'View approval requests', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-approval-create', 'approval.create', 'approval', $$Create$$, 'Create approval request', 'Create/submit an approval request', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-approval-approve', 'approval.approve', 'approval', $$Approve$$, 'Approve request', 'Approve a pending approval request', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-approval-reject', 'approval.reject', 'approval', $$Post$$, 'Reject request', 'Reject a pending approval request', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-approval-threshold_admin', 'approval.threshold_admin', 'approval', $$Admin$$, 'Manage approval thresholds', 'Create/update approval thresholds (admin action)', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-notification-view', 'notification.view', 'notification', $$View$$, 'View notifications', 'View own notifications', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-notification-mark_read', 'notification.mark_read', 'notification', $$Post$$, 'Mark notifications read', 'Mark notifications as read', 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-perm-audit-view', 'audit.view', 'audit', $$View$$, 'View audit trail', 'View the append-only audit log', 'comp-aster-mfg', now(), now())
on conflict (id) do nothing;

insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")
values
  ('comp-aster-mfg-role-administrator', 'administrator', 'Administrator', 'Full platform administration. Holds every base permission.', 'Active', true, 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-role-factory_manager', 'factory_manager', 'Factory Manager', 'Manages a factory: users, roles, approvals within their plant.', 'Active', false, 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-role-operator', 'operator', 'Operator', 'Base operatives: can view relevant modules and submit work.', 'Active', false, 'comp-aster-mfg', now(), now()),
  ('comp-aster-mfg-role-auditor', 'auditor', 'Auditor', 'Read-only access to the audit trail and approved reports.', 'Active', true, 'comp-aster-mfg', now(), now())
on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;

-- Administrator: all permissions
insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), r.id, p.id, true, now()
from (select id from roles where key='administrator') r
cross join permissions p where p."companyId"='comp-aster-mfg'
on conflict ("roleId", "permissionId") do nothing;

-- Factory Manager: all except admin-only
insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), fm.id, p.id, true, now()
from (select id from roles where key='factory_manager') fm
cross join permissions p where p."companyId"='comp-aster-mfg'
  and p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')
on conflict ("roleId", "permissionId") do nothing;

-- Operator: view + submit only
insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), op.id, p.id, true, now()
from (select id from roles where key='operator') op
cross join permissions p where p."companyId"='comp-aster-mfg'
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')
on conflict ("roleId", "permissionId") do nothing;

-- Auditor: view only
insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), au.id, p.id, true, now()
from (select id from roles where key='auditor') au
cross join permissions p where p."companyId"='comp-aster-mfg'
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')
on conflict ("roleId", "permissionId") do nothing;

-- Assign Administrator role to bootstrap admin
insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")
select gen_random_uuid(), 'comp-aster-mfg-user-admin', r.id, now(), null, 'comp-aster-mfg'
from roles r where r.key = 'administrator'
on conflict ("userId", "roleId") do nothing;

-- Bootstrap administrator account
insert into user_accounts (id, "companyId", "factoryId", email, username, "full_name", status, "password_hash", "password_salt", "email_verified", "email_verified_at", "password_changed_at", "last_login_at", "last_active_at", department, "assigned_manager_name", "notify_approvals", "notify_low_stock", "notify_quality_alerts", "notify_production_delays", "created_at", "updated_at")
values ('comp-aster-mfg-user-admin', 'comp-aster-mfg', 'comp-aster-mfg-factory-01', 'admin@ Aster-mfg.example.com', 'admin', 'Admin (dev bootstrap)', 'Active', '', null, true, now(), now(), now(), now(), 'Operations', 'Admin (Self)', true, true, true, true, now(), now())
on conflict ("companyId", username) do update set
  "factoryId" = excluded."factoryId",
  "full_name" = excluded."full_name",
  status = excluded.status,
  "email_verified" = excluded."email_verified",
  "email_verified_at" = excluded."email_verified_at",
  "password_changed_at" = excluded."password_changed_at",
  "last_login_at" = excluded."last_login_at",
  "last_active_at" = excluded."last_active_at",
  department = excluded.department,
  "assigned_manager_name" = excluded."assigned_manager_name",
  "updated_at" = now();

-- Done. Admin password must be set via /auth/change-password or admin reset after first login.