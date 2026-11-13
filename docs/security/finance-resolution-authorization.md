# Finance Resolution Authorization

The currency and reconciliation controls are school-scoped by `@CurrentSchool()` and the existing tenant authorization guard. Required permissions are:

- `finance:currency-resolution:read`
- `finance:currency-resolution:manage`
- `finance:reconciliation:read`
- `finance:reconciliation:apply`

Resolution requests do not accept a client school id. The backend verifies that the referenced legacy entity belongs to the current school. Human resolutions are immutable, require a reason, record the actor and timestamp, and create an `AuditLogs` entry. Apply-safe reconciliation is explicit and cannot alter ambiguous money movement.
