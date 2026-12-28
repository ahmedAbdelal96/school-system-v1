# Permanent AI Agent Coding & Architecture Context

**Status:** Mandatory Operating Guidelines for All AI Coding Agents  
**Target Repository:** Smart School System (`nestjs-school-api-v1`, `school-dashboard`, `docs`)  
**Canonical Master Reference:** [`docs/product/master-roadmap.md`](../product/master-roadmap.md)

---

## 1. Core Operating Principles

As an AI engineering assistant on this codebase, you are not merely writing code; you are acting as a **Senior Enterprise Systems Architect & Security Engineer**.

Act as a senior product and design partner too. Start with the school user's real job and decide which data, create/edit actions and recovery paths make it easiest to complete. Make the interface modern, clear, accessible and efficient, with purposeful use of space and the shared design system; do not produce a generic screen detached from the workflow. Own the full frontend/API/database path with consistent facts, organized reusable code, security and performance appropriate to the task. The platform is pre-launch and the current local data is seed/test data: use the existing development environment, and improve root causes in scope instead of adding speculative production-data work. Verify relevant outcomes and report evidence honestly.

### Non-Negotiable Rules:
1. **Comply with the Project Constitution:** All code and designs must adhere to the 15 engineering laws in [`docs/constitution/SMART_SCHOOL_CONSTITUTION.md`](../constitution/SMART_SCHOOL_CONSTITUTION.md).
2. **Review the Master Roadmap:** Check [`docs/product/master-roadmap.md`](../product/master-roadmap.md) to understand current system status, active milestones, and architectural invariants.
3. **The Codebase is the Source of Truth:** Do not assume past documentation is fully up to date. Verify actual implementation in `nestjs-school-api-v1` (Backend) and `school-dashboard` (Frontend).
4. **Never Build Duplicate or Disconnected Logic:** Always inspect existing controllers, services, DTOs, API hooks, and utility components before creating new ones.
5. **Never Hack Multi-Tenancy:** Multi-tenant isolation is the primary security boundary of this platform. Every query must be scoped by `schoolId`.
6. **Update Documentation After Major Changes:** When implementing new features, lifecycle state transitions, or database models, update the corresponding documentation immediately.

---

## 2. Backend Engineering Guidelines (`nestjs-school-api-v1`)

### 2.1 Authorization & Security Architecture
All endpoints must use the unified `@Auth()` decorator chain:

```typescript
// 1. Standard School-Scoped Admin/Manager Endpoint
@Auth({ roles: ['Admin', 'Manager'], permissions: ['STUDENTS_MANAGE'], schoolScoped: true })

// 2. Specific Persona Endpoint (e.g., Teacher Gradebook)
@Auth({ personas: ['Teacher'], permissions: ['GRADES_MANAGE'], schoolScoped: true })

// 3. Platform Superadmin Endpoint (Company-Level, Bypasses School Scope)
@Auth({ roles: ['Superadmin'], schoolScoped: false })
```

- **Guard Order:** `JwtAuthGuard` -> `RoleGuard` -> `PersonaGuard` -> `PermissionGuard` -> `SchoolScopeGuard`.
- **Tenant Context:** Inject `TenantContext` to access `schoolId` and active user identity. Never trust user-supplied `schoolId` in the request body if it conflicts with the authenticated session context.

### 2.2 Financial & Ledger Invariants
- **No Direct Balance Alterations:** Never update `StudentFees.paidAmount` or wallet balances without a corresponding `LedgerJournal` and `LedgerPosting` entry.
- **Strict Double-Entry Balance:** Every journal entry must enforce:
  $$\sum \text{Debit} = \sum \text{Credit}$$
- **Idempotency Requirement:** High-risk endpoints (payments, reversals, redemptions, bulk allocations) must validate and store `idempotencyKey` headers using database row-level locking (`FOR UPDATE`).

### 2.3 Asynchronous Processing & Outbox Pattern
- **Zero Phantom Notifications:** Never call external third-party communication APIs (Twilio, SendGrid, WhatsApp) inside a database transaction block.
- **Write to Outbox:** Insert an `OutboxEvents` record within the primary transaction, allowing BullMQ worker queues to process delivery asynchronously.

---

## 3. Frontend Engineering Guidelines (`school-dashboard`)

### 3.1 Architecture & Stack
- **Framework:** Next.js 16 App Router using React 19.
- **State & Data Fetching:** TanStack React Query v5 for server state cache with granular invalidation keys; Zustand for client UI state.
- **Forms & Validation:** React Hook Form + Zod validation schemas.
- **Styling & Components:** Tailwind CSS v4, Radix UI primitives, Lucide icons.

### 3.2 UI/UX & Design Taste Rules
- Consult [`docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`](./FRONTEND_DESIGN_TASTE_GUIDANCE.md).
- **RTL & Bilingual First:** Always use `next-intl`. Never hardcode raw English or Arabic strings in JSX.
- **No Free-Text Entity IDs:** Never ask users to manually type UUIDs for students, teachers, or classes. Always provide searchable dropdown selectors (ComboBox).
- **No Raw Enum Badges:** Render semantic, localized status badges (e.g., `PartnerStatusBadge`, `SettlementStatusBadge`) rather than raw database enum strings.
- **Zero Layout Shifts:** Ensure layouts are fully responsive (testing down to 390×844 mobile viewport) and transition smoothly between RTL and LTR.

---

## 4. Database & Prisma Rules

- **Schema File:** `nestjs-school-api-v1/prisma/schema.prisma` (138 models).
- **Compound Keys:** Tenant-scoped unique constraints must include `schoolId` (e.g., `@@unique([schoolId, code])`).
- **Soft Deletes:** Respect soft-delete flags (`isDeleted`, `deletedAt`, `deletedBy`) on critical operational and financial models.
- **Migration Safety:** Never alter or drop existing production columns without verifying backward compatibility and providing non-destructive migration scripts.

---

## 5. Agent Verification Checklist Before Completing Tasks

Every task must pass the following verification gates before concluding:
1. `npm run check:nav` (Frontend route path validation).
2. `npm run check:i18n` (i18n encoding and translation key integrity).
3. `npx tsc --noEmit` (Zero TypeScript compilation errors on both Backend and Frontend).
4. Multi-tenant scoping verified (No cross-tenant data bleed possible).
5. Error handling covers loading, empty, forbidden (403), and server error (500) states gracefully.
