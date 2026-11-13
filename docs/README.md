# Smart School Operating Platform — Documentation Hub

This directory contains the verified architectural, product, security, and operational documentation for the **Smart School System**.

The source of truth for the platform is the live production codebase:
- **Backend API:** `nestjs-school-api-v1` (NestJS 11 + Prisma 138 Models)
- **Frontend Dashboard:** `school-dashboard` (Next.js 16 App Router)

---

## 🌟 Canonical Master Documents (Start Here)

1. **[The Project Constitution (Supreme Engineering Law)](constitution/SMART_SCHOOL_CONSTITUTION.md)** — Inviolable engineering laws, architectural invariants, design token rules, and Definition of Done.
2. **[Master Product & Technical Roadmap](product/master-roadmap.md)** — **The single source of truth** for platform vision, 53 completed modules, normalized quarterly milestones, and active priorities.
3. **[AI Agent Permanent Guidelines](development/agent-context.md)** — Core operating principles, authorization guard chains, financial ledger rules, and verification checklist for AI coding agents.
4. **[Frontend Design & Taste Guidance](development/FRONTEND_DESIGN_TASTE_GUIDANCE.md)** — B2B design system, typography, RTL rules, and component ergonomics.

## Frontend Baseline Stabilization

The frontend baseline program is closed within the documented verification scope. The canonical consolidated status is [Frontend Baseline — Final Closure](audits/frontend-baseline-final-closure.md).

- [C.1 — Next.js route contract](audits/frontend-baseline-stabilization-c1-route-contract.md)
- [C.2 — React Compiler and lint](audits/frontend-baseline-stabilization-c2-react-compiler.md)
- [C.3 — Executive Dashboard runtime](audits/frontend-baseline-stabilization-c3-executive-dashboard-runtime.md)
- [C.4 — Locale, accessibility, and resilience](audits/frontend-baseline-stabilization-c4-locale-accessibility-resilience.md)
- [C.4.1 — Authentication session](audits/frontend-baseline-stabilization-c4-auth-session.md)
- [C.4.2 — Restricted admin route protection](audits/frontend-baseline-stabilization-c4-locale-accessibility-resilience.md)
- [C.5 — Responsive and durable E2E baseline](audits/frontend-baseline-stabilization-c5-responsive-e2e.md)
- [Final consolidated closure audit](audits/frontend-baseline-final-closure.md)

---

## 📋 Governance & Specification Templates

- **[Feature Specification Template](product/features/FEATURE_TEMPLATE.md)** — Standard template required before implementing any new feature or major enhancement.
- **[Architecture Decision Record (ADR) Template](decisions/ADR_TEMPLATE.md)** — Standard template for recording technical, architectural, and data model decisions.

---

## Core Architecture & Foundations

1. [System Architecture](architecture/system-architecture.md)
2. [Module Baseline](product/module-baseline.md)
3. [Tenant Isolation & Authorization](security/tenant-and-authorization.md)
4. [Academic Structure & Lifecycle](product/academic-lifecycle.md)
5. [Critical Business Flows](business-flows/core-flows.md)
6. [Risks and Inconsistencies](audits/risks-and-inconsistencies.md)
7. [Build, Test, and Runtime Health](development/health.md)
8. [Recommended Next Phases](decisions/next-phases.md)

## Phase 8A — Student 360 discovery

- [Current-state audit](audits/student-360-current-state.md)
- [Student 360 product workspace](product/student-360-workspace.md)
- [Student 360 data loading](architecture/student-360-data-loading.md)
- [Academic enrollment management flow](business-flows/student-academic-enrollment-management.md)

## Phase 9A - Finance and accounting discovery

