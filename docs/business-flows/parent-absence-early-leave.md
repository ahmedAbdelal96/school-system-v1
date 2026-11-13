# Parent Absence and Early Leave

1. The parent opens the requests page and selects a linked child.
2. The parent chooses absence or early leave.
3. The parent enters the date range, reason, and optional note/pickup details. Early leave also requires a time.
4. The server validates school ownership, parent-child linkage, active academic year, enrollment, date range, and duplicates.
5. A pending request is created and appears in the parent history.
6. Management reviews the request and approves or rejects it with an optional approval note or required rejection comment.
7. The parent can cancel only while the request is pending.

The request does not silently mark attendance or release a student. Those effects must be implemented as explicit integrations with their own authorization and audit rules.

## Failure recovery

Validation errors remain on the form and identify the invalid field. Conflict errors explain that a matching request already exists or that the request is no longer pending. A retry can reuse an idempotency key safely.

