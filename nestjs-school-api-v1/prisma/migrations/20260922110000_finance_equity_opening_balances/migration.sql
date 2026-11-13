-- Add the accounting equity classification without rewriting existing ledger data.
ALTER TYPE "LedgerAccountType" ADD VALUE IF NOT EXISTS 'EQUITY';
