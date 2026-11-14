-- Enforce least privilege for legacy upload grants whose provenance was not
-- provable by 20261114013000. Those rows remain auditable in auditLogs, but
-- must follow role-derived lifecycle semantics instead of surviving a role
-- downgrade as an explicit exception.
UPDATE "userPermissions" up
SET "isRoleDefault" = true
FROM "permissions" p
WHERE up."permissionId" = p."_id"
  AND up."userId" IS NOT NULL
  AND up."permissionId" IS NOT NULL
  AND up."granted" = true
  AND up."isRoleDefault" = false
  AND p."name" IN ('uploads:read', 'uploads:upload', 'uploads:manage', 'uploads:restore', 'uploads:hard-delete');

-- Keep only attachment upload for ordinary school roles. Explicit false rows
-- are deliberate denials and are never deleted by this remediation.
DELETE FROM "userPermissions" up
USING "users" u, "permissions" p
WHERE up."userId" = u."_id"
  AND up."permissionId" = p."_id"
  AND up."isRoleDefault" = true
  AND up."granted" = true
  AND p."name" IN ('uploads:read', 'uploads:manage', 'uploads:restore', 'uploads:hard-delete')
  AND NOT EXISTS (
    SELECT 1
    FROM "roles" r
    WHERE r."_id" = u."roleId"
      AND r."name" IN ('Superadmin', 'ITSupport', 'Admin', 'Manager')
  );
