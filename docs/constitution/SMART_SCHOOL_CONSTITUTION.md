# Smart School System Constitution

**Document Identifier:** CONST-001  
**Status:** Mandatory & Inviolable Engineering Law  
**Applies To:** All Engineers, Designers, Product Managers, and AI Coding Agents  
**Target Repository:** Smart School Operating Platform (`nestjs-school-api-v1`, `school-dashboard`, `docs`)

---

## Preamble

This Constitution establishes the immutable architectural, design, security, and quality standards for the **Smart School System**. Every line of code written, every API designed, and every UI component rendered must comply with these 22 engineering laws without exception.

---

## Article 1: Product Engineering Philosophy

1. **Mission-Critical Reliability:** A school operating system governs child safety, legal compliance, and tuition livelihoods. Software failures disrupt classrooms, buses, and financial payrolls. Build with zero tolerance for data corruption.
2. **Domain-Driven Cohesion:** Every feature belongs to an established business domain (`platform`, `people`, `academics`, `operations`, `engagement`). Never create loose, unclassified helper dumps.
3. **Zero Phantom Operations:** Side-effects (notifications, payments, ledger postings) must never execute in uncommitted transactions. What is recorded in the UI must be cryptographically and relationally true in the database.
4. **Ruthless Ergonomics:** Software that requires excessive clicks or manual typing slows school operations. Design for lightning speed, keyboard hotkeys, and automated defaults.

---

## Article 2: Backend Architecture & Folder Structure Rules

The backend (`nestjs-school-api-v1`) enforces a strict micro-modular architecture partitioned under `src/modules/`:

```
nestjs-school-api-v1/src/
├── common/                     # Cross-cutting filters, interceptors, guards, decorators, tenant utilities
├── config/                     # Type-safe environment loaders
├── database/prisma/            # Prisma service and database lifecycle extensions
├── modules/
│   ├── platform/               # Auth, Users, Roles, Permissions, Schools, Security, Audits, Rate Limits
│   ├── people/                 # Students, Parents, Teachers, Staff, Student Admissions
│   ├── academics/              # AcademicYears, Terms, GradeLevels, Classes, Timetables, Exams, Grades
│   ├── operations/             # FeesFinance, Ledger, Transport, Library, Medical, Cafeteria, NFC, Wallets
│   └── engagement/             # Notifications, Announcements, Messaging, Complaints, Partner Management
└── queue/                      # BullMQ queue processors and worker definitions
```

### Module Structure Invariants:
- Every submodule must contain its own:
  - `[name].module.ts`: Root module registration.
  - `[name].controller.ts`: REST endpoint declarations with `@Auth()` and Swagger docs.
  - `[name].service.ts`: Isolated business logic and Prisma queries.
  - `dto/`: Strongly typed request/response DTOs with `class-validator` and `class-transformer`.
  - `[name].service.spec.ts`: Unit tests verifying edge cases.
- **Cross-Module Dependency Rule:** Modules communicate via exported services injected through standard NestJS DI. Never bypass a module to execute direct cross-domain database mutations.

---

## Article 3: Frontend Feature Architecture Rules

The frontend (`school-dashboard`) enforces a **Domain-Driven Feature Bundle Architecture** under `src/features/`:

```
school-dashboard/src/
├── app/[locale]/               # Next.js 16 App Router localized routing tree
│   ├── (auth)/                 # Public authentication pages
│   ├── admin/                  # School ERP management workspaces
│   ├── parent/                 # Multi-child parent portal
│   ├── teacher/                # Classroom teacher cockpit
│   ├── student/                # Student self-service
│   ├── driver/                 # Bus transport & boarding portal
│   ├── staff/                  # Staff HR self-service
│   └── super-admin/            # Platform multi-tenant administration hub
└── features/[feature-name]/    # Encapsulated feature package
    ├── api/                    # Typed Axios HTTP client methods
    ├── hooks/                  # TanStack React Query custom hooks (queries + mutations)
    ├── types/                  # TypeScript interfaces, DTOs, and view models
    └── components/             # Presentational and smart UI components
```

### Feature Encapsulation Rules:
1. All API network calls for a feature must live in `features/[feature]/api/[feature]-api.ts`.
2. All React Query hooks must live in `features/[feature]/hooks/use-[feature].ts` with explicit query keys and precise cache invalidations.
3. App Router page files (`app/[locale]/.../page.tsx`) must remain ultra-thin coordinator views that import feature components.

