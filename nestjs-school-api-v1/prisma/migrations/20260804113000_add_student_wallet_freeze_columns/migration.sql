-- Keep the development database aligned with the StudentWallets Prisma model.
-- These columns are required by wallet provisioning and freeze/unfreeze operations.
ALTER TABLE "studentWallets"
  ADD COLUMN IF NOT EXISTS "isFrozen" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "frozenAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "frozenReason" TEXT;
