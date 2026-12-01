const fs = require('fs');

const COMPANY_ID = 'comp-aster-mfg';
const FACTORY_ID = COMPANY_ID + '-factory-01';
const ADMIN_ID = COMPANY_ID + '-user-admin';

// PermissionAction enum values. Use dollar-quoted $$Word$$ for ALL action
// values since bare identifiers cause syntax errors in psql INSERT VALUES
// for these enum values (reserved words like Create, and others).
function actionLit(action) {
  return '$$' + action + '$$';
}

const PERMISSIONS = [
  ['auth.login', 'auth', 'View', 'View auth status', 'See own authentication state'],
  ['auth.change_password', 'auth', 'Submit', 'Change own password', 'Submit a password-change request'],
  ['auth.revoke_session', 'auth', 'Post', 'Revoke own session', 'Revoke a session that belongs to the acting user'],
  ['user.view', 'user', 'View', 'View users', 'List and view user accounts'],
  ['user.create', 'user', 'Create', 'Create user', 'Create a new user account'],
  ['user.update', 'user', 'Update', 'Update user', 'Update a user profile'],
  ['user.suspend', 'user', 'Post', 'Suspend user', 'Suspend / deactivate a user account'],
  ['user.activate', 'user', 'Post', 'Activate user', 'Activate a suspended user account'],
  ['user.reset_password', 'user', 'Post', 'Reset user password', 'Administrative password reset'],
  ['user.revoke_session', 'user', 'Post', 'Revoke a user session', 'Revoke an active session for another user'],
  ['user.revoke_sessions', 'user', 'Post', 'Revoke user sessions', 'Revoke all active sessions for a user'],
  ['user.assign_role', 'user', 'Post', 'Assign role', 'Assign / revoke a role from a user'],
  ['user.view_sessions', 'user', 'View', 'View user sessions', 'List active sessions for a user'],
  ['role.view', 'role', 'View', 'View roles', 'List and view roles'],
  ['role.create', 'role', 'Create', 'Create role', 'Create a new role'],
  ['role.update', 'role', 'Update', 'Update role', 'Update a role (name/description/status)'],
  ['role.delete', 'role', 'Delete', 'Delete role', 'Delete a custom role (not a system role)'],
  ['role.grant_permission', 'role', 'Post', 'Grant permission', 'Grant a permission to a role'],
  ['role.revoke_permission', 'role', 'Post', 'Revoke permission', 'Revoke a permission from a role'],
  ['approval.view', 'approval', 'View', 'View approvals', 'View approval requests'],
  ['approval.create', 'approval', 'Create', 'Create approval request', 'Create/submit an approval request'],
  ['approval.approve', 'approval', 'Approve', 'Approve request', 'Approve a pending approval request'],
  ['approval.reject', 'approval', 'Post', 'Reject request', 'Reject a pending approval request'],
  ['approval.threshold_admin', 'approval', 'Admin', 'Manage approval thresholds', 'Create/update approval thresholds (admin action)'],
  ['notification.view', 'notification', 'View', 'View notifications', 'View own notifications'],
  ['notification.mark_read', 'notification', 'Post', 'Mark notifications read', 'Mark notifications as read'],
  ['audit.view', 'audit', 'View', 'View audit trail', 'View the append-only audit log'],
];

const ROLES = [
  ['administrator', 'Administrator', 'Full platform administration. Holds every base permission.', 'Active', true],
  ['factory_manager', 'Factory Manager', 'Manages a factory: users, roles, approvals within their plant.', 'Active', false],
  ['operator', 'Operator', 'Base operatives: can view relevant modules and submit work.', 'Active', false],
  ['auditor', 'Auditor', 'Read-only access to the audit trail and approved reports.', 'Active', true],
];

