# F1.2 Reconciliation Audit

The dry-run was executed against the development database after migration 45. There are no normal ledger journals in the current schools, so missing source journals are treated as human-decision legacy findings; no journal is fabricated.

| School | Safe deterministic repairs | Human decisions | Critical duplicate findings |
|---|---:|---:|---:|
| Nile Buds Nursery - Cairo | 0 | 706 | 0 |
| Al Mostaqbal National School - Giza | 0 | 1,500 | 0 |
| Mediterranean International School - Alexandria | 0 | 1,271 | 0 |

The apply-safe command was implemented and is idempotent. Because the safe bucket is empty, it performs no mutation and reports the policy notes. Invoice balances, allocations, adjustments, reversals, wallet state, periods, and journal source references are not rewritten by this phase.
