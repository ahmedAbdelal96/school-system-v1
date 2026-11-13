# REST API, DTOs, pagination and frontend contract

## Accurate contracts
Inspect `src/main.ts` for current global prefix (normally /api/v1), `src/common/dto/pagination-query.dto.ts` for existing page/limit contracts, the actual controller and service, Swagger decorators, interceptors and frontend consumer. A documented response envelope is not a substitute for checking the actual response shape.

- Controllers: explicit `@Auth` scopes, validated typed input DTOs, accurate Swagger, error and HTTP status. Use global validation with `whitelist`, `forbidNonWhitelisted`; validate nested DTOs, enum/date/UUID and allowed sort/search fields.
- Services: resolve actor and ownership; verify school, relations, status and state machine; do not accept malicious schoolId or role fields from payload.
- Outputs: explicit allowlisted DTOs, not raw Prisma records or nested PII. Record-level filtering applies to list, count, aggregate, export and detail. No raw stack, SQL, internal enum or sensitive field leak.
- Errors: 400 invalid input; 401 invalid session; 403 forbidden actor; 404 non-disclosing absent/cross-school entity; 409 duplicate/concurrent state conflict; meaningful stable business error codes for localization.
- Schema/contract evolution: additive fields first; no silently renamed endpoint or changed envelope, count or enum; update OpenAPI, tests and school-dashboard API client/hook together.

## Mandatory bounded lists
Every user-facing student/teacher/parent roster, class list, timetable, attendance, finance, report, search, picker, audit, notification and dashboard drilldown **must paginate at the backend**; do not trust frontend slice or `findMany` with no limit.

- Reuse project `PaginationQueryDto` where compatible (currently page=1, limit=10, max=100).
- Page-based pagination for stable small lists; cursor/seek for large or changing feeds. Keep contract consistent with caller.
- Deterministic order with unique tie-breaker (for example createdAt/id). Validate user-sort against safe allowlist, never interpolate SQL column names.
- Exact same school/role/filter rules for list data and total count. Filters include archive/deleted/year/class/status/search as appropriate.
- Tenant-aware compound indexes follow actual query order; benchmark realistic cardinality.
- Page bounds and max-size enforced; empty/last/overflow pages handled gracefully.
- Cursor must be validated, opaque where appropriate, and bound to school/filter/permission context to prevent replay-based cross-scope leakage.
- Large export: explicit authorized streamed or paginated job with quotas and audited access; do not turn GET into entire database dump.
- Consistent metadata: total/pages for offset; hasNext/nextCursor for cursor. Follow existing consumer contracts.

## API acceptance matrix
First/last/empty/out-of-range page; invalid page/limit/sort; search and date boundaries; deletion/insertion between pages; wrong-school and same-school wrong-role; malformed nested foreign keys; stable sort; large data; response content no PII; frontend cache keys, invalidation and correct pagination controls.

## Cross-stack handoff
For API changes document: METHOD + PATH | actors/permissions | school/ownership | request DTO | response DTO | paging | errors | status transitions | side effects | frontend paths/hooks | executed tests. Consult frontend `school-frontend-architect` skill. Do not replace missing backend behavior with frontend mock state.
