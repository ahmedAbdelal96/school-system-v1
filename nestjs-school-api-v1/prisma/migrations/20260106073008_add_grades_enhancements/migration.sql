-- CreateEnum
CREATE TYPE "PersonaType" AS ENUM ('Teacher', 'Parent', 'Student', 'Staff', 'BusDriver', 'Librarian', 'Nurse');

-- AlterEnum
ALTER TYPE "StudentStatus" ADD VALUE 'Transferred';

-- AlterTable
ALTER TABLE "academicYears" ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID;

-- AlterTable
ALTER TABLE "grades" ADD COLUMN     "approvedAt" TIMESTAMP(6),
ADD COLUMN     "approvedBy" UUID,
ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isLocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lockedAt" TIMESTAMP(6),
ADD COLUMN     "lockedBy" UUID,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "status" VARCHAR(20) NOT NULL DEFAULT 'approved';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "backupCodesUsedAt" JSONB,
ADD COLUMN     "emailVerificationExpiry" TIMESTAMP(6),
ADD COLUMN     "emailVerificationLastSent" TIMESTAMP(6),
ADD COLUMN     "emailVerificationResendCount" INTEGER DEFAULT 0,
ADD COLUMN     "emailVerificationToken" VARCHAR(255),
ADD COLUMN     "twoFactorEnabledAt" TIMESTAMP(6);

-- CreateTable
CREATE TABLE "UserPersonas" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "type" "PersonaType" NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPersonas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserPersonas_userId_type_schoolId_key" ON "UserPersonas"("userId", "type", "schoolId");

-- CreateIndex
CREATE INDEX "idx_academic_years_deleted_at" ON "academicYears"("deletedAt");

-- AddForeignKey
ALTER TABLE "UserPersonas" ADD CONSTRAINT "UserPersonas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPersonas" ADD CONSTRAINT "UserPersonas_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