---

## Article 4: Design System Rules

1. **Theme Foundation:** Tailwind CSS v4 design system utilizing semantic CSS variables (`bg-surface-primary`, `text-text-primary`, `border-border-strong`).
2. **First-Class Bilingualism (RTL/LTR):**
   - Modern Standard Arabic (MSA) is a primary tier-1 language, not an afterthought.
   - Use logical CSS utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) exclusively. Never use hardcoded directional classes (`ml-*`, `mr-*`, `left-*`, `right-*`) for layout.
3. **Typography:**
   - Arabic: Cairo / IBM Plex Sans Arabic.
   - English: Plus Jakarta Sans / Inter.
   - Strictly avoid layout shifts when switching locales.

---

## Article 5: Color & Token Usage Rules

Keep color values in the centrally owned theme/token layer. New or changed components use semantic tokens for surfaces, text, status, domain accents and charts, including light/dark variants; do not embed hex values or direct palette shades in individual components. When a token is missing, add a semantic mapping centrally and preserve the intended domain color and contrast. Migrate existing components incrementally within the authorized task.

```
========================================================================================================
TOKEN CATEGORY          SEMANTIC TOKEN CLASS                    INTENDED USAGE
========================================================================================================
Surfaces                bg-surface-primary                      Page background, card background
                        bg-surface-secondary                    Sidebar, modal headers, drawers
                        bg-surface-tertiary                     Input backgrounds, hover states, table headers

Borders                 border-border-light                     Subtle dividers, table row borders
                        border-border-strong                    Card borders, modal containers

Text                    text-text-primary                       Headings, active values, primary copy
                        text-text-secondary                     Captions, timestamps, secondary labels
                        text-text-muted                         Disabled placeholders, breadcrumbs

Semantic States         centrally defined success tokens        Success, Active, Paid, Present
                        centrally defined warning tokens        Warning, Pending, Due, Late
                        centrally defined danger tokens         Danger, Overdue, Absent, Suspended
                        centrally defined info tokens           Informational, Draft, Calculated
========================================================================================================
```

---

## Article 6: Reusable Component Strategy

1. **Primitives First:** Reuse base UI primitives from `@/components/ui/` (`Button`, `Input`, `Modal`, `NativeSelect`, `Badge`).
2. **Never Duplicate Common Selectors:** Never build ad-hoc dropdowns for students, teachers, classes, or academic years. Reuse established ComboBox selectors with client-side fuzzy search.
3. **Semantic Status Badges:** Every domain entity state (StudentStatus, InvoiceStatus, AttendanceStatus, PartnerStatus) must have a dedicated badge component rendering localized labels and semantic tokens.
4. **Single Responsibility:** Break complex forms into logical multi-step wizards using standard progression bars.

---

## Article 7: Page Composition Standards

Every management workspace must follow a standard structural layout:

```
+----------------------------------------------------------------------------------------------------+
|  [Page Header: Breadcrumbs / Title / Entity Count Badge]           [Action Bar: Refresh / Primary]  |
+----------------------------------------------------------------------------------------------------+
|  [Filter & Search Bar: Search Input | Facet Selectors | Date Range | Active Filter Chips]          |
+----------------------------------------------------------------------------------------------------+
|  [Main Workspace: Virtualized Table / Metric Cards / Responsive Grid]                              |
|  - Loading: Structured skeleton matching exact columns                                             |
|  - Empty: Semantic illustration + contextual call-to-action button                                  |
|  - Error: Clear error message + retry button                                                       |
+----------------------------------------------------------------------------------------------------+
|  [Pagination Bar: Page size selector | Total records counter | Page navigation buttons]             |
+----------------------------------------------------------------------------------------------------+
```

---

## Article 8: UX Principles & Human-Centered Design

1. **Zero Free-Text UUIDs:** Administrators, teachers, and parents must never be asked to manually type or copy-paste UUID strings. Always provide searchable selectors.
2. **No Raw Database Enums:** Never display raw enum strings (e.g., `PENDING_APPROVAL`, `SCHOOL_TO_PARTNER`) to the user. Always render translated, human-friendly phrases.
3. **Keyboard-First Hotkeys:** Power users must be able to navigate grids with `Tab`/`Enter` and access global search via `Ctrl + K`.
4. **Fail-Closed Financial Feedback:** When a financial action is blocked (e.g., ledger mapping unconfigured), display a clear, localized explanation rather than a generic error code.

