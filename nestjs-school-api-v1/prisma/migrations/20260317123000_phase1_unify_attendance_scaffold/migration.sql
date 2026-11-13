-- CreateEnum
CREATE TYPE "AttendanceContextType" AS ENUM ('DAILY_MOVEMENT', 'CLASS_SESSION');

-- AlterTable
ALTER TABLE "attendance"
ADD COLUMN "contextType" "AttendanceContextType" NOT NULL DEFAULT 'DAILY_MOVEMENT',
ADD COLUMN "timetableId" UUID,
ADD COLUMN "attendanceDate" DATE;

-- CreateIndex
CREATE INDEX "idx_attendance_context_school_date" ON "attendance"("contextType", "schoolId", "attendanceDate");

-- CreateIndex
CREATE INDEX "idx_attendance_class_session_lookup" ON "attendance"("contextType", "timetableId", "attendanceDate");

-- CreateIndex
CREATE UNIQUE INDEX "unique_attendance_class_session" ON "attendance"("contextType", "timetableId", "studentId", "attendanceDate", "isDeleted");

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
