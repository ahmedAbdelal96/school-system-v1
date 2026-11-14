-- Identity-management capabilities are explicit, auditable permissions.
-- Role defaults are additive and never replace a user's explicit decision.
INSERT INTO "permissions" ("_id", "name", "nameAr", "description")
VALUES
  ('00000000-0000-4000-8000-000000000201', 'VIEW_USERS', 'عرض المستخدمين', 'View authorized user accounts'),
  ('00000000-0000-4000-8000-000000000202', 'CREATE_USERS', 'إنشاء المستخدمين', 'Create user accounts within the permitted scope'),
  ('00000000-0000-4000-8000-000000000203', 'UPDATE_USERS', 'تعديل المستخدمين', 'Update user profile and lifecycle state'),
  ('00000000-0000-4000-8000-000000000204', 'DELETE_USERS', 'حذف المستخدمين', 'Soft-delete user accounts within the permitted scope'),
  ('00000000-0000-4000-8000-000000000205', 'MANAGE_USERS', 'إدارة صلاحيات المستخدمين', 'Assign roles and explicit user permissions')
ON CONFLICT ("name") DO NOTHING;

-- Admin and Manager receive role-derived management defaults. Existing
-- explicit rows remain separate and are resolved with precedence at login.
INSERT INTO "userPermissions" ("_id", "userId", "permissionId", "granted", "isRoleDefault")
SELECT
  md5(u."_id"::text || p."_id"::text || ':role-default')::uuid,
  u."_id",
  p."_id",
  true,
  true
FROM "users" u
JOIN "roles" r ON r."_id" = u."roleId"
JOIN "permissions" p ON p."name" IN (
  'VIEW_USERS',
  'CREATE_USERS',
  'UPDATE_USERS',
  'DELETE_USERS',
  'MANAGE_USERS'
)
WHERE r."name" IN ('Admin', 'Manager')
  AND COALESCE(u."isDeleted", false) = false
ON CONFLICT ("userId", "permissionId", "isRoleDefault") DO NOTHING;
