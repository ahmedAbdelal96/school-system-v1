# Smart School System — Master Product & Technical Roadmap

**Status:** Living Canonical Document — Single Source of Truth  
**Last Updated:** September 2026  
**Architecture:** Next.js 16 (App Router) + NestJS 11 + PostgreSQL (Prisma 138 Models) + Redis (BullMQ)  
**Base Repository Path:** `E:\Web\Projects\full projects\school-system`

---

## 1. Product Vision

The **Smart School System** is an enterprise-grade, multi-tenant Educational Resource Planning (ERP), FinTech, and Stakeholder Engagement Platform. It transforms K-12 school administration by replacing fragmented third-party software with a unified, high-integrity operating system.

### Core Value Pillars
1. **All-in-One Operating System:** Replaces 6+ disconnected vendor systems with a single relational core (Zero-Sync Lag).
2. **Native FinTech & Double-Entry Ledger:** Built-in chart of accounts, balanced journal postings, day-close cash snapshots, and 1-click tuition settlement.
3. **Child Safeguarding & Edge Telematics:** Native NFC card lifecycle, bus boarding verification, rear-of-bus sleep checks, and clinic incident tracking.
4. **First-Class Bilingual Localization:** Native Modern Standard Arabic (RTL) and English (LTR) design system with zero layout shifting.

---

## 2. Current System Status (Source of Truth)

### Verified Architecture Baseline
- **Backend:** NestJS 11 with TypeScript 5.9, 53 active domain modules partitioned into 5 pillars (`platform`, `people`, `academics`, `operations`, `engagement`).
- **Database:** PostgreSQL managed via Prisma ORM spanning **138 models** with strict multi-tenant `schoolId` indexing and compound unique constraints.
- **Frontend:** Next.js 16 App Router, React 19, TanStack React Query v5, Zustand, Tailwind CSS v4, Next-Intl with full RTL support.
- **Portals Implemented:**
  - `/[locale]/admin/*` — 33 School ERP Management Workspaces
  - `/[locale]/parent/*` — Multi-child unified portal (Grades, Fees, Attendance, Wallet, Health)
  - `/[locale]/teacher/*` — Classroom workspace (Attendance, Gradebook, Homework, Materials)
  - `/[locale]/student/*` — Student self-service (Exams, Grades, Homework, Library)
  - `/[locale]/driver/*` — Bus transport & route live boarding portal
  - `/[locale]/staff/*` — Staff HR self-service & custody requests
  - `/[locale]/super-admin/*` — Multi-tenant platform management hub

### Frontend Baseline Stabilization

**Status: CLOSED within the documented verification scope.** C.1–C.5 established the final frontend baseline across route contracts, React Compiler/lint correctness, dashboard runtime, locale/accessibility/resilience, authentication session persistence, restricted admin route protection, responsive behavior, and authenticated E2E evidence. The final record is [Frontend Baseline — Final Closure](../audits/frontend-baseline-final-closure.md).

The verified baseline is 0 ESLint errors with 29 pre-existing warnings, passing TypeScript, production build, navigation, i18n, relevant backend regression checks, and 216 Playwright checks. This status closes baseline stabilization only; it does not mark unrelated product work complete.

---

## 3. Completed Features Inventory

