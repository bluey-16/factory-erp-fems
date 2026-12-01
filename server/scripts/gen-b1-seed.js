import { writeFileSync } from 'fs';

const COMPANY_ID = 'comp-aster-mfg';
const FACTORY_ID = 'comp-aster-mfg-fac-01';
const ADMIN_USER_ID = 'comp-aster-mfg-user-admin';

// PermissionAction enum values (PascalCase, matching DB labels). Single-quoted
// SQL string literals match the case-sensitive enum labels exactly.
const permissions = [
  ['auth.login',            'auth',       'auth',       'View',    'View auth status',          'See own authentication state'],
  ['auth.change_password',  'auth',       'auth',       'Submit',  'Change own password',       'Submit a password-change request'],
  ['auth.revoke_session',   'auth',       'auth',       'Post',    'Revoke own session',        'Revoke a session that belongs to the acting user'],
  ['user.view',             'user',       'user',       'View',    'View users',                'List and view user accounts'],
  ['user.create',           'user',       'user',       'Create',  'Create user',               'Create a new user account'],
  ['user.update',           'user',       'user',       'Adjust',  'Update user',               'Update a user profile'],
  ['user.suspend',          'user',       'user',       'Post',    'Suspend user',              'Suspend / deactivate a user account'],
  ['user.activate',         'user',       'user',       'Post',    'Activate user',             'Activate a suspended user account'],
  ['user.reset_password',   'user',       'user',       'Post',    'Reset user password',       'Administrative password reset'],
  ['user.revoke_session',   'user',       'user',       'Post',    'Revoke a user session',     'Revoke an active session for another user'],
  ['user.revoke_sessions',  'user',       'user',       'Post',    'Revoke user sessions',      'Revoke all active sessions for a user'],
  ['user.assign_role',      'user',       'user',       'Post',    'Assign role',               'Assign / revoke a role from a user'],
  ['user.view_sessions',    'user',       'user',       'View',    'View user sessions',        'List active sessions for a user'],
  ['role.view',             'role',       'role',       'View',    'View roles',           'List and view roles'],
  ['role.create',           'role',       'role',       'Create',  'Create role',               'Create a new role'],
  ['role.update',           'role',       'role',       'Adjust',  'Update role',               'Update a role (name / description / status)'],
  ['role.delete',           'role',       'role',       'Post',    'Delete role',               'Delete a custom role (not a system role)'],
  ['role.grant_permission', 'role',       'role',       'Post',    'Grant permission',          'Grant a permission to a role'],
  ['role.revoke_permission','role',       'role',       'Post',    'Revoke permission',         'Revoke a permission from a role'],
  ['approval.view',         'approval',   'approval',   'View',    'View approvals',            'View approval requests'],
  ['approval.create',       'approval',   'approval',   'Create',  'Create approval request',   'Create / submit an approval request'],
  ['approval.approve',      'approval',   'approval',   'Approve', 'Approve request',           'Approve a pending approval request'],
  ['approval.reject',       'approval',   'approval',   'Post',    'Reject request',            'Reject a pending approval request'],
  ['approval.threshold_admin','approval', 'approval',   'Export',  'Manage approval thresholds','Create/update approval thresholds (admin action)'],
  ['notification.view',     'notification','notification','View',   'View notifications',        'View own notifications'],
  ['notification.mark_read','notification','notification','Post',   'Mark notifications read',   'Mark notifications as read'],
  ['audit.view',            'audit',      'audit',      'View',    'View audit trail',          'View the append-only audit log'],
];

const now = () => new Date().toISOString().replace(/T/, ' ').replace(/\.\d+Z$/, '');

