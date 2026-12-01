select id, code, "name", companyId from factories;
select id, code from companies;
select id, key from roles;
select count(*) as perm_count from permissions;
select count(*) as rp_count from role_permissions;
select count(*) as ura_count from user_role_assignments;
select id, username, "companyId", "factoryId" from user_accounts;