```
========================================================================================================
SUBSYSTEM                KEY CAPABILITIES & IMPLEMENTED WORKSPACES                     BACKEND   FRONTEND
========================================================================================================
Platform Core            - Multi-tenant school provisioning with isolated context       PASS      PASS
                         - JWT + Refresh token rotation with 2FA TOTP                   PASS      PASS
                         - Unified authorization (@Auth: Roles, Personas, Permissions) PASS      PASS
                         - Database & Redis rate limiting (RateLimitGuard)              PASS      PASS
                         - Full audit logging & security compliance reports             PASS      PASS

People Management        - Student 360 operational workspace (10 integrated tabs)       PASS      PASS
                         - Zero-typing bulk class placement via multi-select combobox   PASS      PASS
                         - Student multi-step admissions workflow                       PASS      PASS
                         - Parent-to-multi-child relationship links                     PASS      PASS
                         - Teacher & Staff profiles with subject assignments            PASS      PASS

Academics & Learning     - Academic years, terms, and institution calendar              PASS      PASS
                         - Grade levels and class/section hierarchy                     PASS      PASS
                         - Master timetables (Class schedule & Teacher schedule)        PASS      PASS
                         - Multi-model grading scales (Percentage, GPA, Letter)         PASS      PASS
                         - Exams, continuous assessments, and gradebook                 PASS      PASS
                         - Homework distribution, submission tracking, & materials      PASS      PASS

Attendance & NFC         - Dual check-in engine (Classroom roll-call + Gate Kiosk)      PASS      PASS
                         - NFC smart card assignment, lifecycle, and key rotation       PASS      PASS
                         - Bus route boarding/alighting attendance                      PASS      PASS
                         - Absence requests with parent medical attachment uploads      PASS      PASS

Finance & Accounting     - Dynamic fee structures with multi-term installments          PASS      PASS
                         - Invoicing, scholarship waivers, penalties, and adjustments   PASS      PASS
                         - Multi-channel payment recording (Cash, Card, Online, Bank)   PASS      PASS
                         - Day-close cash register snapshot & reconciliation            PASS      PASS
                         - Balanced double-entry General Ledger (Journals & Postings)   PASS      PASS

Cafeteria & Wallets      - Stored-value student digital wallets (NFC-linked)            PASS      PASS
                         - Parent wallet funding & daily spending restrictions          PASS      PASS
                         - Cafeteria point-of-sale item catalog & order checkout        PASS      PASS

Engagement & Comms       - School-wide & grade-targeted announcements with reactions    PASS      PASS
                         - Event calendar with RSVPs and media galleries                PASS      PASS
                         - Formal complaints system (Public responses + Internal notes) PASS      PASS
                         - Partner Management (Commercial offers, redemptions, settles) PASS      PASS
                         - Multi-channel notification pipeline (Outbox pattern)         PASS      PASS

Operations & Logistics   - Transport fleet, routes, and supervisor assignments          PASS      PASS
                         - Library book cataloging, RFID barcodes, & circulation loans  PASS      PASS
                         - Clinic health records, vaccination logs, & incident reports  PASS      PASS
                         - Staff operational leave and custody request workflows        PASS      PASS
========================================================================================================
```

---

## 4. Execution Model & Milestones

To maintain rigorous alignment across engineering, product, and QA, the platform uses a **Quarterly Milestone Execution Model (Q1–Q4)**. Historical foundation phases (Phases 0 through 9) represent completed baseline layers.

```text
[Historical Baseline: Phases 0-9] -> [Milestone Q1: Ergonomics & FinTech] -> [Milestone Q2: Mobile & Hardware Edge] -> [Milestone Q3: AI & Fiscal Compliance] -> [Milestone Q4: Enterprise Federation]
```

