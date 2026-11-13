# Risks, Inconsistencies, and Missing Constraints

## High priority

1. **Large uncommitted surface:** 383 backend and 247 frontend paths are changed/untracked. Release intent and review boundaries are unclear.
2. **Authorization drift risk:** global guards and many local scope resolvers duplicate tenant policy; permission enforcement is inconsistent and elevated-role bypass is broad.
3. **Test health:** 12 of 51 backend unit suites failed. Failures include missing service imports, incomplete controller test providers, missing logger mocks, and tenant-scope expectations without a school context.
4. **Frontend lint:** 43 errors and 32 warnings were reported. Errors include synchronous state updates inside effects in transport socket context and sidebar code.
5. **Frontend build verification:** compilation succeeded, but the 120-second command timed out during TypeScript validation; a final production-build result is unknown.

## Medium priority

- `NotificationsModule` appears twice in `AppModule` imports.
- Schema status fields for academic years and terms are strings rather than enums or constrained values.
- School settings capability is broader in the schema than in verified service/UI behavior.
- Many school relationships are protected by service checks rather than composite database constraints, leaving a larger application correctness surface.
- Historical and current attendance models/paths coexist, increasing migration and reporting complexity.
- The backend lint command was not completed within 60 seconds and produced no useful output before timeout; lint health is therefore unverified, not passing.
- Existing source contains encoding/mojibake-looking comments/log strings in places; frontend i18n validation passes, but backend text quality was not normalized in this phase.

## Missing constraints to evaluate

- One active academic year per school.
- Non-overlapping academic years and terms.
- Term dates contained within the parent academic year.
- Same-school composite uniqueness for relationships currently checked in services.
- Consistent soft-delete filtering and restore authorization across all modules.
- School-scoped uniqueness for globally unique user email and other identifiers where product policy requires it.

These are review targets, not changes made in Phase 0.
