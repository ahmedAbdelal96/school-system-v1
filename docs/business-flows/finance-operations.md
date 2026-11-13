# Finance Operations

## Setup

An authorized school finance user seeds or reviews the chart, confirms school currency, creates an open period, and maps required accounts. Readiness is not inferred from a UI toggle.

## Posting

An operational mutation validates its own business state, then calls the shared ledger service with source type, source ID, event, currency, and balanced lines. A retry returns the existing journal for the same source or idempotency key.

## Closing

Closing a period blocks new journals dated inside it. Reopening is an explicit permissioned action and is audited. No journal or source record is deleted.

## Reconciliation

Readiness reports missing journals, duplicate source journals, and historical rows without a currency snapshot. These are review queues, not automatic repairs.
