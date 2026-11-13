# F1.2 Historical Currency Audit

Audited against `localhost:5432/smart_school_system` in development after migration 45.

| School | Invoice gaps | Payment gaps | Allocation gaps | Adjustment gaps | Reversal gaps | Total | Deterministic | Ambiguous | Resolved |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nile Buds Nursery - Cairo | 291 | 386 | 693 | 21 | 8 | 1,399 | 0 | 1,399 | 0 |
| Al Mostaqbal National School - Giza | 595 | 833 | 1,500 | 49 | 23 | 3,000 | 0 | 3,000 | 0 |
| Mediterranean International School - Alexandria | 520 | 692 | 1,231 | 37 | 22 | 2,502 | 0 | 2,502 | 0 |

The source rows remain unchanged. `Schools.currency=EGP` and `SchoolSettings.currency=SAR` for all three schools; this is reported as a critical mismatch, not resolved by assumption. No deterministic application or human resolution was executed.
