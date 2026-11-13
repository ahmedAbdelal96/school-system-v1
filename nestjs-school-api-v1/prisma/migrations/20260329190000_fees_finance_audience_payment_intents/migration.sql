-- CreateEnum
CREATE TYPE "FeePaymentIntentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'EXPIRED');

-- CreateTable
CREATE TABLE "fee_payment_intents" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "FeePaymentIntentStatus" NOT NULL DEFAULT 'PENDING',
    "allocationPlan" JSONB NOT NULL,
    "requestedByUserId" UUID,
    "createIdempotencyKey" VARCHAR(120) NOT NULL,
    "confirmIdempotencyKey" VARCHAR(120),
    "requestHash" VARCHAR(64) NOT NULL,
    "note" TEXT,
    "providerReference" VARCHAR(120),
    "confirmedPaymentId" UUID,
    "confirmedAt" TIMESTAMP(6),
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "failedReason" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "fee_payment_intents_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uniq_fee_payment_intents_create_idem" ON "fee_payment_intents"("schoolId", "createIdempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_fee_payment_intents_confirm_idem" ON "fee_payment_intents"("schoolId", "confirmIdempotencyKey");

-- CreateIndex
CREATE INDEX "idx_fee_payment_intents_student_status" ON "fee_payment_intents"("schoolId", "studentId", "status");

-- CreateIndex
CREATE INDEX "idx_fee_payment_intents_invoice" ON "fee_payment_intents"("schoolId", "invoiceId");

-- CreateIndex
CREATE INDEX "idx_fee_payment_intents_status_expiry" ON "fee_payment_intents"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "fee_payment_intents" ADD CONSTRAINT "fee_payment_intents_confirmedPaymentId_fkey"
FOREIGN KEY ("confirmedPaymentId") REFERENCES "fee_payments"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