### Active Milestone in Execution: **Milestone Q1 (Months 1–3)**
- **Target Epic:** Fast Operational Ergonomics & FinTech Acceleration
- **Active Feature Work:**
  1. **Universal Omnibox (`Ctrl+K`):** `[COMPLETED]` Global command palette with sub-150ms search indexing students, parents, invoices, staff, and system actions.
  2. **Lightning Gradebook Matrix:** `[COMPLETED]` High-performance keyboard-navigable grid (`Tab`/`Enter`) for rapid exam score entry with live stats, dirty cell tracking, and batch save.
  3. **Automated Sibling Policy Rules Engine:** `[COMPLETED]` Tiered automated tuition discounts (configurable ranking basis, multi-tier rules, dry-run cohort simulation, double-entry adjustment journaling).
  4. **Digital Tuition 1-Click Checkout Bridge:** `[COMPLETED]` Native Apple Pay, card, and regional digital gateway 1-click tuition checkout, HMAC webhook verification, and automated double-entry ledger posting.
  5. **Student 360 Intelligence Enhancement:** `[COMPLETED]` Executive Health Radar (multi-dimensional score aggregation), cross-domain actionable risk alerts banner, automated sibling discovery, and chronological multi-domain activity timeline.
  6. **Executive Dashboard Cockpit (Owner & Principal):** `[COMPLETED]` Strategic command center aggregating revenue velocity, overdue aging buckets, grade level rankings, score distribution curves, live operational telematics, and real-time actionable decision stream with role-based masking.
  7. **Family 360 / Parent Account Intelligence:** `[COMPLETED]` Consolidated household command center aggregating guardian identity, linked children network, cumulative financial obligations, sibling discount history, actionable risk center, and chronological multi-domain activity timeline.
  8. **Smart School Operational Intelligence Center:** `[COMPLETED]` Institutional operational command layer synthesizing cross-domain risks (Students, Families, Finance, Operations), Daily Executive Morning Brief with Campus Health Index, priority-filtered Executive Action Center, and AI readiness signal stream (`IntelligenceSignal`).
  9. **Parent Engagement Intelligence & Relationship Health Center:** `[COMPLETED]` 5-pillar relationship health radar (Communication, Academic Involvement, Financial Reliability, School Participation, Satisfaction), automated Parent Engagement Score (`HIGH`/`MEDIUM`/`LOW`), grievance risk alerts, and proactive VIP retention & sibling enrollment opportunities.
  10. **Automated Intervention & Action Orchestration Engine:** `[COMPLETED]` Cross-domain workflow orchestration converting intelligence signals into actionable tasks with assigned staff roles (`Counselor`, `Finance Officer`, `Principal`, `Registrar`), strict SLA deadlines (`24h`, `48h`, `7d`), 1-click execution (`Complete`, `Assign`, `Escalate`), and guarded multi-channel outbox communication staging.
  11. **Intervention Outcome Intelligence & Continuous Learning Engine:** `[COMPLETED]` Closed-loop feedback intelligence measuring before/after metrics, automated outcome classification (`SUCCESS`, `PARTIAL_SUCCESS`, `FAILED`, `NO_IMPACT`, `ESCALATED`), algorithmic effectiveness scoring (0-100), staff execution metrics (speed, resolution %, escalation %), historical intelligence feedback loops, and clean AI dataset builder for Q3 machine learning models.
  12. **Employee Command Center & Workday Intelligence Platform:** `[COMPLETED]` Unified personal execution layer for school staff (`Teacher`, `Finance Officer`, `Counselor`, `Registrar`, `Principal`) with structured workday buckets (`Today: Critical`, `Due Today`, `Upcoming`, `Completed`), smart algorithmic priority scoring (0-100), persona-tailored daily morning briefs, workload execution telemetry, and closed-loop outcome recording.
  13. **Operational Governance & Workflow Audit Intelligence Platform:** `[COMPLETED]` Institutional memory, SLA governance, decision traceability, and compliance reporting platform providing an immutable event ledger (`RISK_DETECTED` to `OUTCOME_RECORDED`), departmental SLA compliance scoring (0-100%), pre/post decision context tracking, natural language audit search, and automated operational & financial compliance verification.

---

## 5. Strategic 12-Month Master Roadmap

```
+----------------------------------------------------------------------------------------------------+
|                                      12-MONTH STRATEGIC TIMELINE                                   |
|                                                                                                    |
|  [Milestone Q1: Months 1-3]   Core Ergonomics, Lightning Gradebook, Universal Search, Apple Pay    |
|  [Milestone Q2: Months 4-6]   Unified React Native Mobile App, Biometric Hardware Sync, Bus GPS    |
|  [Milestone Q3: Months 7-9]   Predictive Student At-Risk Radar, AI Report Writer, ZATCA Phase 2    |
|  [Milestone Q4: Months 10-12] Multi-Branch HQ Federation, AI Timetable Generator, Ministry Hub     |
+----------------------------------------------------------------------------------------------------+
```

### Milestone Q1: Ergonomics, Rapid Data Entry & FinTech (Months 1–3)
- **Universal Omnibox (`Ctrl+K`):** Global fuzzy search indexing students, parents, invoices, staff, and system actions in <150ms.
- **Lightning Gradebook Matrix:** Virtualized spreadsheet grid supporting keyboard navigation (`Tab`/`Enter`) and offline auto-save.
- **Digital Tuition Checkout Bridge:** Native Apple Pay and regional debit network checkout directly inside parent portal.
- **Automated Sibling Policy Calculator:** Automatic calculation of tiered tuition discounts (1st child: 100%, 2nd: 90%, 3rd+: 80%).

