-- Idempotent B1 seed (generated via scripts/generate-seed.js).
-- - Companies already exists (AST-MFG-01) in this DB; upsert by id.
-- - PermissionAction enum values are written as E'"alue"' encoded literals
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
values ('c1eb6c3e-0000-0000-0000-014d56000001','AST-MFG-01','Aster Manufacturing (dev tenant)',now(),now())
on conflict (id) do update set "name" = excluded."name", "updated_at" = now();

insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('c1eb6c3e-0000-0000-0000-014d56000010','FAC-01','Aster Stamping Plant #1','c1eb6c3e-0000-0000-0000-014d56000001',now(),now())
on conflict ("companyId",code) do update set "name" = excluded."name", "updated_at" = now();

insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")
values
  ('c1eb6c3e-0000-0000-0000-014d56000001','auth.login','auth',E'\\"view\\'','View auth status','See own authentication state','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','auth.change_password','auth',E'\\"submit\\'','Change own password','Submit a password-change request','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','auth.revoke_session','auth',E'\\"post\\'','Revoke own session','Revoke a session that belongs to the acting user','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.view','user',E'\\"view\\'','View users','List and view user accounts','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.create','user',E'\\"create\\'','Create user','Create a new user account','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.update','user',E'\\"update\\'','Update user','Update a user profile','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.suspend','user',E'\\"post\\'','Suspend user','Suspend / deactivate a user account','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.activate','user',E'\\"post\\'','Activate user','Activate a suspended user account','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.reset_password','user',E'\\"post\\'','Reset user password','Administrative password reset','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.revoke_session','user',E'\\"post\\'','Revoke a user session','Revoke an active session for another user','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.revoke_sessions','user',E'\\"post\\'','Revoke user sessions','Revoke all active sessions for a user','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.assign_role','user',E'\\"post\\'','Assign role','Assign / revoke a role from a user','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','user.view_sessions','user',E'\\"view\\'','View user sessions','List active sessions for a user','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.view','role',E'\\"view\\'','View roles','List and view roles','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.create','role',E'\\"create\\'','Create role','Create a new role','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.update','role',E'\\"update\\'','Update role','Update a role (name / description / status)','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.delete','role',E'\\"delete\\'','Delete role','Delete a custom role (not a system role)','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.grant_permission','role',E'\\"post\\'','Grant permission','Grant a permission to a role','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','role.revoke_permission','role',E'\\"post\\'','Revoke permission','Revoke a permission from a role','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','approval.view','approval',E'\\"view\\'','View approvals','View approval requests','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','approval.create','approval',E'\\"create\\'','Create approval request','Create / submit an approval request','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','approval.approve','approval',E'\\"approve\\'','Approve request','Approve a pending approval request','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','approval.reject','approval',E'\\"post\\'','Reject request','Reject a pending approval request','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','approval.threshold_admin','approval',E'\\"admin\\'','Manage approval thresholds','Create/update approval thresholds (admin action)','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','notification.view','notification',E'\\"view\\'','View notifications','View own notifications','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','notification.mark_read','notification',E'\\"post\\'','Mark notifications read','Mark notifications as read','c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
  ('c1eb6c3e-0000-0000-0000-014d56000001','audit.view','audit',E'\\"view\\'','View audit trail','View the append-only audit log','c1eb6c3e-0000-0000-0000-014d56000001',now(),now())
on conflict (id) do nothing;

insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")
values
('c1eb6c3e-0000-0000-0000-014d56000001011','administrator','Administrator','Full platform administration. Holds every base permission.','Active',true,'c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
('c1eb6c3e-0000-0000-0000-014d56000001012','factory_manager','Factory Manager','Manages a factory: users, roles, approvals within their plant.','Active',false,'c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
('c1eb6c3e-0000-0000-0000-014d56000001013','operator','Operator','Base operatives: can view relevant modules and submit work.','Active',false,'c1eb6c3e-0000-0000-0000-014d56000001',now(),now()),
('c1eb6c3e-0000-0000-0000-014d56000001014','auditor','Auditor','Read-only access to the audit trail and approved reports.','Active',true,'c1eb6c3e-0000-0000-0000-014d56000001',now(),now())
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
select gen_random_uuid(),'c1eb6c3e-0000-0000-0000-014d56000001',id,now(),null,'c1eb6c3e-0000-0000-0000-014d56000001'
from rm
on conflict ("userId","roleId") do nothing;

update user_accounts
set full_name='Claire Stanfield (dev bootstrap)',
    "companyId"='c1eb6c3e-0000-0000-0000-014d56000001',
    "factoryId"='c1eb6c3e-0000-0000-0000-014d56000010',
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
where id='c1eb6c3e-0000-0000-0000-014d56000001';

update user_accounts
set password_hash=null,
    password_last_failed_at=now(),
    consecutive_failed_logins=0
where id='c1eb6c3e-0000-0000-0000-014d56000001';
