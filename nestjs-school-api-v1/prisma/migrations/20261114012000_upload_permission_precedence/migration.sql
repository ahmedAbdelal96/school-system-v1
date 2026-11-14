-- Preserve explicit upload permission decisions separately from role-derived defaults.
ALTER TABLE "userPermissions"
  ADD COLUMN "isRoleDefault" BOOLEAN NOT NULL DEFAULT false;

DROP INDEX IF EXISTS "unique_user_permission";

CREATE UNIQUE INDEX "unique_user_permission"
  ON "userPermissions" ("userId", "permissionId", "isRoleDefault");

-- Existing rows are intentionally treated as explicit decisions. This is a
-- conservative forward migration: it does not delete or re-enable any account
-- capability whose historical origin can no longer be proved.