---

## Article 9: Database Modeling Rules

1. **Strict Multi-Tenancy:** Every functional model in `prisma/schema.prisma` must have an indexed `schoolId String` foreign key referencing `Schools`.
2. **Tenant-Scoped Unique Constraints:** Natural keys must be unique within a school tenant (e.g., `@@unique([schoolId, code])`, `@@unique([schoolId, studentCode])`).
3. **Soft Deletions:** Critical business records must preserve historical integrity using soft delete columns:
   ```prisma
   isDeleted Boolean   @default(false)
   deletedAt DateTime?
   deletedBy String?
   ```
4. **Balanced Ledger Invariant:** Financial mutations must write to `LedgerJournal` and `LedgerPosting` enforcing:
   $$\sum \text{Debit} = \sum \text{Credit}$$

---

## Article 10: API Standards & Data Contracts

1. **Global Prefix:** All REST routes must use the standard `/api/v1/` prefix.
2. **Uniform Response Envelope:**
   ```json
   {
     "success": true,
     "data": { ... },
     "meta": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 },
     "message": "Localized operation message"
   }
   ```
3. **HTTP Status Codes:**
   - `200 OK`: Successful read or update.
   - `201 Created`: Successful creation.
   - `400 Bad Request`: Validation failure (returns field error array).
   - `401 Unauthorized`: Missing or expired JWT token.
   - `403 Forbidden`: Insufficient role, persona, or permission.
   - `404 Not Found`: Entity does not exist within the active school tenant.
   - `409 Conflict`: Business state conflict (e.g., duplicate unique constraint or missing ledger mapping).

---

## Article 11: Security & Multi-Tenancy Invariants

1. **The `@Auth()` Guard Chain:** Every controller route must declare explicit access controls:
   ```typescript
   @Auth({
     roles: ['Admin', 'Manager'],
     personas: ['Staff'],
     permissions: ['STUDENTS_MANAGE'],
     schoolScoped: true
   })
   ```
2. **Tenant Context Extraction:** Extract `schoolId` from the authenticated session via `TenantContext`. Never trust user-supplied tenant IDs in request payloads.
3. **Idempotency Protection:** State-altering mutations (payments, redemptions, bulk allocations) must mandate unique `idempotencyKey` headers with row-level locks (`FOR UPDATE`).
4. **Zero Cross-Tenant Data Leaks:** Cross-school entity access attempts must fail closed, returning `404 Not Found` without revealing entity existence.

---

## Article 12: Testing & Quality Assurance Requirements

No code may be merged without automated verification:
1. **Backend Unit & Integration Tests:**
   - Every service must have unit test suites covering business edge cases.
   - Integration tests must verify authorization matrices and multi-tenant isolation.
2. **Frontend Quality Gates:**
   - `npm run check:nav`: 100% pass rate (no broken routes).
   - `npm run check:i18n`: 100% pass rate (no missing translation keys).
   - `npx tsc --noEmit`: Zero TypeScript compilation errors.
3. **Browser Responsive Audit:** All views must be verified down to 390×844 mobile viewport.

---

## Article 13: Documentation Invariants

1. **Master Roadmap as Single Source of Truth:** Any change in product milestones or feature status must be recorded in [`docs/product/master-roadmap.md`](../product/master-roadmap.md).
2. **Mandatory Feature PRDs:** Before implementing any new feature, author a complete specification using [`docs/product/features/FEATURE_TEMPLATE.md`](../product/features/FEATURE_TEMPLATE.md).
3. **Architecture Decision Records:** Major data model, security, or framework decisions must be recorded using [`docs/decisions/ADR_TEMPLATE.md`](../decisions/ADR_TEMPLATE.md).

---

## Article 14: AI Agent Workflow Rules

All AI coding agents operate under strict supervisory governance:
1. **Mandatory Reading Order:** Review Constitution -> Master Roadmap -> Agent Context -> Feature PRD before generating code.
2. **No Blind Rewrites:** Never refactor working subsystems without explicit instruction.
3. **Proactive Defect Reporting:** If technical debt, security gaps, or missing models are discovered, report them immediately in planning mode.
4. **Preserve Documentation Integrity:** Update documentation immediately after code changes.