### Milestone Q2: Mobile Ecosystem & Hardware Edge (Months 4–6)
- **Unified React Native (Expo) Mobile App:** Single cross-platform binary dynamically adapting for Parent, Teacher, Student, and Driver personas.
- **Biometric Edge Sync Gateway:** Direct TCP/IP daemon interfacing with ZKTeco/Hikvision hardware over local network.
- **Real-Time Bus GPS Telematics:** Redis-backed geospatial live tracking with parent proximity push alerts ("Bus is 500m away").
- **Safeguard "Empty-Bus" Walk Verification:** Mandatory rear-of-bus NFC tag scan preventing trapped-child incidents.

### Milestone Q3: AI Intelligence, Predictive Analytics & Fiscal Compliance (Months 7–9)
- **Predictive Student At-Risk Radar:** Supervised ML classifier flagging academic failure and dropout risks weeks in advance.
- **AI Bilingual Report Narrative Assistant:** Structured LLM pipeline generating personalized, bilingual narrative remarks from gradebook data.
- **ZATCA Phase 2 / Regional E-Invoicing:** Cryptographically signed XML UBL 2.1 invoices with embedded QR TLVs.
- **AI Master Timetable Solver:** Constraint-satisfaction solver generating conflict-free school schedules in <60 seconds.

### Milestone Q4: Enterprise Scale, Multi-Campus & White-Labeling (Months 10–12)
- **Multi-Branch HQ Federation:** Consolidated executive BI cockpit for school chains and educational investment groups.
- **Automated Ministry Compliance Hub:** 1-click export formatters for regional regulatory systems (Noor, EMIS, KHDA).
- **Custom Branded White-Label Apps:** Automated mobile CI/CD pipeline producing dedicated App Store binaries for elite school groups.

---

## 6. Technical Dependencies & Evolution Architecture

```
+----------------------------------------------------------------------------------------------------+
|                                     TECHNICAL EVOLUTION STACK                                      |
|                                                                                                    |
|  [Client Layer]     Next.js 16 Web (Admin/Staff) + React Native Expo (Parent/Teacher/Driver)       |
|  [API & Gateway]    NestJS REST Controllers + WebSocket Real-Time Gateway + IoT TCP Bridge         |
|  [Async Workers]    Redis 7 + BullMQ Queues (Notifications, Outbox, Day-Close, AI Ingest)          |
|  [Database Core]    PostgreSQL 16 (138 Models Partitioned by AcademicYear & SchoolId)              |
|  [Storage Tier]     S3-Compatible Object Store (Encrypted PII, Signed URLs, Virus Scan)            |
+----------------------------------------------------------------------------------------------------+
```

### Critical Architectural Invariants
1. **Strict Multi-Tenancy:** Every query must enforce `schoolId` scoping. Company-level superadmin routes must explicitly declare `schoolScoped: false`.
2. **Double-Entry Balance:** No financial transaction may alter balances without a matching, balanced `LedgerJournal` and `LedgerPosting` record.
3. **Idempotency on Critical Endpoints:** Payments, redemptions, student admissions, and fee adjustments must enforce `idempotencyKey` headers with row-level locks.
4. **Outbox Pattern for Asynchronous Side-Effects:** Real-time push, SMS, and emails must be written to `OutboxEvents` within the primary transaction and dispatched via BullMQ.

---

## 7. Success Metrics & Business KPIs

```
========================================================================================================
METRIC CATEGORY          TARGET KPI                                    MEASUREMENT METHOD
========================================================================================================
Operational Efficiency   - 75% reduction in teacher daily data entry   System audit logs (Time per task)
                         - 100% elimination of paper clearance forms   Digital clearance completion rate

Financial Performance    - 30% increase in tuition collection velocity Invoicing age & day-close reports
                         - Zero unrecorded cash drawer discrepancies   Physical vs. Ledger audit match

Child Safeguarding       - Zero unverified student dismissals          Security gate scan logs
                         - 100% compliance on bus sleep-check scans    Bus route completion telemetry

Platform Scale           - Sub-150ms p95 API response times            Prometheus / Grafana APM metrics
                         - 99.95% uptime across all school tenants     Uptime monitoring & health checks
========================================================================================================
```
