-- Additive Partner self-service identity support.
ALTER TYPE "RoleType" ADD VALUE IF NOT EXISTS 'Partner';
ALTER TYPE "PersonaType" ADD VALUE IF NOT EXISTS 'Partner';

CREATE INDEX IF NOT EXISTS "idx_partner_school_user_status"
  ON "partners" ("schoolId", "userId", "status");
