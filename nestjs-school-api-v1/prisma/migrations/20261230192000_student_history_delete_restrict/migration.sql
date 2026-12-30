-- Student history must survive: change ON DELETE CASCADE/SET NULL to
-- RESTRICT on every student-history relation so a hard delete of a
-- student who has history is refused by the database instead of
-- silently erasing years of records. Covered: enrollments, placement
-- history, attendance, grades (+ grades->exams), certificates,
-- homework submissions (+ submissions->homework), medical records,
-- library loans, activity registrations/attendance, complaints
-- (related student), bus routes, teacher notes.
-- fee_invoices / fee_payments / fee_adjustments / fee_payment_reversals
-- previously had NO foreign key to students at all (bare studentId
-- scalar); this adds the missing FKs with RESTRICT.
-- School/user general cascades are intentionally untouched.
-- NOTE: adding the fee FKs will fail on a database that already holds
-- orphan fee rows whose studentId has no students row; clean those
-- first if that ever occurs outside seed data.
-- DropForeignKey
ALTER TABLE "studentAcademicYears" DROP CONSTRAINT "studentAcademicYears_studentId_fkey";

-- DropForeignKey
ALTER TABLE "studentPlacementHistory" DROP CONSTRAINT "studentPlacementHistory_student_fkey";

-- DropForeignKey
ALTER TABLE "attendance" DROP CONSTRAINT "attendance_studentId_fkey";

-- DropForeignKey
ALTER TABLE "homework_submissions" DROP CONSTRAINT "homework_submissions_homeworkId_fkey";

-- DropForeignKey
ALTER TABLE "homework_submissions" DROP CONSTRAINT "homework_submissions_studentId_fkey";

-- DropForeignKey
ALTER TABLE "grades" DROP CONSTRAINT "grades_studentId_fkey";

-- DropForeignKey
ALTER TABLE "grades" DROP CONSTRAINT "grades_examId_fkey";

-- DropForeignKey
ALTER TABLE "complaints" DROP CONSTRAINT "complaints_relatedStudentId_fkey";

-- DropForeignKey
ALTER TABLE "teacher_notes" DROP CONSTRAINT "teacher_notes_studentId_fkey";

-- DropForeignKey
ALTER TABLE "studentBusRoutes" DROP CONSTRAINT "studentBusRoutes_studentId_fkey";

-- DropForeignKey
ALTER TABLE "borrowRecords" DROP CONSTRAINT "borrowRecords_studentId_fkey";

-- DropForeignKey
ALTER TABLE "medicalRecords" DROP CONSTRAINT "medicalRecords_studentId_fkey";

-- DropForeignKey
ALTER TABLE "activityAttendance" DROP CONSTRAINT "activityAttendance_studentId_fkey";

-- DropForeignKey
ALTER TABLE "activityRegistrations" DROP CONSTRAINT "activityRegistrations_studentId_fkey";

-- DropForeignKey
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_studentId_fkey";

-- AddForeignKey
ALTER TABLE "studentAcademicYears" ADD CONSTRAINT "studentAcademicYears_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentPlacementHistory" ADD CONSTRAINT "studentPlacementHistory_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES "homework"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_relatedStudentId_fkey" FOREIGN KEY ("relatedStudentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_notes" ADD CONSTRAINT "teacher_notes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_invoices" ADD CONSTRAINT "fee_invoices_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "fee_adjustments" ADD CONSTRAINT "fee_adjustments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "fee_payment_reversals" ADD CONSTRAINT "fee_payment_reversals_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentBusRoutes" ADD CONSTRAINT "studentBusRoutes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "borrowRecords" ADD CONSTRAINT "borrowRecords_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medicalRecords" ADD CONSTRAINT "medicalRecords_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityAttendance" ADD CONSTRAINT "activityAttendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityRegistrations" ADD CONSTRAINT "activityRegistrations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
