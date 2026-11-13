-- Upload authorization capabilities are additive and idempotent.
INSERT INTO "permissions" ("_id", "name", "nameAr", "description")
VALUES
  ('00000000-0000-4000-8000-000000000101', 'uploads:read', 'قراءة الملفات', 'Read authorized upload metadata and content'),
  ('00000000-0000-4000-8000-000000000102', 'uploads:upload', 'رفع الملفات', 'Upload files within the active school scope'),
  ('00000000-0000-4000-8000-000000000103', 'uploads:manage', 'إدارة الملفات', 'Manage uploads within the active school scope'),
  ('00000000-0000-4000-8000-000000000104', 'uploads:restore', 'استعادة الملفات', 'Restore deleted uploads'),
  ('00000000-0000-4000-8000-000000000105', 'uploads:hard-delete', 'حذف الملفات نهائياً', 'Permanently delete uploads and storage objects')
ON CONFLICT ("name") DO NOTHING;

-- Existing privileged operational accounts retain their previous ability to manage files.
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
ON CONFLICT ("userId", "permissionId") DO NOTHING;

-- Uploading is a separate capability from reading/listing. It is required by
-- complaint, partner, and other attachment workflows for every school user.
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
ON CONFLICT ("userId", "permissionId") DO NOTHING;