- [Finance current-state audit](audits/finance-accounting-current-state.md)
- [Finance data integrity audit](audits/finance-data-integrity.md)
- [Finance test infrastructure](audits/finance-test-infrastructure.md)
- [Finance business model](product/finance-accounting-business-model.md)
- [Finance data flow](architecture/finance-accounting-data-flow.md)
- [Ledger and posting model](architecture/finance-ledger-posting.md)
- [Ledger readiness decision](decisions/finance-mode-and-ledger-readiness.md)
- [Partner settlement ledger posting](architecture/partner-settlement-ledger-posting.md)
- [Partner settlement payment flow](business-flows/partner-settlement-payment.md)
- [Partner settlement payment authorization](security/partner-settlement-payment-authorization.md)
- [Partner settlement payment verification](testing/partner-settlement-payment-verification.md)
- [Student billing lifecycle](business-flows/student-billing-lifecycle.md)
- [Payment, waiver, adjustment, and reversal flow](business-flows/payment-waiver-adjustment-reversal.md)
- [Wallet lifecycle](business-flows/wallet-lifecycle.md)
- [Wallet concurrency proof](development/finance-wallet-concurrency-proof.md)
- [Wallet schema reconciliation](development/wallet-schema-reconciliation.md)
- [Currency ownership audit](audits/currency-ownership-audit.md)
- [Finance foundation architecture](architecture/finance-accounting-foundation.md)
- [Finance accounting workspace](product/finance-accounting-workspace.md)
- [Finance operations](business-flows/finance-operations.md)
- [Wallet accounting](business-flows/wallet-accounting.md)
- [Finance setup and readiness](business-flows/finance-setup-and-readiness.md)
- [Finance authorization](security/finance-authorization.md)
- [Currency ownership and activation](decisions/currency-ownership-and-activation.md)
- [Finance reconciliation and backfill](audits/finance-reconciliation-and-backfill.md)
- [Finance final verification](audits/finance-final-verification.md)
- [Finance health](development/finance-health.md)
- [Finance accounting verification](testing/finance-accounting-verification.md)
- [Payment Plan final closure and cross-context QA](audits/payment-plan-final-closure.md)

## Scope boundary

Historical discovery documents describe their original analysis scope. Later phase implementation documents record authorized code and migration changes; see the Partner Management implementation audit for the exact boundary.

## Partner Management blueprint

The Partner domain is one integrated lifecycle covering onboarding, offers,
redemption, settlement, history, security, and future mobile parity.

- [Current-state and gap analysis](audits/partner-management-gap-analysis.md)
- [Domain architecture](architecture/partner-management-domain.md)
- [Lifecycle and business flows](business-flows/partner-management-lifecycle.md)
- [API and Web blueprint](product/partner-management-api-blueprint.md)

- [Backend implementation architecture](architecture/partner-management-implementation.md)
- [Implementation audit](audits/partner-management-implementation.md)
- [Implemented business flows](business-flows/partner-management-implementation.md)
- [Partner self-service product contract](product/partner-self-service.md)
- [Partner self-service API architecture](architecture/partner-self-service-api.md)
- [Partner self-service authorization](security/partner-self-service-authorization.md)
- [Partner redemption validation](business-flows/partner-redemption-validation.md)
- [Partner settlement self-service](business-flows/partner-settlement-self-service.md)
- [Partner self-service verification](testing/partner-self-service-verification.md)

The bilateral obligation direction and school-owned currency rules are confirmed
and implemented. Settlement payment is implemented for the explicitly mapped
`SCHOOL_TO_PARTNER` operator path; broader Finance readiness and settlement
reversal remain separate boundaries.

## Management Intelligence & Executive Dashboard

- [Executive Dashboard Current-State Audit](audits/executive-dashboard-current-state.md)
- [Executive Dashboard Read Model Optimization Audit](audits/executive-dashboard-read-model-optimization.md)
- [Executive Dashboard Product Blueprint](product/executive-dashboard-blueprint.md)
- [Executive Dashboard Data Architecture](architecture/executive-dashboard-data-architecture.md)
- [Dashboard Design System Governance](architecture/dashboard-design-system.md)
- [Dashboard Experience Audit](audits/dashboard-experience-audit.md)

## Phase B — Domain-Specific Management Intelligence

The approved Phase B implementation slice now exposes permission-aware, bounded indicators for complaint queues, staff operations, partner settlement workflow, and independent health observations. Complaint SLA clocks, partner aging policy, staffing thresholds, and any new composite health score remain deferred.

- [Phase B Current-State Audit](audits/management-intelligence-phase-b-current-state.md)
- [Phase B Product Blueprint](product/management-intelligence-phase-b-blueprint.md)
- [Phase B Data Architecture](architecture/management-intelligence-phase-b-data-architecture.md)
- [Phase B Business Flows](business-flows/management-intelligence-phase-b-flows.md)
- [Phase B Gap Analysis](audits/management-intelligence-phase-b-gap-analysis.md)
- [Phase B Implementation Contract](product/management-intelligence-phase-b-implementation-contract.md)
- [Phase B Implementation Audit](audits/management-intelligence-phase-b-implementation.md)
