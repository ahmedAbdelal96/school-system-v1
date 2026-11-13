## Phase 15 – Hardening & QA

Purpose: Production readiness across security, performance, and reliability.

### Scope

- Caching (Redis), rate limits, email verification, 2FA
- Tests (unit/e2e), performance budgets, backups, observability

### Build Sequence

1. Redis caching for hot reads; cache invalidation strategy per module
2. Global/Nested rate limits; per-user/per-school scopes
3. Email verification and optional 2FA
4. Test coverage targets; performance profiling
5. Backups/restore runbooks; metrics/logs/dashboards

### Exit Criteria

- SLO/SLA targets defined and met; security audit passes

### Verification

- Load test key endpoints; simulate failovers; verify alerting