---

## Article 15: Definition of Done (DoD)

A feature is strictly **DONE** only when all of the following criteria are satisfied:

```
[ ] 1. Feature PRD approved in docs/product/features/
[ ] 2. Database models updated with multi-tenant schoolId compound indexes (if applicable)
[ ] 3. Backend service logic isolated in target domain module with DTO validation
[ ] 4. Controller endpoints secured with @Auth() guard chain and Swagger docs
[ ] 5. Frontend feature bundle created under src/features/[feature]/ (api, hooks, types, components)
[ ] 6. Responsive UI built with semantic design tokens and full Arabic RTL / English support
[ ] 7. No free-text entity UUIDs (searchable ComboBoxes used) and no raw database enums
[ ] 8. Idempotency keys enforced on state-altering mutations
[ ] 9. Automated tests pass (Unit, check:nav, check:i18n, tsc --noEmit: 0 errors)
[ ] 10. Master roadmap and documentation hub updated
```

---

## Article 16: AI Agent Execution Protocol

To ensure maximum engineering velocity, token efficiency, and architectural consistency, all AI coding agents must adhere to this execution protocol:

1. **Mandatory Documentation Reading Order:**
   - 1. **Constitution:** [`docs/constitution/SMART_SCHOOL_CONSTITUTION.md`](./SMART_SCHOOL_CONSTITUTION.md) (Supreme Engineering Law).
   - 2. **Master Roadmap:** [`docs/product/master-roadmap.md`](../product/master-roadmap.md) (Single Source of Truth).
   - 3. **Agent Context:** [`docs/development/agent-context.md`](../development/agent-context.md) (Technical Invariants & Checklist).
   - 4. **Feature Specification:** [`docs/product/features/FEATURE_TEMPLATE.md`](../product/features/FEATURE_TEMPLATE.md) (or active feature PRD).
2. **Standard Execution Lifecycle:**
   ```text
   [1. Codebase Audit] -> [2. PRD / Plan Alignment] -> [3. Batch Execution] -> [4. Strict Verification (DoD)]
   ```
3. **No Repeated Architectural Explanations:**
   - AI agents must not re-explain known architectural concepts or repeat extensive documentation summaries across turn responses. Focus on concise, evidence-based diffs and test results.
4. **No Token-Consuming Fluff:**
   - Provide concrete, working production code. Avoid speculative monologues, superficial pseudo-code, or unprompted broad refactorings.

---

## Article 17: Naming Convention Standards

Strict naming conventions must be maintained across the entire full-stack codebase:

```
========================================================================================================
TIER / ARTIFACT         NAMING CONVENTION                       EXAMPLES
========================================================================================================
Backend Modules         kebab-case.module.ts                    student-admission.module.ts
Backend Controllers     kebab-case.controller.ts                fees-finance.controller.ts
Backend Services        kebab-case.service.ts                   partner-management.service.ts
Backend DTOs            kebab-case.dto.ts                       create-invoice.dto.ts, query-student.dto.ts

Frontend Feature Dirs   kebab-case                              src/features/partner-management/
Frontend Components     PascalCase.tsx                          Student360Header.tsx, CreateOfferModal.tsx
Frontend Custom Hooks   use-[feature-name].ts                   use-fees-finance.ts, use-student-placement.ts
Frontend API Clients    [feature]-api.ts (export camelCaseApi)  partner-management-api.ts -> partnerManagementApi
Frontend Type Files     [feature].ts                            partner-management.ts, students.ts

Database Models         PascalCase (Singular or Plural domain)  FeeInvoices, StudentAcademicYears, Users
Database Fields         camelCase                               schoolId, studentCode, isDeleted, createdAt
REST Endpoints          kebab-case (plural resource nouns)      /api/v1/fee-invoices, /api/v1/partner-offers
========================================================================================================
```

---

## Article 18: Performance Engineering Standards

1. **Backend API Performance Targets:**
   - **Read Endpoints (p95):** $\le 150\text{ ms}$ response latency.
   - **Transactional Mutations (p95):** $\le 300\text{ ms}$ execution time.
   - **Database Queries:** Must utilize compound indexes; no sequential full table scans allowed on multi-tenant tables.
