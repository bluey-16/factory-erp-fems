const fs = require('fs');

const COMPANY_ID = 'comp-aster-mfg';
const FACTORY_ID = COMPANY_ID + '-factory-01';
const ADMIN_ID = COMPANY_ID + '-user-admin';

// PermissionAction enum values: use dollar-quoted $$Word$$ for ALL values
// so reserved words (Create, Update, Delete, Export, etc.) parse correctly.
function actionLit(a) {
  return '$$' + a + '$$';
}

function esc(s) {
  return String(s).replace(/'/g, "''");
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

const L = [];
L.push('-- B1 idempotent seed - generated via Node');
L.push('-- Company ID: ' + COMPANY_ID);
L.push('');

// 1. Factory
L.push('insert into factories (id, code, "name", "companyId", "created_at", "updated_at")');
L.push("values ('" + FACTORY_ID + "', 'FAC-01', 'Aster Stamping Plant #1', '" + COMPANY_ID + "', now(), now())");
L.push('on conflict ("companyId", code) do update set "name" = excluded."name", "updated_at" = now();');
L.push('');

// 2. Permissions
L.push('insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")');
L.push('values');
const permLines = PERMISSIONS.map(([code, module, action, name, desc]) => {
  const id = COMPANY_ID + '-perm-' + code.replace(/\./g, '-');
  return '  (\'' + id + "', '" + code + "', '" + module + "', " + actionLit(action) + ", '" + esc(name) + "', '" + esc(desc) + "', '" + COMPANY_ID + "', now(), now())";
});
L.push(permLines.join(',\n'));
L.push('on conflict (id) do nothing;');
L.push('');

// 3. Roles
L.push('insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")');
L.push('values');
const roleLines = ROLES.map(([key, name, desc, status, isSys]) => {
  const id = COMPANY_ID + '-role-' + key;
  return '  (\'' + id + "', '" + key + "', '" + esc(name) + "', '" + esc(desc) + "', '" + status + "', " + isSys + ", '" + COMPANY_ID + "', now(), now())";
});
L.push(roleLines.join(',\n'));
L.push('on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;');
L.push('');

// 4. Role-permission grants
L.push('-- Administrator: all permissions');
L.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
L.push('select gen_random_uuid(), r.id, p.id, true, now()');
L.push("from (select id from roles where key='administrator') r");
L.push("cross join permissions p where p.\"companyId\"='" + COMPANY_ID + "'");
L.push('on conflict ("roleId", "permissionId") do nothing;');
L.push('');

L.push('-- Factory Manager: all except admin-only');
L.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
L.push('select gen_random_uuid(), fm.id, p.id, true, now()');
L.push("from (select id from roles where key='factory_manager') fm");
L.push("cross join permissions p where p.\"companyId\"='" + COMPANY_ID + "'");
L.push("  and p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')");
L.push('on conflict ("roleId", "permissionId") do nothing;');
L.push('');

L.push('-- Operator: view + submit only');
L.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
L.push('select gen_random_uuid(), op.id, p.id, true, now()');
L.push("from (select id from roles where key='operator') op");
L.push("cross join permissions p where p.\"companyId\"='" + COMPANY_ID + "'");
L.push("  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')");
L.push('on conflict ("roleId", "permissionId") do nothing;');
L.push('');

L.push('-- Auditor: view only');
L.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
L.push('select gen_random_uuid(), au.id, p.id, true, now()');
L.push("from (select id from roles where key='auditor') au");
L.push("cross join permissions p where p.\"companyId\"='" + COMPANY_ID + "'");
L.push("  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')");
L.push('on conflict ("roleId", "permissionId") do nothing;');
L.push('');

// 5. Admin role assignment
L.push('-- Assign Administrator role to bootstrap admin');
L.push('insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")');
L.push("select gen_random_uuid(), '" + ADMIN_ID + "', r.id, now(), null, '" + COMPANY_ID + "'");
L.push("from roles r where r.key = 'administrator'");
L.push('on conflict ("userId", "roleId") do nothing;');
L.push('');

// 6. Admin user account
L.push('-- Bootstrap administrator account');
L.push('insert into user_accounts (id, "companyId", "factoryId", email, username, "full_name", status, "password_hash", "password_salt", "email_verified", "email_verified_at", "password_changed_at", "last_login_at", "last_active_at", department, "assigned_manager_name", "notify_approvals", "notify_low_stock", "notify_quality_alerts", "notify_production_delays", "created_at", "updated_at")');
L.push("values ('" + ADMIN_ID + "', '" + COMPANY_ID + "', '" + FACTORY_ID + "', 'admin@ Aster-mfg.example.com', 'admin', 'Admin (dev bootstrap)', 'Active', '', null, true, now(), now(), now(), now(), 'Operations', 'Admin (Self)', true, true, true, true, now(), now())");
L.push('on conflict ("companyId", username) do update set');
L.push('  "factoryId" = excluded."factoryId",');
L.push('  "full_name" = excluded."full_name",');
L.push('  status = excluded.status,');
L.push('  "email_verified" = excluded."email_verified",');
L.push('  "email_verified_at" = excluded."email_verified_at",');
L.push('  "password_changed_at" = excluded."password_changed_at",');
L.push('  "last_login_at" = excluded."last_login_at",');
L.push('  "last_active_at" = excluded."last_active_at",');
L.push('  department = excluded.department,');
L.push('  "assigned_manager_name" = excluded."assigned_manager_name",');
L.push('  "updated_at" = now();');
L.push('');
L.push('-- Done. Admin password must be set via /auth/change-password or admin reset after first login.');

const out = L.join('\n');
fs.writeFileSync('/tmp/b1-seed.sql', out);
console.log('Wrote /tmp/b1-seed.sql, ' + out.length + ' bytes, ' + L.length + ' lines');
