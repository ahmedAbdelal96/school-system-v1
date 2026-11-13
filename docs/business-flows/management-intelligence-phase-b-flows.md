# Phase B — Domain-Specific Management Intelligence

## Business Flows Discovery

**Status:** `IMPLEMENTATION SLICE VERIFIED IN CODE AND BROWSER — REPOSITORY BASELINE BLOCKERS REMAIN`

## Common management decision loop

```text
Read authoritative domain state
        ↓
Calculate an approved, explainable indicator
        ↓
Show permission-aware status and source period
        ↓
Open filtered domain workspace
        ↓
Operator acts through the domain workflow
        ↓
Read model refreshes after the approved freshness window
```

The intelligence flow does not change domain state directly.

## Complaints flow

1. A user creates a complaint through the complaints API; the server validates school, category, optional related student, attachments, and parent-child scope.
2. The complaint starts at `SUBMITTED` and receives a history record.
3. Management can view the school-scoped queue, detail, timeline, public responses, and internal notes according to permissions.
4. A future intelligence view may identify open volume, age, response time, or resolution time.
5. It may label a complaint “overdue” only after the product defines the clock, qualifying event, deadline, and category/severity policy.
6. The action opens the management complaint workspace; status changes and responses remain domain operations.

## HR / staff capacity flow

1. The system reads teachers/staff, timetables, teacher-subject assignments, and approved operational requests.
2. Academic operations reports provide existing coverage and gap semantics.
3. A future management view may show a coverage or approval indicator for a selected school/academic context.
4. The user drills into timetable gaps or management requests and acts there.
5. Salary, evaluations, and confidential employee details never enter the general management flow.
6. No staffing capacity alert should be emitted until the roster, denominator, period, and threshold are approved.

## Partner settlement flow

1. Redemptions create partner financial obligations according to the partner direction and school currency rules.
2. Settlement calculation selects open obligations for a partner and period, creates settlement lines, and marks obligations settled.
3. Settlement progresses through calculation/approval/payment states under explicit permissions.
4. Payment creates the ledger journal inside the transaction; reversal references the original journal and reopens obligations according to the existing domain rules.
5. A future management indicator may count pending approvals or approved unpaid settlements and link to the settlement workspace.
6. Amount visibility and aging labels require finance policy; no dashboard shortcut bypasses settlement or ledger authorization.

## Health-indicator flow

1. Each domain publishes an indicator with its own source, period, freshness, status, explanation, and action.
2. The dashboard presents domain indicators separately so a manager can distinguish finance, attendance, academic, complaints, staffing, partner, security, and data-quality conditions.
3. The current `campusHealthScore` can be displayed only as existing behavior until a product decision approves its inputs and weights.
4. If an indicator is not configured or data is incomplete, the UI says so; it does not silently report “healthy”.
5. A composite score, if approved later, must link to its component indicators and calculation version.

## Drill-down rules

| Indicator | Future drill-down | Required context |
|---|---|---|
| Complaints | `/admin/complaints/manage` with management permission, otherwise `/admin/complaints` | school, status/age filter, approved SLA context |
| Staff coverage | `/admin/timetables/classes` | school, academic year, term, coverage definition |
| Pending staff requests | `/admin/requests` | school, request type/status, date period |
| Partner settlement action | `/admin/partner-management` | school, direction, settlement status, currency |
| Finance/attendance/academic | Existing finance, attendance, or grades reports | same period and semantics as source metric |
| Security/data quality | Existing security/compliance or data-quality workspace | permission and investigation scope |

## Empty, partial, and error behavior

- **No records:** show “no items require attention for this period”, not a fabricated zero-risk score when the source is not configured.
- **Not configured:** distinguish missing policy/configuration from a healthy result.
- **Partial source:** show the affected domain as partial and keep other domains available.
- **Permission denied:** hide restricted values and provide a neutral restricted state; do not leak counts or amounts.
- **Request failure:** preserve no stale success claim; provide retry and last-updated information only when the response explicitly supports it.
