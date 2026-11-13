## Checklist – <MODULE_NAME>

### Scope & Responsibilities

- [ ] Clear 1–3 sentence description of what the module owns

### Endpoints

- [ ] CRUD endpoints defined with routes and guards
- [ ] Pagination, filtering, sorting
- [ ] Soft delete and restore (if applicable)
- [ ] Custom actions (list here)

### DTOs & Validation

- [ ] DTOs created with decorators (class-validator/class-transformer)
- [ ] Enums/types align with Prisma schema
- [ ] Invariants validated (unique constraints, cross-field rules)

### AuthZ & Multi-tenancy

- [ ] Roles/permissions matrix documented
- [ ] Guards applied (`jwt`, `roles`, `permissions`, `school-access`)
- [ ] School scoping enforced for all queries

### Service Logic

- [ ] Prisma queries use proper includes/selects
- [ ] Transactions used where needed
- [ ] Idempotency and concurrency considerations
- [ ] Business rules captured (list specifics)

### Cross-Cutting

- [ ] Swagger decorators for DTOs and controllers
- [ ] Error taxonomy (400/401/403/404/409/422) consistent
- [ ] Logging via `AppLoggerService`
- [ ] Events emitted/consumed (if any)
- [ ] Caching strategy (if applicable)
- [ ] Rate limits (if applicable)

### Files/Uploads (if applicable)

- [ ] Storage provider configured
- [ ] Thumbnail/derivative generation
- [ ] Retention/orphan cleanup

### Testing

- [ ] Unit tests for services/guards
- [ ] e2e tests for controllers
- [ ] Seed scenarios implemented

### Observability & Ops

- [ ] Metrics and audit logs
- [ ] Config toggles and feature flags (if applicable)

### Acceptance Criteria

- [ ] Bullet list of testable outcomes for this module
