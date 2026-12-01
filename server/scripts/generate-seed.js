import { writeFileSync } from 'fs';

const COMPANY_ID = 'c1eb6c3e-0000-0000-0000-014d56000001';
const FACTORY_ID = 'c1eb6c3e-0000-0000-0000-014d56000010';

// PermissionAction enum values. All written as E'"\value"' so psql delivers
// the bare enum identifier (even reserved words like "create"/"delete").
const permissions = [
  ['auth.login',            'auth',       'view',    'View auth status',          'See own authentication state'],
  ['auth.change_password',  'auth',       'submit',  'Change own password',       'Submit a password-change request'],
  ['auth.revoke_session',   'auth',       'post',    'Revoke own session',        'Revoke a session that belongs to the acting user'],
  ['user.view',             'user',       'view',    'View users',                'List and view user accounts'],
  ['user.create',           'user',       'create',  'Create user',               'Create a new user account'],
  ['user.update',           'user',       'update',  'Update user',               'Update a user profile'],
  ['user.suspend',          'user',       'post',    'Suspend user',              'Suspend / deactivate a user account'],
  ['user.activate',         'user',       'post',    'Activate user',             'Activate a suspended user account'],
  ['user.reset_password',   'user',       'post',    'Reset user password',       'Administrative password reset'],
  ['user.revoke_session',   'user',       'post',    'Revoke a user session',     'Revoke an active session for another user'],
  ['user.revoke_sessions',  'user',       'post',    'Revoke user sessions',      'Revoke all active sessions for a user'],
  ['user.assign_role',      'user',       'post',    'Assign role',               'Assign / revoke a role from a user'],
  ['user.view_sessions',    'user',       'view',    'View user sessions',        'List active sessions for a user'],
  ['role.view',             'role',       'view',    'View roles',                'List and view roles'],
  ['role.create',           'role',       'create',  'Create role',               'Create a new role'],
  ['role.update',           'role',       'update',  'Update role',               'Update a role (name / description / status)'],
  ['role.delete',           'role',       'delete',  'Delete role',               'Delete a custom role (not a system role)'],
  ['role.grant_permission', 'role',       'post',    'Grant permission',          'Grant a permission to a role'],
  ['role.revoke_permission','role',       'post',    'Revoke permission',         'Revoke a permission from a role'],
  ['approval.view',         'approval',   'view',    'View approvals',            'View approval requests'],
  ['approval.create',       'approval',   'create',  'Create approval request',   'Create / submit an approval request'],
  ['approval.approve',      'approval',   'approve', 'Approve request',           'Approve a pending approval request'],
  ['approval.reject',       'approval',   'post',    'Reject request',            'Reject a pending approval request'],
  ['approval.threshold_admin','approval',  'admin',   'Manage approval thresholds','Create/update approval thresholds (admin action)'],
  ['notification.view',     'notification','view',   'View notifications',        'View own notifications'],
  ['notification.mark_read','notification','post',   'Mark notifications read',   'Mark notifications as read'],
  ['audit.view',            'audit',      'view',    'View audit trail',          'View the append-only audit log'],
];

function enumLit(value) {
  return `E'\\\\"${value}\\\\''`;
}

const permLines = permissions.map(
  ([code, module, action, name, desc]) =>
    `('${COMPANY_ID}','${code}','${module}',${enumLit(action)},'${name}','${desc}','${COMPANY_ID}',now(),now())`
).join(',\n  ');

const sql = `-- Idempotent B1 seed (generated via scripts/generate-seed.js).
-- - Companies already exists (AST-MFG-01) in this DB; upsert by id.
-- - PermissionAction enum values are written as E'"\value"' encoded literals
--   so psql parses them as the bare enum identifier (works for reserved words
--   like "create"/"delete" too).
-- - Privilege block is a no-op while app_role does not exist (harmless).

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_role') then
    return;
  end if;
  begin
    execute format('revoke update, delete on public.audit_events from %I', 'app_role');
  exception when undefined_object then null; end;
  begin
    execute format('grant insert, select on public.audit_events to %I', 'app_role');
  exception when insufficient_privilege then null; end;
end;
$$;

insert into companies (id, code, "name", "created_at", "updated_at")
values ('${COMPANY_ID}','AST-MFG-01','Aster Manufacturing (dev tenant)',now(),now())
on conflict (id) do update set "name" = excluded."name", "updated_at" = now();

insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('${FACTORY_ID}','FAC-01','Aster Stamping Plant #1','${COMPANY_ID}',now(),now())
on conflict ("companyId",code) do update set "name" = excluded."name", "updated_at" = now();

insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")
values
  ${permLines}
on conflict (id) do nothing;

insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")
values
('${COMPANY_ID}011','administrator','Administrator','Full platform administration. Holds every base permission.','Active',true,'${COMPANY_ID}',now(),now()),
('${COMPANY_ID}012','factory_manager','Factory Manager','Manages a factory: users, roles, approvals within their plant.','Active',false,'${COMPANY_ID}',now(),now()),
('${COMPANY_ID}013','operator','Operator','Base operatives: can view relevant modules and submit work.','Active',false,'${COMPANY_ID}',now(),now()),
('${COMPANY_ID}014','auditor','Auditor','Read-only access to the audit trail and approved reports.','Active',true,'${COMPANY_ID}',now(),now())
on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), r.id, p.id, true, now()
from roles r cross join permissions p where r.key='administrator'
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), fm.id, p.id, true, now()
from (select id from roles where key='factory_manager') fm cross join permissions p
where p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), op.id, p.id, true, now()
from (select id from roles where key='operator') op cross join permissions p
where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), au.id, p.id, true, now()
from (select id from roles where key='auditor') au cross join permissions p
where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;

with rm as (select id from roles where key='factory_manager')
insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")
select gen_random_uuid(),'${COMPANY_ID}',id,now(),null,'${COMPANY_ID}'
from rm
on conflict ("userId","roleId") do nothing;

update user_accounts
set full_name='Claire Stanfield (dev bootstrap)',
    "companyId"='${COMPANY_ID}',
    "factoryId"='${FACTORY_ID}',
    department='Operations',
    status='Active',
    password_hash='$argon2id$v=19$m=19456,t=2,p=1$PLACEHOLDER$QzZLZVRVZHhDUFJqT1pYRg',
    password_salt=null,
    email_verified=true,
    email_verified_at=now(),
    password_changed_at=now(),
    last_login_at=now(),
    last_active_at=now(),
    assigned_manager_name='Claire Stanfield (Self)',
    "updated_at"=now()
where id='${COMPANY_ID}';

update user_accounts
set password_hash=null,
    password_last_failed_at=now(),
    consecutive_failed_logins=0
where id='${COMPANY_ID}';
`;

writeFileSync('scripts/fix-seed.sql', sql, 'utf8');
console.log('wrote scripts/fix-seed.sql', sql.length, 'bytes');
console.log('sample perm line:', permLines.split('\n')[0]);
