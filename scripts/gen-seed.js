const fs = require('fs');

// Discover the actual company id in the DB, then generate a clean idempotent seed.
const { execSync } = require('child_process');

function psql(query) {
  const cmd = `PGPASSWORD=FactoryErpLocal2026 "C:/Program Files/PostgreSQL/16/bin/psql.exe" -w -h 127.0.0.1 -p 5433 -U postgres -d factory_erp_dev -t -A -c "${query.replace(/"/g, '\\"')}"`;
  try {
    const out = execSync(cmd, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }).trim();
    return out;
  } catch (e) {
    console.error('psql error for query:', query);
    console.error(e.stdout?.toString() || e.message);
    return null;
  }
}

const companyId = psql(`select id from companies where code='AST-MFG-01'`);
if (!companyId) {
  console.error('No company AST-MFG-01 found in DB. Aborting seed.');
  process.exit(1);
}
console.log('Found company id:', companyId);

const companyIdQuoted = `'${companyId}'`;

// The permission codes to grant to each role (matching the fix-seed.sql logic).
const ADMIN_CODES = null; // admin gets all
const FM_CODES_BLACKLIST = ['user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin'];
const OP_CODES = ['auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view'];
const AU_CODES = ['auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view'];

function makeInsert(table, columns, valuesLines, conflictTarget, updateClause) {
  const cols = [...columns].map(c => `"${c}"`).join(', ');
  let sql = `insert into ${table} (${cols})\nvalues\n`;
  sql += valuesLines.join(',\n');
  sql += `\non conflict (${conflictTarget}) do ${updateClause || 'nothing'};\n`;
  return sql;
}

const lines = [];
lines.push('-- Idempotent B1 seed, generated on ' + new Date().toISOString());
lines.push('-- Uses the EXISTING company id discovered from the DB.');
lines.push('');

// 1. Factory (if missing)
lines.push(`insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('${companyId}-factory-01','FAC-01','Aster Stamping Plant #1',${companyIdQuoted},now(),now())
on conflict ("companyId",code) do update set "name" = excluded."name", "updated_at" = now();
`);

// 2. Permissions (all use the company id)
const permissionRows = [
  ['auth.login','auth','View','View auth status','See own authentication state'],
  ['auth.change_password','auth','Submit','Change own password','Submit a password-change request'],
  ['auth.revoke_session','auth','Post','Revoke own session','Revoke a session that belongs to the acting user'],
  ['user.view','user','View','View users','List and view user accounts'],
  ['user.create','user','Create','Create user','Create a new user account'],
  ['user.update','user','Update','Update user','Update a user profile'],
  ['user.suspend','user','Post','Suspend user','Suspend / deactivate a user account'],
  ['user.activate','user','Post','Activate user','Activate a suspended user account'],
  ['user.reset_password','user','Post','Reset user password','Administrative password reset'],
  ['user.revoke_session','user','Post','Revoke a user session','Revoke an active session for another user'],
  ['user.revoke_sessions','user','Post','Revoke user sessions','Revoke all active sessions for a user'],
  ['user.assign_role','user','Post','Assign role','Assign / revoke a role from a user'],
  ['user.view_sessions','user','View','View user sessions','List active sessions for a user'],
  ['role.view','role','View','View roles','List and view roles'],
  ['role.create','role','Create','Create role','Create a new role'],
  ['role.update','role','Update','Update role','Update a role (name / description / status)'],
  ['role.delete','role','Delete','Delete role','Delete a custom role (not a system role)'],
  ['role.grant_permission','role','Post','Grant permission','Grant a permission to a role'],
  ['role.revoke_permission','role','Post','Revoke permission','Revoke a permission from a role'],
  ['approval.view','approval','View','View approvals','View approval requests'],
  ['approval.create','approval','Create','Create approval request','Create / submit an approval request'],
  ['approval.approve','approval','Approve','Approve request','Approve a pending approval request'],
  ['approval.reject','approval','Post','Reject request','Reject a pending approval request'],
  ['approval.threshold_admin','approval','Admin','Manage approval thresholds','Create/update approval thresholds (admin action)'],
  ['notification.view','notification','View','View notifications','View own notifications'],
  ['notification.mark_read','notification','Post','Mark notifications read','Mark notifications as read'],
  ['audit.view','audit','View','View audit trail','View the append-only audit log'],
];

