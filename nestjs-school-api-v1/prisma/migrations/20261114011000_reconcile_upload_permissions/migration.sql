-- Reconcile upload capabilities for existing accounts after the centralized
-- role-derived provisioning rule was introduced.
DELETE FROM "userPermissions" up
USING "users" u, "roles" r, "permissions" p
WHERE up."userId" = u."_id"
  AND up."permissionId" = p."_id"
  AND u."roleId" = r."_id"
  AND p."name" IN ('uploads:read', 'uploads:manage', 'uploads:restore', 'uploads:hard-delete')
  AND r."name" NOT IN ('Superadmin', 'ITSupport', 'Admin', 'Manager');

INSERT INTO "userPermissions" ("_id", "userId", "permissionId", "granted")
SELECT
  md5(u."_id"::text || p."_id"::text)::uuid,
  u."_id",
  p."_id",
  true
FROM "users" u
JOIN "roles" r ON r."_id" = u."roleId"
JOIN "permissions" p ON p."name" IN (
  'uploads:read',
  'uploads:upload',
  'uploads:manage',
  'uploads:restore',
  'uploads:hard-delete'
)
WHERE r."name" IN ('Superadmin', 'ITSupport', 'Admin', 'Manager')
ON CONFLICT ("userId", "permissionId") DO UPDATE SET "granted" = true;

INSERT INTO "userPermissions" ("_id", "userId", "permissionId", "granted")
SELECT
  md5(u."_id"::text || p."_id"::text)::uuid,
  u."_id",
  p."_id",
  true
FROM "users" u
JOIN "permissions" p ON p."name" = 'uploads:upload'
WHERE u."schoolId" IS NOT NULL
  AND COALESCE(u."isDeleted", false) = false
ON CONFLICT ("userId", "permissionId") DO UPDATE SET "granted" = true;
