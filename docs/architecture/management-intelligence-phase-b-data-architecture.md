# Phase B — Domain-Specific Management Intelligence

## Data Architecture Discovery

**Status:** `IMPLEMENTATION SLICE DOCUMENTED — POLICY ITEMS DEFERRED`

## Architecture boundary

```text
Domain source of truth
        ↓
Existing domain report / Phase A aggregate
        ↓
Domain-specific management read model (future, only after definitions)
        ↓
Permission-aware dashboard contract
        ↓
Drill-down to the authoritative workspace
```

The management layer is read-only. It must never write complaint status, leave status, settlement status, ledger journals, or HR records.

## Domain source map

| Domain | Authoritative sources | Existing read/report boundary | Future read-model owner |
|---|---|---|---|
| Complaints | `Complaints`, history, responses, notes, attachments, categories | Complaints service/controller and management UI | Complaints-owned aggregate or a dashboard adapter; SLA policy must be supplied by product |
| Staff capacity | `Staff`, `Teachers`, `TeacherSubjects`, `Timetables`, `Leaves`, operational request service | Timetable statistics, academic operations reports, requests service, employee command | Domain/report service; do not use employee-command heuristics as institutional truth |
| Partner settlement | partner/offer/redemption/obligation/settlement/ledger models | Partner management service/controller and finance ledger | Partner/finance-owned aggregate; ledger remains payment truth |
| Operational indicators | finance invoices/ledger, grades, attendance, enrollments, requests, security reports | Phase A dashboard and domain report services | Operational intelligence adapter with domain contracts |

## Phase A reuse rules

- Reuse `DashboardService` finance and academic aggregation semantics where the metric has the same definition.
- Reuse the date-bounded attendance semantics documented by Phase A: `timestamp >= today AND timestamp < tomorrow`.
- Reuse existing dashboard cache key boundaries only after deciding invalidation and freshness expectations.
- Do not copy SQL or create parallel counts for finance, attendance, academic risk, placement, or family intelligence.
- Add a separate domain aggregate only when the source data and product semantics are not represented by an existing read model.

## Proposed future query boundaries

The approved ORM boundary is the bounded aggregate read model documented in the [implementation contract](../product/management-intelligence-phase-b-implementation-contract.md). No domain write path or second source of truth was introduced.

### Complaints

An aggregate may count school-scoped statuses and return age buckets only after open-status and SLA definitions are approved. First-response and resolution duration should derive from history/public-response timestamps, not from a new mutable summary field unless a later decision requires one.

### Staff capacity

Coverage should consume `AcademicOperationsReportsService` semantics rather than infer capacity from raw teacher count. Pending requests should use the operational-request mapping for `Leaves`; there is no separately confirmed `staffRequests` table in the current schema. Any capacity ratio must define roster, active period, academic context, and denominator before query design.

### Partner settlements

Settlement counts and amounts should read `PartnerSettlements`/`PartnerSettlementLines` with school and direction scope. Payment state must reconcile to the ledger journal created by partner settlement payment. Aging must use an approved anchor and must not be inferred from `createdAt` without policy.

### Health indicators

Prefer a response containing separate domain indicators, each with source timestamp, period, freshness, status, explanation, and action URL. A composite score requires a versioned policy and explicit missing-data semantics; it should not silently reuse the current implementation weights.

## Tenant and authorization boundaries

- Every read query must bind to the authenticated school context; company-level targeting requires the existing explicit, validated path.
- Management intelligence must call or reuse domain services that enforce permissions; a dashboard-level role check is not a substitute for domain authorization.
- Complaint details and internal notes stay behind complaint permissions.
- Partner amounts and ledger details stay behind settlement/finance permissions and masking rules.
- HR salary and evaluation data are never part of general management intelligence.
- Student-linked complaint or operational details remain subject to parent/student privacy rules.

## Caching and freshness

The current dashboard module uses cache TTLs (including a three-minute executive intelligence cache), and employee work queues have their own cache. These are implementation facts, not approved product freshness guarantees. Before implementation decide:

- acceptable staleness per metric;
- invalidation events for complaint/leave/settlement/attendance changes;
- whether partial cached responses are allowed;
- how school context and role masking interact with cache keys;
- whether finance-sensitive values require a separate masked/unmasked cache variant.

## Performance opportunities to investigate later

- indexed complaint status/date and school/category access;
- settlement status/period/direction access;
- avoiding duplicate finance/attendance/academic scans;
- bounded, paginated drill-down queries;
- database-side aggregation for large populations;
- avoiding N+1 detail hydration from dashboard cards.

No index, SQL, cache, schema, or performance change was made in this discovery phase.