function esc(s) {
  return String(s).replace(/'/g, "''");
}

const lines = [];
lines.push('-- B1 idempotent seed — generated via Node');
lines.push('-- Company ID: ' + COMPANY_ID);
lines.push('');

// 1. Factory
lines.push(`insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('${FACTORY_ID}', 'FAC-01', 'Aster Stamping Plant #1', '${COMPANY_ID}', now(), now())
on conflict ("companyId", code) do update set "name" = excluded."name", "updated_at" = now();
`);

// 2. Permissions: dollar-quoted enum literals
lines.push(`insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")
values`);
const permLines = PERMISSIONS.map(([code, module, action, name, desc]) => {
  const id = `${COMPANY_ID}-perm-${code.replace(/\./g, '-')}`;
  const act = actionLit(action);
  return `  ('${id}', '${code}', '${module}', ${act}, '${esc(name)}', '${esc(desc)}', '${COMPANY_ID}', now(), now())`;
});
lines.push(permLines.join(',\n'));
lines.push('on conflict (id) do nothing;\n');

// 3. Roles
lines.push(`insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")
values`);
const roleLines = ROLES.map(([key, name, desc, status, isSys]) => {
  const id = `${COMPANY_ID}-role-${key}`;
  return `  ('${id}', '${key}', '${esc(name)}', '${esc(desc)}', '${status}', ${isSys}, '${COMPANY_ID}', now(), now())`;
});
lines.push(roleLines.join(',\n'));
lines.push('on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;\n');

// 4. Role-permission grants
lines.push('-- Administrator: all permissions');
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), r.id, p.id, true, now()
from (select id from roles where key='administrator') r
cross join permissions p where p."companyId"='${COMPANY_ID}'
on conflict ("roleId", "permissionId") do nothing;
`);
lines.push('-- Factory Manager: all except admin-only');
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), fm.id, p.id, true, now()
from (select id from roles where key='factory_manager') fm
cross join permissions p where p."companyId"='${COMPANY_ID}'
  and p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')
on conflict ("roleId", "permissionId") do nothing;
`);
lines.push('-- Operator: view + submit only');
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), op.id, p.id, true, now()
from (select id from roles where key='operator') op
cross join permissions p where p."companyId"='${COMPANY_ID}'
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')
on conflict ("roleId", "permissionId") do nothing;
`);
lines.push('-- Auditor: view only');
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), au.id, p.id, true, now()
from (select id from roles where key='auditor') au
cross join permissions p where p."companyId"='${COMPANY_ID}'
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')
on conflict ("roleId", "permissionId") do nothing;
`);
lines.push('');

// 5. Admin role assignment
lines.push('-- Assign Administrator role to bootstrap admin');
lines.push(`insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")
select gen_random_uuid(), '${ADMIN_ID}', r.id, now(), null, '${COMPANY_ID}'
from roles r where r.key = 'administrator'
on conflict ("userId", "roleId") do nothing;
`);
lines.push('');

// 6. Admin user account
lines.push('-- Bootstrap administrator account');
lines.push(`insert into user_accounts (id, "companyId", "factoryId", email, username, "full_name", status, "password_hash", "password_salt", "email_verified", "email_verified_at", "password_changed_at", "last_login_at", "last_active_at", department, "assigned_manager_name", "notify_approvals", "notify_low_stock", "notify_quality_alerts", "notify_production_delays", "created_at", "updated_at")
values ('${ADMIN_ID}', '${COMPANY_ID}', '${FACTORY_ID}', 'admin@ Aster-mfg.example.com', 'admin', 'Admin (dev bootstrap)', 'Active', '', null, true, now(), now(), now(), now(), 'Operations', 'Admin (Self)', true, true, true, true, now(), now())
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
`);
lines.push('');
lines.push('-- Done. Admin password must be set via /auth/change-password or admin reset after first login.');

const out = lines.join('\n');
fs.writeFileSync('/tmp/fix-seed-final.sql', out);
console.log('Wrote /tmp/fix-seed-final.sql, ' + out.length + ' bytes, ' + lines.length + ' lines');
