-- Idempotent B1 seed (clean form, single-quoted enum literals).
-- PermissionAction values are single-quoted SQL strings matching the
-- case-sensitive PG enum labels (View/Create/Submit/...).

-- Privilege block (no-op while app_role does not exist):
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
values ('comp-aster-mfg','AST-MFG-01','Aster Manufacturing (dev tenant)','2026-11-01 21:16:36','2026-11-01 21:16:36')
on conflict (id) do update set "name" = excluded."name", "updated_at" = now();

insert into factories (id, code, "name", "companyId", "created_at", "updated_at")
values ('comp-aster-mfg-fac-01','FAC-01','Aster Stamping Plant #1','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36')
on conflict ("companyId",code) do update set "name" = excluded."name", "updated_at" = now();

insert into permissions (id, code, module, action, "name", description, "companyId", "created_at", "updated_at")
values
  ('auth.login','auth','auth','View','View auth status','See own authentication state','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('auth.change_password','auth','auth','Submit','Change own password','Submit a password-change request','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('auth.revoke_session','auth','auth','Post','Revoke own session','Revoke a session that belongs to the acting user','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.view','user','user','View','View users','List and view user accounts','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.create','user','user','Create','Create user','Create a new user account','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.update','user','user','Adjust','Update user','Update a user profile','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.suspend','user','user','Post','Suspend user','Suspend / deactivate a user account','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.activate','user','user','Post','Activate user','Activate a suspended user account','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.reset_password','user','user','Post','Reset user password','Administrative password reset','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.revoke_session','user','user','Post','Revoke a user session','Revoke an active session for another user','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.revoke_sessions','user','user','Post','Revoke user sessions','Revoke all active sessions for a user','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.assign_role','user','user','Post','Assign role','Assign / revoke a role from a user','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('user.view_sessions','user','user','View','View user sessions','List active sessions for a user','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.view','role','role','View','View roles','List and view roles','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.create','role','role','Create','Create role','Create a new role','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.update','role','role','Adjust','Update role','Update a role (name / description / status)','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.delete','role','role','Post','Delete role','Delete a custom role (not a system role)','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.grant_permission','role','role','Post','Grant permission','Grant a permission to a role','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('role.revoke_permission','role','role','Post','Revoke permission','Revoke a permission from a role','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('approval.view','approval','approval','View','View approvals','View approval requests','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('approval.create','approval','approval','Create','Create approval request','Create / submit an approval request','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('approval.approve','approval','approval','Approve','Approve request','Approve a pending approval request','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('approval.reject','approval','approval','Post','Reject request','Reject a pending approval request','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('approval.threshold_admin','approval','approval','Export','Manage approval thresholds','Create/update approval thresholds (admin action)','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('notification.view','notification','notification','View','View notifications','View own notifications','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('notification.mark_read','notification','notification','Post','Mark notifications read','Mark notifications as read','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('audit.view','audit','audit','View','View audit trail','View the append-only audit log','comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36');
on conflict (id) do nothing;

insert into roles (id, key, "name", description, status, is_system_role, "companyId", "created_at", "updated_at")
values
  ('comp-aster-mfg011','administrator','Administrator','Full platform administration. Holds every base permission.','Active',true,'comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('comp-aster-mfg012','factory_manager','Factory Manager','Manages a factory: users, roles, approvals within their plant.','Active',false,'comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('comp-aster-mfg013','operator','Operator','Base operatives: can view relevant modules and submit work.','Active',false,'comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36'),
  ('comp-aster-mfg014','auditor','Auditor','Read-only access to the audit trail and approved reports.','Active',true,'comp-aster-mfg','2026-11-01 21:16:36','2026-11-01 21:16:36');
on conflict (id) do update set "name"=excluded."name", description=excluded.description, status=excluded.status;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), r.id, p.id, true, now()
from roles r cross join permissions p where r.key = 'administrator'
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), fm.id, p.id, true, now()
from (select id from roles where key = 'factory_manager') fm cross join permissions p
where p.code not in ('user.admin','role.delete','role.grant_permission','role.revoke_permission','approval.threshold_admin')
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), op.id, p.id, true, now()
from (select id from roles where key = 'operator') op cross join permissions p
where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','user.update','role.view','approval.view','approval.create','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;

insert into role_permissions (id, "roleId", "permissionId", allowed, "created_at")
select gen_random_uuid(), au.id, p.id, true, now()
from (select id from roles where key = 'auditor') au cross join permissions p
where p.code in ('auth.login','auth.change_password','auth.revoke_session','user.view','role.view','approval.view','notification.view','notification.mark_read','audit.view')
on conflict ("roleId","permissionId") do nothing;

insert into user_role_assignments (id, "userId", "roleId", "assigned_at", "assigned_by", "companyId")
select gen_random_uuid(),'comp-aster-mfg-user-admin',id,'2026-11-01 21:16:36',null,'comp-aster-mfg'
from roles r where r.key = 'administrator'
on conflict ("userId","roleId") do nothing;

update user_accounts
set full_name='Claire Stanfield (dev bootstrap)',
    "companyId"='comp-aster-mfg',
    "factoryId"='comp-aster-mfg-fac-01',
    department='Operations',
    status='Active',
    password_hash='$argon2id$v=19$m=19456,t=2,p=1$PLACEHOLDER$QzZLZVRVZHhDUFJqT1pYRg',
    password_salt=null,
    email_verified=true,
    email_verified_at='2026-11-01 21:16:36',
    password_changed_at='2026-11-01 21:16:36',
    last_login_at='2026-11-01 21:16:36',
    last_active_at='2026-11-01 21:16:36',
    assigned_manager_name='Claire Stanfield (Self)',
    "updated_at"='2026-11-01 21:16:36'
where id='comp-aster-mfg-user-admin';

update user_accounts
set password_hash=null,
    password_last_failed_at='2026-11-01 21:16:36',
    consecutive_failed_logins=0
where id='comp-aster-mfg-user-admin';

