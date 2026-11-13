# Finance test infrastructure

The full backend Jest command with `--runInBand` produced 59 passing suites and 317 passing tests; five legacy integration suites failed at module loading; two suites were skipped. Aggregate output was 66 suites and 335 tests, including 18 skipped tests.

Finance service and wallet unit suites cover invoice generation, payment ledger behavior, adjustments, reversals, and idempotency. They do not prove PostgreSQL concurrency, GL reconciliation, currency consistency, period closing, or historical placement reporting.

The five load failures are:

1. `test/integration/reliability-queue-runtime.integration.spec.ts` imports the removed `src/modules/notifications/repositories/notification.repository`.
2. `test/integration/reliability-phase2.integration.spec.ts` imports the removed `src/modules/notifications/services/idempotency.service`.
3. `test/integration/real-endpoints-authz-matrix.integration.spec.ts` imports old auth paths.
4. `test/integration/high-risk-endpoints-authz-matrix.integration.spec.ts` imports old auth paths.
5. `test/integration/authorization-matrix.integration.spec.ts` imports old auth paths.

Current canonical locations are under `src/modules/engagement/notifications` and `src/modules/platform/auth`. These are test drift findings; tests were not changed in Phase 9A.

Missing finance readiness coverage includes concurrent payment allocation/generation, account provisioning and posting, currency, periods, report reconciliation after adjustments/reversals, and historical academic placement behavior.
