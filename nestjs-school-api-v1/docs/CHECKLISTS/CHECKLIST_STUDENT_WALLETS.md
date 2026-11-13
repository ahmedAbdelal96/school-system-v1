## Checklist – STUDENT_WALLETS

### Scope

- [ ] Track balances per student; top-ups and debits

### Endpoints

- [ ] GET /wallets/:studentId
- [ ] POST /wallets/:studentId/topup
- [ ] POST /wallets/:studentId/debit

### Acceptance

- [ ] Balance invariant holds; idempotency keys for payments