2. **Frontend Performance Targets:**
   - **Largest Contentful Paint (LCP):** $\le 1.2\text{ s}$.
   - **Interaction to Next Paint (INP):** $\le 100\text{ ms}$.
   - **Cumulative Layout Shift (CLS):** $\le 0.05$ (strictly zero layout shifting between RTL and LTR).
3. **Large Data Rendering Rules:**
   - Tables exceeding 50 rows must use virtualization or server-side pagination.
   - Search inputs must be debounced by $300\text{ ms}$ before firing network queries.
   - Use React Query cache keys with surgical invalidation (never call broad un-scoped query invalidations).
4. **Caching Invariants:**
   - Static lookups (AcademicYears, GradeLevels, SchoolSettings) must be cached in Redis with event-driven mutation invalidation.

---

## Article 19: Feature User Story Requirement

Every Feature Specification (PRD) created under `docs/product/features/` must explicitly commence with standard User Story framing:

```markdown
### User Story Framing
- **As a** [specific school persona, e.g., School Accountant / Classroom Teacher / Parent / Registrar]
- **I want** [specific capability, automated action, or user interface tool]
- **So that** [measurable operational efficiency, financial risk reduction, or pedagogical value]
```

Specifications lacking this structured framing shall be considered incomplete and unapproved for implementation.

---

## Article 20: Decision Ownership Model

To ensure definitive accountability and eliminate architectural drift, authority is partitioned across specialized leadership domains:

```
========================================================================================================
DECISION DOMAIN         AUTHORITY HOLDER                SCOPE & VETO POWER
========================================================================================================
Product Decisions       Product Lead / Product Owner    Feature scoping, persona workflows, user stories,
                                                        pricing tiers, and business acceptance criteria.

Architecture Decisions  Chief Architect / CTO           Domain boundaries, database patterns, async
                                                        queues, caching topology, and technical stack.

Security Decisions      Security Lead / Architect       Authentication, tenant isolation boundaries,
                                                        RBAC/capabilities, cryptography, and compliance.
                                                        *Holds absolute veto power on all PRs.*

UI & Design Consistency Design Systems Lead / Architect Token usage, reusable component library, RTL/LTR
                                                        ergonomics, typography, and visual accessibility.
========================================================================================================
```

---

## Article 21: Change Impact Analysis Protocol

Before implementing any medium or large architectural or feature change, an explicit **Change Impact Analysis** must be conducted covering 6 dimensions:

```text
[1. Affected Modules] -> [2. Database Impact] -> [3. API Impact] -> [4. Frontend Impact] -> [5. Security Impact] -> [6. Migration Plan]
```

1. **Affected Modules Analysis:** Map all upstream callers and downstream event listeners affected by the change.
2. **Database Impact:** Evaluate table locks, query execution plans, indexing overhead, and storage growth.
3. **API Impact:** Ensure contract backward compatibility; prevent breaking changes on existing mobile/web clients.
4. **Frontend Impact:** Identify required React Query cache invalidations, Zustand store mutations, and form schema updates.
5. **Security Impact:** Verify that the `@Auth()` guard chain, permissions catalog, and multi-tenant scoping remain intact.
6. **Migration Impact:** Formulate zero-downtime data migration strategies for active production tenants.

---

## Article 22: Database Change Safety Protocol

The database contains mission-critical child records, academic transcripts, and financial ledgers. Any schema modification must strictly adhere to the following 5 safety protocols:

1. **Non-Destructive Phased Migrations:**
   - Never rename or drop existing production columns in a single migration step.
   - New columns must be `nullable` or provide safe default values.
   - Column removals follow the expand-and-contract pattern across consecutive deployments.
2. **Backward Compatibility Review:**
   - Running backend instances must continue to operate without errors while migrations execute.
3. **Data Safety & Historical Integrity:**
   - Financial journals, day-close snapshots, and audit logs must remain immutable. Never write backfills that alter posted transaction amounts.
4. **Rollback Script Plan:**
   - Every forward migration must have an accompanying, tested SQL rollback script.
5. **Multi-Tenant Constraint Verification:**
   - All new functional models must enforce indexed `schoolId String` foreign keys and tenant-scoped compound unique constraints (e.g., `@@unique([schoolId, code])`).

---

## Enactment & Authority

This Constitution is the supreme engineering law of the Smart School System. Any code, architecture, or pull request that violates these 22 articles shall be rejected.


