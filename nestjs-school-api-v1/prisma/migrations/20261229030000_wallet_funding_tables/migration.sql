-- CreateEnum
CREATE TYPE "WalletTopUpIntentStatus" AS ENUM ('Pending', 'AwaitingPayment', 'PaymentPending', 'Paid', 'Confirmed', 'Failed', 'Cancelled', 'Expired');


-- CreateEnum
CREATE TYPE "GatewayProvider" AS ENUM ('Paymob', 'Other');


-- CreateEnum
CREATE TYPE "GatewayTransactionStatus" AS ENUM ('Received', 'Verified', 'Settled', 'Rejected', 'Failed');


-- CreateEnum
CREATE TYPE "GatewayWebhookStatus" AS ENUM ('Received', 'Processed', 'Ignored', 'Failed');


-- CreateTable
CREATE TABLE "walletTopUpIntents" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "parentUserId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "status" "WalletTopUpIntentStatus" NOT NULL DEFAULT 'Pending',
    "provider" "GatewayProvider",
    "providerOrderId" VARCHAR(120),
    "providerPaymentKey" VARCHAR(120),
    "providerReference" VARCHAR(120),
    "checkoutUrl" TEXT,
    "idempotencyKey" VARCHAR(120),
    "metadata" JSONB,
    "expiresAt" TIMESTAMP(6),
    "confirmedAt" TIMESTAMP(6),
    "failedAt" TIMESTAMP(6),
    "cancelledAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "walletTopUpIntents_pkey" PRIMARY KEY ("_id")
);


-- CreateTable
CREATE TABLE "walletGatewayTransactions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "walletTopUpIntentId" UUID NOT NULL,
    "provider" "GatewayProvider",
    "providerTransactionId" VARCHAR(120),
    "providerOrderId" VARCHAR(120),
    "providerEventId" VARCHAR(120),
    "providerReference" VARCHAR(120),
    "status" "GatewayTransactionStatus" NOT NULL DEFAULT 'Received',
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "rawRequest" JSONB,
    "rawResponse" JSONB,
    "rawWebhookPayload" JSONB,
    "signatureValid" BOOLEAN,
    "verifiedAt" TIMESTAMP(6),
    "settledAt" TIMESTAMP(6),
    "errorReason" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "walletGatewayTransactions_pkey" PRIMARY KEY ("_id")
);


-- CreateTable
CREATE TABLE "gatewayWebhookLogs" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "walletTopUpIntentId" UUID,
    "provider" "GatewayProvider",
    "eventType" VARCHAR(100) NOT NULL,
    "externalEventId" VARCHAR(120),
    "headers" JSONB,
    "payload" JSONB,
    "signatureValid" BOOLEAN,
    "status" "GatewayWebhookStatus" NOT NULL DEFAULT 'Received',
    "errorReason" TEXT,
    "receivedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gatewayWebhookLogs_pkey" PRIMARY KEY ("_id")
);


-- CreateIndex
CREATE INDEX "idx_wallet_topup_intents_school_student_date" ON "walletTopUpIntents"("schoolId", "studentId", "createdAt" DESC);


-- CreateIndex
CREATE INDEX "idx_wallet_topup_intents_school_parent_date" ON "walletTopUpIntents"("schoolId", "parentUserId", "createdAt" DESC);


-- CreateIndex
CREATE INDEX "idx_wallet_topup_intents_school_status_date" ON "walletTopUpIntents"("schoolId", "status", "createdAt" DESC);


-- CreateIndex
CREATE UNIQUE INDEX "uniq_wallet_topup_intents_school_idempotency" ON "walletTopUpIntents"("schoolId", "idempotencyKey");


-- CreateIndex
CREATE INDEX "idx_wallet_gateway_transactions_school_intent_date" ON "walletGatewayTransactions"("schoolId", "walletTopUpIntentId", "createdAt" DESC);


-- CreateIndex
CREATE INDEX "idx_wallet_gateway_transactions_school_status_date" ON "walletGatewayTransactions"("schoolId", "status", "createdAt" DESC);


-- CreateIndex
CREATE INDEX "idx_wallet_gateway_transactions_school_provider_date" ON "walletGatewayTransactions"("schoolId", "provider", "createdAt" DESC);


-- CreateIndex
CREATE INDEX "idx_gateway_webhook_logs_school_status_received" ON "gatewayWebhookLogs"("schoolId", "status", "receivedAt" DESC);


-- CreateIndex
CREATE INDEX "idx_gateway_webhook_logs_school_provider_event" ON "gatewayWebhookLogs"("schoolId", "provider", "eventType", "receivedAt" DESC);


-- CreateIndex
CREATE INDEX "idx_gateway_webhook_logs_school_intent_received" ON "gatewayWebhookLogs"("schoolId", "walletTopUpIntentId", "receivedAt" DESC);


-- AddForeignKey
ALTER TABLE "walletTopUpIntents" ADD CONSTRAINT "walletTopUpIntents_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "walletTopUpIntents" ADD CONSTRAINT "walletTopUpIntents_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "walletTopUpIntents" ADD CONSTRAINT "walletTopUpIntents_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "walletGatewayTransactions" ADD CONSTRAINT "walletGatewayTransactions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "walletGatewayTransactions" ADD CONSTRAINT "walletGatewayTransactions_walletTopUpIntentId_fkey" FOREIGN KEY ("walletTopUpIntentId") REFERENCES "walletTopUpIntents"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "gatewayWebhookLogs" ADD CONSTRAINT "gatewayWebhookLogs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "gatewayWebhookLogs" ADD CONSTRAINT "gatewayWebhookLogs_walletTopUpIntentId_fkey" FOREIGN KEY ("walletTopUpIntentId") REFERENCES "walletTopUpIntents"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
