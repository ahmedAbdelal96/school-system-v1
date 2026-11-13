-- CreateEnum
CREATE TYPE "StageType" AS ENUM ('Primary', 'Secondary', 'Tertiary', 'PrePrimary', 'Kindergarten', 'MiddleSchool', 'HighSchool', 'Other');

-- CreateEnum
CREATE TYPE "RateLimitType" AS ENUM ('USER', 'IP', 'ENDPOINT', 'SCHOOL');

-- DropIndex
DROP INDEX "public"."idx_rate_limit_blocked";

-- DropIndex
DROP INDEX "public"."idx_rate_limit_window";

-- DropIndex
DROP INDEX "public"."unique_rate_limit";

-- AlterTable
ALTER TABLE "gradeLevels" ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "stage",
ADD COLUMN     "stage" "StageType" NOT NULL DEFAULT 'Primary';

-- AlterTable
ALTER TABLE "grades" ADD COLUMN     "classId" UUID,
ADD COLUMN     "examId" UUID,
ADD COLUMN     "gpaValue" DECIMAL(3,2),
ADD COLUMN     "gradeLabelAr" VARCHAR(20),
ADD COLUMN     "gradeType" VARCHAR(50),
ADD COLUMN     "gradeTypeAr" VARCHAR(50),
ADD COLUMN     "gradingScaleId" UUID,
ADD COLUMN     "maxScore" DECIMAL(5,2) DEFAULT 100,
ADD COLUMN     "remarksAr" TEXT,
ALTER COLUMN "gradeLabel" SET DATA TYPE VARCHAR(20),
ALTER COLUMN "updatedAt" SET NOT NULL,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "gradingScaleItems" ADD COLUMN     "description" VARCHAR(200),
ADD COLUMN     "descriptionAr" VARCHAR(200),
ADD COLUMN     "gpaValue" DECIMAL(3,2),
ADD COLUMN     "grade" VARCHAR(20) NOT NULL,
ADD COLUMN     "gradeAr" VARCHAR(20),
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "passingGrade" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "minScore" SET NOT NULL,
ALTER COLUMN "maxScore" SET NOT NULL;

-- AlterTable
ALTER TABLE "gradingScales" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "rate_limits" DROP COLUMN "attempts",
DROP COLUMN "blockedUntil",
DROP COLUMN "endpoint",
DROP COLUMN "identifier",
DROP COLUMN "windowStart",
ADD COLUMN     "current" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "description" VARCHAR(500),
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "key" VARCHAR(255) NOT NULL,
ADD COLUMN     "limit" INTEGER NOT NULL,
ADD COLUMN     "resetAt" TIMESTAMP(6) NOT NULL,
ADD COLUMN     "schoolId" UUID,
ADD COLUMN     "type" "RateLimitType" NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(6) NOT NULL,
ADD COLUMN     "window" VARCHAR(20) NOT NULL;

-- CreateTable
CREATE TABLE "_ExamsToGradingScales" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_ExamsToGradingScales_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ExamsToGradingScales_B_index" ON "_ExamsToGradingScales"("B");

-- CreateIndex
CREATE INDEX "idx_grade_levels_order" ON "gradeLevels"("displayOrder");

-- CreateIndex
CREATE INDEX "idx_grades_class" ON "grades"("classId");

-- CreateIndex
CREATE INDEX "idx_grades_exam" ON "grades"("examId");

-- CreateIndex
CREATE INDEX "idx_grading_scale_items_scale_order" ON "gradingScaleItems"("gradingScaleId", "order");

-- CreateIndex
CREATE INDEX "idx_grading_scales_school_default" ON "gradingScales"("schoolId", "isDefault");

-- CreateIndex
CREATE UNIQUE INDEX "rate_limits_key_key" ON "rate_limits"("key");

-- CreateIndex
CREATE INDEX "idx_rate_limits_type_active" ON "rate_limits"("type", "isActive", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_rate_limits_key_active" ON "rate_limits"("key", "isActive", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_rate_limits_reset_active" ON "rate_limits"("resetAt", "isActive", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_rate_limits_school_active" ON "rate_limits"("schoolId", "isActive", "isDeleted");

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_gradingScaleId_fkey" FOREIGN KEY ("gradingScaleId") REFERENCES "gradingScales"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "rate_limits" ADD CONSTRAINT "rate_limits_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ExamsToGradingScales" ADD CONSTRAINT "_ExamsToGradingScales_A_fkey" FOREIGN KEY ("A") REFERENCES "exams"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ExamsToGradingScales" ADD CONSTRAINT "_ExamsToGradingScales_B_fkey" FOREIGN KEY ("B") REFERENCES "gradingScales"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

