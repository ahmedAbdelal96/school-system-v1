-- Reconcile migration drift verified 2026-12-30: a fresh database built
-- from all previous migrations did not match prisma/schema.prisma
-- (missing device_events table, cafeteriaOrders/devices columns, enum
-- variants, indexes, and FK actions). Generated with prisma migrate diff
-- against that fresh database, after declaring the raw-SQL settings
-- tables (school_payment_settings / school_reminder_settings), the
-- OutboxStatus.NotConfigured value the code already writes, and two
-- DB-only indexes in the schema, so nothing is dropped here.
-- CreateEnum
CREATE TYPE "DeviceEventStatus" AS ENUM ('RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED', 'IGNORED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'Refunded';
ALTER TYPE "OrderStatus" ADD VALUE 'Failed';

-- AlterEnum
ALTER TYPE "PartnerStatus" ADD VALUE 'SUSPENDED';

-- DropForeignKey
ALTER TABLE "announcement_attachments" DROP CONSTRAINT "announcement_attachments_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "announcement_comments" DROP CONSTRAINT "announcement_comments_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "announcement_reactions" DROP CONSTRAINT "announcement_reactions_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "announcement_read_status" DROP CONSTRAINT "announcement_read_status_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "event_attendees" DROP CONSTRAINT "event_attendees_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "event_comments" DROP CONSTRAINT "event_comments_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "event_photos" DROP CONSTRAINT "event_photos_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "event_reactions" DROP CONSTRAINT "event_reactions_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "event_rsvps" DROP CONSTRAINT "event_rsvps_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "exams" DROP CONSTRAINT "exams_classSubjectId_fkey";

-- DropForeignKey
ALTER TABLE "exams" DROP CONSTRAINT "exams_componentId_fkey";

-- DropForeignKey
ALTER TABLE "exams" DROP CONSTRAINT "exams_termId_fkey";

-- DropForeignKey
ALTER TABLE "fee_payment_intents" DROP CONSTRAINT "fee_payment_intents_confirmedPaymentId_fkey";

-- DropForeignKey
ALTER TABLE "finance_purchase_items" DROP CONSTRAINT "finance_purchase_items_purchaseId_fkey";

-- DropForeignKey
ALTER TABLE "finance_purchases" DROP CONSTRAINT "finance_purchases_supplierId_fkey";

-- DropForeignKey
ALTER TABLE "homework" DROP CONSTRAINT "homework_classSubjectId_fkey";

-- DropForeignKey
ALTER TABLE "homework" DROP CONSTRAINT "homework_componentId_fkey";

-- DropForeignKey
ALTER TABLE "homework" DROP CONSTRAINT "homework_termId_fkey";

-- DropForeignKey
ALTER TABLE "leaves" DROP CONSTRAINT "leaves_cancelledBy_fkey";

-- DropForeignKey
ALTER TABLE "leaves" DROP CONSTRAINT "leaves_reviewedBy_fkey";

-- DropForeignKey
ALTER TABLE "outbox_events" DROP CONSTRAINT "fk_outbox_events_school";

-- DropForeignKey
ALTER TABLE "partners" DROP CONSTRAINT "partners_userId_fkey";

-- DropForeignKey
ALTER TABLE "school_email_domains" DROP CONSTRAINT "school_email_domains_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "school_payment_settings" DROP CONSTRAINT "school_payment_settings_school_id_fkey";

-- DropForeignKey
ALTER TABLE "school_reminder_settings" DROP CONSTRAINT "school_reminder_settings_school_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_gradeLevelId_fkey";

-- AlterTable
ALTER TABLE "cafeteriaOrders" ADD COLUMN     "cancelledAt" TIMESTAMP(6),
ADD COLUMN     "deviceId" UUID,
ADD COLUMN     "failedReason" TEXT,
ADD COLUMN     "idempotencyKey" VARCHAR(120),
ADD COLUMN     "note" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(6),
ADD COLUMN     "refundedAt" TIMESTAMP(6),
ADD COLUMN     "sourceDeviceEventId" UUID,
ADD COLUMN     "walletTransactionId" UUID;

-- AlterTable
ALTER TABLE "devices" ADD COLUMN     "deviceType" VARCHAR(50),
ADD COLUMN     "lastSeenAt" TIMESTAMP(6),
ADD COLUMN     "secretHash" TEXT,
ADD COLUMN     "secretRotatedAt" TIMESTAMP(6);

-- AlterTable
ALTER TABLE "fee_adjustments" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_day_close_snapshots" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_installments" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_invoices" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_payments" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_structures" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "finance_account_mappings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "financial_periods" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "idempotency_keys" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "nfcTags" ALTER COLUMN "status" SET DEFAULT 'UNASSIGNED';

-- AlterTable
ALTER TABLE "offer_redemptions" ALTER COLUMN "benefitSnapshot" DROP DEFAULT;

-- AlterTable
ALTER TABLE "outbox_events" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "partner_documents" ALTER COLUMN "_id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "partner_financial_obligations" ALTER COLUMN "_id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "partner_history" ALTER COLUMN "_id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "partner_settlement_lines" ALTER COLUMN "_id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "partner_settlements" ALTER COLUMN "_id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "device_events" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "eventType" VARCHAR(50) NOT NULL,
    "externalEventId" VARCHAR(120),
    "occurredAt" TIMESTAMP(6) NOT NULL,
    "receivedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL,
    "status" "DeviceEventStatus" NOT NULL DEFAULT 'RECEIVED',
    "idempotencyKey" VARCHAR(255) NOT NULL,
    "errorReason" TEXT,
    "processedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_events_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE INDEX "idx_device_events_school_device_occurred" ON "device_events"("schoolId", "deviceId", "occurredAt");

-- CreateIndex
CREATE INDEX "idx_device_events_school_status_received" ON "device_events"("schoolId", "status", "receivedAt");

-- CreateIndex
CREATE INDEX "idx_device_events_school_type_occurred" ON "device_events"("schoolId", "eventType", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_device_events_school_device_idempotency" ON "device_events"("schoolId", "deviceId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "idx_absence_idempotency" ON "absence_requests"("schoolId", "parentId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "idx_cafeteria_orders_school_student_created" ON "cafeteriaOrders"("schoolId", "studentId", "createdAt");

-- CreateIndex
CREATE INDEX "idx_cafeteria_orders_school_device_created" ON "cafeteriaOrders"("schoolId", "deviceId", "createdAt");

-- CreateIndex
CREATE INDEX "idx_cafeteria_orders_school_status_created" ON "cafeteriaOrders"("schoolId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_cafeteria_orders_school_idempotency" ON "cafeteriaOrders"("schoolId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_cafeteria_orders_school_source_device_event" ON "cafeteriaOrders"("schoolId", "sourceDeviceEventId");

-- CreateIndex
CREATE INDEX "idx_staff_request_idempotency" ON "leaves"("schoolId", "userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "idx_wallet_transactions_school_wallet_date" ON "walletTransactions"("schoolId", "walletId", "createdAt" DESC);

-- RenameForeignKey
ALTER TABLE "attendance" RENAME CONSTRAINT "attendance_academic_year_fk" TO "attendance_academicYearId_fkey";

-- RenameForeignKey
ALTER TABLE "attendance" RENAME CONSTRAINT "attendance_class_fk" TO "attendance_classId_fkey";

-- RenameForeignKey
ALTER TABLE "attendance" RENAME CONSTRAINT "attendance_grade_level_fk" TO "attendance_gradeLevelId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_documents" RENAME CONSTRAINT "partner_documents_partner_fkey" TO "partner_documents_partnerId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_documents" RENAME CONSTRAINT "partner_documents_school_fkey" TO "partner_documents_schoolId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_documents" RENAME CONSTRAINT "partner_documents_upload_fkey" TO "partner_documents_uploadId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_financial_obligations" RENAME CONSTRAINT "partner_obligations_offer_fkey" TO "partner_financial_obligations_offerId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_financial_obligations" RENAME CONSTRAINT "partner_obligations_partner_fkey" TO "partner_financial_obligations_partnerId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_financial_obligations" RENAME CONSTRAINT "partner_obligations_redemption_fkey" TO "partner_financial_obligations_redemptionId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_financial_obligations" RENAME CONSTRAINT "partner_obligations_school_fkey" TO "partner_financial_obligations_schoolId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_history" RENAME CONSTRAINT "partner_history_partner_fkey" TO "partner_history_partnerId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_history" RENAME CONSTRAINT "partner_history_school_fkey" TO "partner_history_schoolId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_settlement_lines" RENAME CONSTRAINT "partner_settlement_lines_obligation_fkey" TO "partner_settlement_lines_obligationId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_settlement_lines" RENAME CONSTRAINT "partner_settlement_lines_settlement_fkey" TO "partner_settlement_lines_settlementId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_settlements" RENAME CONSTRAINT "partner_settlements_partner_fkey" TO "partner_settlements_partnerId_fkey";

-- RenameForeignKey
ALTER TABLE "partner_settlements" RENAME CONSTRAINT "partner_settlements_school_fkey" TO "partner_settlements_schoolId_fkey";

-- RenameForeignKey
ALTER TABLE "studentAcademicYears" RENAME CONSTRAINT "studentAcademicYears_gradeLevel_fkey" TO "studentAcademicYears_gradeLevelId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_actor_fkey" TO "studentPlacementHistory_actorId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_grade_fkey" TO "studentPlacementHistory_gradeLevelId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_new_class_fkey" TO "studentPlacementHistory_newClassId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_previous_class_fkey" TO "studentPlacementHistory_previousClassId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_school_fkey" TO "studentPlacementHistory_schoolId_fkey";

-- RenameForeignKey
ALTER TABLE "studentPlacementHistory" RENAME CONSTRAINT "studentPlacementHistory_year_fkey" TO "studentPlacementHistory_academicYearId_fkey";

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "device_events" ADD CONSTRAINT "device_events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_events" ADD CONSTRAINT "device_events_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_comments" ADD CONSTRAINT "announcement_comments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_reactions" ADD CONSTRAINT "announcement_reactions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_read_status" ADD CONSTRAINT "announcement_read_status_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_attachments" ADD CONSTRAINT "announcement_attachments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_comments" ADD CONSTRAINT "event_comments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_reactions" ADD CONSTRAINT "event_reactions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_photos" ADD CONSTRAINT "event_photos_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payment_intents" ADD CONSTRAINT "fee_payment_intents_confirmedPaymentId_fkey" FOREIGN KEY ("confirmedPaymentId") REFERENCES "fee_payments"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leaves" ADD CONSTRAINT "leaves_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_email_domains" ADD CONSTRAINT "school_email_domains_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_purchases" ADD CONSTRAINT "finance_purchases_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "finance_suppliers"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_purchase_items" ADD CONSTRAINT "finance_purchase_items_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "finance_purchases"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_payment_settings" ADD CONSTRAINT "school_payment_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_reminder_settings" ADD CONSTRAINT "school_reminder_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "fee_day_close_snapshots_schoolId_closeDate_key" RENAME TO "uniq_fee_day_close_school_date";

-- RenameIndex
ALTER INDEX "fee_installments_invoiceId_sequenceNo_key" RENAME TO "uniq_fee_installment_invoice_seq";

-- RenameIndex
ALTER INDEX "fee_payments_schoolId_idempotencyKey_key" RENAME TO "uniq_fee_payments_idempotency";

-- RenameIndex
ALTER INDEX "idx_student_placement_history_scope" RENAME TO "studentPlacementHistory_schoolId_academicYearId_gradeLevelI_idx";

-- RenameIndex
ALTER INDEX "idx_student_placement_history_student" RENAME TO "studentPlacementHistory_studentId_academicYearId_createdAt_idx";