const permValues = permissionRows.map(([code, module, action, name, desc]) => {
  const id = `${companyId}-perm-${code.replace(/\./g,'-')}`;
  return `  ('${id}','${code}','${module}',${action},'${name}','${desc}',${companyIdQuoted},now(),now())`;
});
lines.push(makeInsert('permissions',
  ['id','code','module','action','name','description','companyId','created_at','updated_at'],
  permValues,
  'id', 'do nothing'));
lines.push('');

// 3. Roles
const roleRows = [
  ['administrator','Administrator','Full platform administration. Holds every base permission.','Active',true],
  ['factory_manager','Factory Manager','Manages a factory: users, roles, approvals within their plant.','Active',false],
  ['operator','Operator','Base operatives: can view relevant modules and submit work.','Active',false],
  ['auditor','Auditor','Read-only access to the audit trail and approved reports.','Active',true],
];
const roleValues = roleRows.map(([key,name,desc,status,isSys]) => {
  const id = `${companyId}-role-${key}`;
  return `  ('${id}','${key}','${name}','${desc}','${status}',${isSys},${companyIdQuoted},now(),now())`;
});
lines.push(makeInsert('roles',
  ['id','key','name','description','status','is_system_role','companyId','created_at','updated_at'],
  roleValues,
  'id', 'do update set "name"=excluded."name", description=excluded.description, status=excluded.status'));
lines.push('');

// 4. Role-permission grants
// admin = all permissions
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), r.id, p.id, true, now()
from (select id from roles where key='administrator') r
cross join permissions p
where p."companyId"=${companyIdQuoted}
on conflict ("roleId","permissionId") do nothing;
`);
// factory_manager = all except blacklist
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), fm.id, p.id, true, now()
from (select id from roles where key='factory_manager') fm
cross join permissions p
where p."companyId"=${companyIdQuoted}
  and p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')
on conflict ("roleId","permissionId") do nothing;
`);
// operator
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), op.id, p.id, true, now()
from (select id from roles where key='operator') op
cross join permissions p
where p."companyId"=${companyIdQuoted}
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;
`);
// auditor
lines.push(`insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), au.id, p.id, true, now()
from (select id from roles where key='auditor') au
cross join permissions p
where p."companyId"=${companyIdQuoted}
  and p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;
`);
lines.push('');

// 5. Admin user role assignment
lines.push(`insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")
select gen_random_uuid(), '${companyId}-user-admin', r.id, now(), null, ${companyIdQuoted}
from roles r
where r.key = 'administrator'
on conflict ("userId","roleId") do nothing;
`);
lines.push('');

// 6. Update/create admin user
const adminId = `${companyId}-user-admin`;
lines.push(`insert into user_accounts (id, "companyId", "factoryId", email, username, "full_name", status, "password_hash", "password_salt", "email_verified", "email_verified_at", "password_changed_at", "last_login_at", "last_active_at", department, "assigned_manager_name", "notify_approvals", "notify_low_stock", "notify_quality_alerts", "notify_production_delays", "created_at", "updated_at")
values ('${adminId}', ${companyIdQuoted}, '${companyId}-factory-01', 'admin@ Aster-mfg.example.com', 'admin', 'Admin (dev bootstrap)', 'Active', '', null, true, now(), now(), now(), now(), 'Operations', 'Admin (Self)', true, true, true, true, now(), now())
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
lines.push('-- Done. Note: admin password must be set via /auth/change-password or admin reset after first login.');

const outPath = 'scripts/fix-seed-final.sql';
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('Wrote', outPath, 'with', lines.length, 'lines');
console.log('Uses companyId:', companyId);
