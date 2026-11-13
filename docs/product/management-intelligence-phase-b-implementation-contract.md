# Management Intelligence — Phase B Implementation Contract

## Purpose

This contract defines the first implementation slice for management intelligence. It extends the existing dashboard intelligence response and reuses existing domain data. It does not create a second accounting, complaints, staffing, or partner source of truth.

## Common indicator contract

Each indicator contains:

- `key`: stable machine identifier;
- `domain`: `COMPLAINTS`, `STAFF_OPERATIONS`, `PARTNERS`, or `HEALTH`;
- `status`: `healthy`, `attention`, `critical`, `unavailable`, `partial`, `restricted`, or `not_configured`;
- `value`: numeric value when meaningful, otherwise `null`;
- `unit`: optional display unit;
- `source`: domain table or existing read model;
- `period`: the exact snapshot period;
- `freshness`: generation timestamp;
- English and Arabic explanations;
- optional drill-down URL and label;
- optional count breakdown.

Missing data is never represented as a healthy zero. Permission denial is represented as `restricted`; missing configuration as `not_configured`; no observations as `unavailable`.

## Implementable now

| Indicator | Definition and formula | Source | Permission | Drill-down |
| --- | --- | --- | --- | --- |
| Open complaints | Count of complaints in `SUBMITTED` or `UNDER_REVIEW` for the authenticated school | `Complaints` | `complaints:view` or `complaints:manage` | Complaints management workspace |
| Oldest open complaint age | Hours from the oldest open complaint `createdAt` to generation time; `null` when no open complaint exists | `Complaints` | Same as open complaints | Complaints management workspace |
| Complaint status distribution | Count by persisted complaint status for the school | `Complaints` | Same as open complaints | Complaints management workspace |
| Recent complaint activity | Count of complaints created in the preceding 30 calendar days | `Complaints` | Same as open complaints | Complaints management workspace |
| Timetable coverage | Active timetable slots for the active academic year, split into assigned and unassigned teacher slots | `Timetables`, `AcademicYears` | `requests:view:management` (existing management operations capability) | `/admin/timetables/classes` |
| Pending staff requests | `Leaves` rows in `Pending` status for the school | `Leaves` | `requests:view:management` | `/admin/requests` |
| Pending partner settlements | `CALCULATED` plus `PENDING_APPROVAL` settlement count | `PartnerSettlements` | `partners:settlements:view` | `/admin/partner-management` |
| Approved unpaid settlements | `APPROVED` settlement count; amount is returned only with the same settlement permission | `PartnerSettlements` | `partners:settlements:view` | `/admin/partner-management` |
| Paid settlements, 30 days | `PAID` settlements with `paidAt` in the preceding 30 calendar days | `PartnerSettlements` | `partners:settlements:view` | `/admin/partner-management` |
| Finance overdue snapshot | Existing Phase A `>60` day overdue aggregate; no new aging rule | Existing Phase A finance aggregate | `finance:reports:read` or settlement permission | Existing finance workspace |
| Academic risk snapshot | Existing Phase A count of students with score `<60`; no new grading rule | Existing Phase A academic aggregate | Dashboard response scope | Grade reports |
| Attendance snapshot | Existing Phase A today aggregate. `attention` means at least one recorded absence; no new attendance target is introduced | Existing Phase A attendance aggregate | Dashboard response scope | Attendance workspace |

## Explicitly not configured or deferred

- Complaint SLA breach/overdue status: no SLA policy or calendar is currently configured. The response exposes `complaints_sla_policy` as `not_configured` and never calls a complaint overdue.
- Composite five-pillar health score: deferred. The legacy Phase A `campusHealthScore` remains for compatibility and is not a Phase B metric.
- Staffing shortage, payroll, salary, evaluation, and private HR indicators: deferred or excluded from this slice.
- Partner aging by due date, expected payment date, or accounting anchor: deferred until an approved policy exists.
- Predictive, financial, or cross-domain scoring: deferred.

## Security and masking

All queries receive the authenticated `schoolId`. Capability checks use existing permission names. Restricted indicators contain no counts, amounts, breakdowns, or identifiers. Internal complaint notes are never read by this model.

## Freshness and failure behavior

The model is a bounded aggregate snapshot generated with the dashboard response and cached by school plus permission audience. A failed optional domain query must not expose partial private data; it returns that domain as `partial` or `unavailable` and leaves the legacy response intact.
