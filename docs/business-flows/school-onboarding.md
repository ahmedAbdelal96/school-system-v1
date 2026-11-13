# School onboarding flow

```text
School Admin
   -> identity and defaults
   -> save progress
   -> academic year + term managers
   -> grade levels + classes managers
   -> grading scale manager
   -> module selection
   -> readiness review
   -> complete only when required checks pass
```

The browser sends progress to `PATCH /schools/:schoolId/setup/progress`. The server derives the effective school from the authenticated tenant context and rejects a path school that does not match it. Company-level operators must use an explicit, validated school context through the existing tenant guard.

`GET /schools/:schoolId/setup` returns the current settings, completed steps, active year/term, counts, and readiness checks. `POST /schools/:schoolId/setup/complete` is a final gate, not an activation or rollover action. Repeated saves overwrite the same setup state and do not create academic structures.

Existing academic creation remains separate by design: the setup flow links to the current APIs rather than duplicating their forms. This keeps date, overlap, status, school ownership, and dependency protection in one place.
