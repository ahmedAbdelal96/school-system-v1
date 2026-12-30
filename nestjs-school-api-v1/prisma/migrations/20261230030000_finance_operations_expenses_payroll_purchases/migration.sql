-- CreateEnum
CREATE TYPE "FinanceExpenseStatus" AS ENUM ('PENDING', 'POSTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FinancePurchaseStatus" AS ENUM ('ORDERED', 'RECEIVED', 'PAID');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID');

-- CreateTable
CREATE TABLE "finance_expenses" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "date" DATE NOT NULL,
    "paymentMethod" VARCHAR(30) NOT NULL,
    "status" "FinanceExpenseStatus" NOT NULL DEFAULT 'PENDING',
    "description" TEXT,
    "attachmentUrl" VARCHAR(1000),
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "journalId" UUID,
    "createdBy" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "finance_expenses_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "salary_structures" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "employeeUserId" UUID NOT NULL,
    "baseSalary" DECIMAL(12,2) NOT NULL,
    "allowances" JSONB NOT NULL DEFAULT '[]',
    "deductions" JSONB NOT NULL DEFAULT '[]',
    "currency" VARCHAR(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" UUID,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" VARCHAR(3) NOT NULL,
    "totalNet" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paymentMethod" VARCHAR(30),
    "paidDate" DATE,
    "journalId" UUID,
    "createdBy" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "payroll_run_items" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "employeeUserId" UUID NOT NULL,
    "baseSalary" DECIMAL(12,2) NOT NULL,
    "allowances" JSONB NOT NULL DEFAULT '[]',
    "deductions" JSONB NOT NULL DEFAULT '[]',
    "absenceDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "netPay" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "payroll_run_items_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "finance_purchases" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "supplierName" VARCHAR(255) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "date" DATE NOT NULL,
    "description" TEXT,
    "status" "FinancePurchaseStatus" NOT NULL DEFAULT 'ORDERED',
    "paymentMethod" VARCHAR(30),
    "receivedAt" TIMESTAMP(6),
    "paidDate" DATE,
    "journalId" UUID,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "finance_purchases_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE INDEX "idx_finance_expenses_school_date" ON "finance_expenses"("schoolId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_finance_expenses_school_status_date" ON "finance_expenses"("schoolId", "status", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_finance_expenses_school_category" ON "finance_expenses"("schoolId", "category");

-- CreateIndex
CREATE INDEX "idx_salary_structures_school_active" ON "salary_structures"("schoolId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_salary_structures_school_employee" ON "salary_structures"("schoolId", "employeeUserId");

-- CreateIndex
CREATE INDEX "idx_payroll_runs_school_status" ON "payroll_runs"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_payroll_runs_school_period" ON "payroll_runs"("schoolId", "year", "month");

-- CreateIndex
CREATE INDEX "idx_payroll_items_school_employee" ON "payroll_run_items"("schoolId", "employeeUserId");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_payroll_items_run_employee" ON "payroll_run_items"("runId", "employeeUserId");

-- CreateIndex
CREATE INDEX "idx_finance_purchases_school_date" ON "finance_purchases"("schoolId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_finance_purchases_school_status_date" ON "finance_purchases"("schoolId", "status", "date" DESC);

-- AddForeignKey
ALTER TABLE "payroll_run_items" ADD CONSTRAINT "payroll_run_items_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_runs"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