const lines = [];
lines.push('-- Idempotent B1 seed (clean form, single-quoted enum literals).');
lines.push('-- PermissionAction values are single-quoted SQL strings matching the');
lines.push('-- case-sensitive PG enum labels (View/Create/Submit/...).');
lines.push('');
lines.push('-- Privilege block (no-op while app_role does not exist):');
lines.push('do $$');
lines.push('begin');
lines.push("  if not exists (select 1 from pg_roles where rolname = 'app_role') then");
lines.push('    return;');
lines.push('  end if;');
lines.push('  begin');
lines.push("    execute format('revoke update, delete on public.audit_events from %I', 'app_role');");
lines.push('  exception when undefined_object then null; end;');
lines.push('  begin');
lines.push("    execute format('grant insert, select on public.audit_events to %I', 'app_role');");
lines.push('  exception when insufficient_privilege then null; end;');
lines.push('end;');
lines.push('$$;');
lines.push('');
lines.push(`insert into companies (id, code, "name", "created_at", "updated_at")
values ('${COMPANY_ID}','AST-MFG-01','Aster Manufacturing (dev tenant)','${now()}','${now()}')
on conflict (id) do update set "name" = excluded."name", "updated_at" = now();`);
lines.push('');
lines.push(`insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('${FACTORY_ID}','FAC-01','Aster Stamping Plant #1','${COMPANY_ID}','${now()}','${now()}')
on conflict ("companyId",code) do update set "name" = excluded."name", "updated_at" = now();`);
lines.push('');
lines.push('insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")');
lines.push('values');
const permValues = permissions.map(
  ([id, code, module, action, name, desc]) => {
    return `  ('${id}','${code}','${module}','${action}','${name}','${desc}','${COMPANY_ID}','${now()}','${now()}')`;
  },
);
lines.push(permValues.join(',\n') + ';');
lines.push('on conflict (id) do nothing;');
lines.push('');
lines.push('insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")');
lines.push('values');
const roles = [
  [`${COMPANY_ID}011`, 'administrator', 'Administrator', 'Full platform administration. Holds every base permission.', 'Active', true],
  [`${COMPANY_ID}012`, 'factory_manager', 'Factory Manager', 'Manages a factory: users, roles, approvals within their plant.', 'Active', false],
  [`${COMPANY_ID}013`, 'operator', 'Operator', 'Base operatives: can view relevant modules and submit work.', 'Active', false],
  [`${COMPANY_ID}014`, 'auditor', 'Auditor', 'Read-only access to the audit trail and approved reports.', 'Active', true],
];
const roleValues = roles.map(
  ([id, key, name, desc, status, isSys]) => {
    return `  ('${id}','${key}','${name}','${desc}','${status}',${isSys},'${COMPANY_ID}','${now()}','${now()}')`;
  },
);
lines.push(roleValues.join(',\n') + ';');
lines.push('on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;');
lines.push('');
lines.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
lines.push('select gen_random_uuid(), r.id, p.id, true, now()');
lines.push('from roles r cross join permissions p where r.key = \'administrator\'');
lines.push('on conflict ("roleId","permissionId") do nothing;');
lines.push('');
lines.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
lines.push('select gen_random_uuid(), fm.id, p.id, true, now()');
lines.push('from (select id from roles where key = \'factory_manager\') fm cross join permissions p');
lines.push("where p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')");
lines.push('on conflict ("roleId","permissionId") do nothing;');
lines.push('');
lines.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
lines.push('select gen_random_uuid(), op.id, p.id, true, now()');
lines.push('from (select id from roles where key = \'operator\') op cross join permissions p');
lines.push("where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')");
lines.push('on conflict ("roleId","permissionId") do nothing;');
lines.push('');
lines.push('insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")');
lines.push('select gen_random_uuid(), au.id, p.id, true, now()');
lines.push('from (select id from roles where key = \'auditor\') au cross join permissions p');
lines.push("where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')");
lines.push('on conflict ("roleId","permissionId") do nothing;');
lines.push('');
lines.push('insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")');
lines.push(`select gen_random_uuid(),'${ADMIN_USER_ID}',id,'${now()}',null,'${COMPANY_ID}'`);
lines.push('from roles r where r.key = \'administrator\'');
lines.push('on conflict ("userId","roleId") do nothing;');
lines.push('');
lines.push(`update user_accounts`);
lines.push(`set full_name='Claire Stanfield (dev bootstrap)',`);
lines.push(`    "companyId"='${COMPANY_ID}',`);
lines.push(`    "factoryId"='${FACTORY_ID}',`);
lines.push(`    department='Operations',`);
lines.push(`    status='Active',`);
lines.push(`    password_hash='\$argon2id\$v=19\$m=19456,t=2,p=1\$PLACEHOLDER\$QzZLZVRVZHhDUFJqT1pYRg',`);
lines.push(`    password_salt=null,`);
lines.push(`    email_verified=true,`);
lines.push(`    email_verified_at='${now()}',`);
lines.push(`    password_changed_at='${now()}',`);
lines.push(`    last_login_at='${now()}',`);
lines.push(`    last_active_at='${now()}',`);
lines.push(`    assigned_manager_name='Claire Stanfield (Self)',`);
lines.push(`    "updated_at"='${now()}'`);
lines.push(`where id='${ADMIN_USER_ID}';`);
lines.push('');
lines.push(`update user_accounts`);
lines.push(`set password_hash=null,`);
lines.push(`    password_last_failed_at='${now()}',`);
lines.push(`    consecutive_failed_logins=0`);
lines.push(`where id='${ADMIN_USER_ID}';`);
lines.push('');

writeFileSync('scripts/fix-seed-final.sql', lines.join('\n') + '\n');
console.log(`wrote scripts/fix-seed-final.sql (${lines.length} lines)`);
