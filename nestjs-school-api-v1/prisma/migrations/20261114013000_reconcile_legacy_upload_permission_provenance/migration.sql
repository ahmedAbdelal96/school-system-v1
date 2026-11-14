-- Reconcile rows created by 20261114011000 after 20261114012000 initially
-- classified every historical row as an explicit decision.
--
-- The earlier migration used md5(userId || permissionId)::uuid for rows it
-- inserted. That deterministic key is the only historical provenance we can
-- prove without inventing intent. Reclassify only those rows as role defaults.
-- Existing rows are intentionally preserved unless the deterministic key
-- proves that the row was created by the legacy provisioning migration.

UPDATE "userPermissions" up
SET "isRoleDefault" = true
FROM "permissions" p
WHERE up."permissionId" = p."_id"
  AND up."userId" IS NOT NULL
  AND up."permissionId" IS NOT NULL
  AND up."granted" = true
  AND up."isRoleDefault" = false
  AND p."name" IN ('uploads:read', 'uploads:upload', 'uploads:manage', 'uploads:restore', 'uploads:hard-delete')
  AND up."_id" = md5(up."userId"::text || up."permissionId"::text)::uuid;

INSERT INTO "auditLogs" (
  "userId",
  "action",
  "category",
  "resourceType",
  "resourceId",
  "details",
  "severity"
)
SELECT
  up."userId",
  'UPLOAD_PERMISSION_PROVENANCE_REVIEW_REQUIRED',
  'SECURITY',
  'UserPermission',
  up."_id"::text,
  jsonb_build_object(
    'permissionName', p."name",
    'reason', 'Historical upload grant provenance cannot be proven from persisted data',
    'requiredAction', 'Confirm explicit grant or revoke it',
    'isRoleDefault', up."isRoleDefault"
  ),
  'warning'
FROM "userPermissions" up
JOIN "permissions" p ON p."_id" = up."permissionId"
WHERE up."userId" IS NOT NULL
  AND up."permissionId" IS NOT NULL
  AND up."granted" = true
  AND up."isRoleDefault" = false
  AND p."name" IN ('uploads:read', 'uploads:upload', 'uploads:manage', 'uploads:restore', 'uploads:hard-delete')
  AND up."_id" <> md5(up."userId"::text || up."permissionId"::text)::uuid
  AND NOT EXISTS (
    SELECT 1
    FROM "auditLogs" al
    WHERE al."action" = 'UPLOAD_PERMISSION_PROVENANCE_REVIEW_REQUIRED'
      AND al."resourceType" = 'UserPermission'
      AND al."resourceId" = up."_id"::text
  );
