# Product Requirements Document (PRD) — Parent Engagement Intelligence & Relationship Health Center

**Document ID:** `PRD-20260927-007`  
**Feature Name:** Parent Engagement Intelligence & Relationship Health Center  
**Target Milestone:** Milestone Q1 (Operational Ergonomics & FinTech Acceleration)  
**Status:** In Progress / Active  
**Author:** Senior Product Architect, CRM Product Owner & School Operations Consultant  

---

## 1. Executive Summary & Business Objective

### Problem Statement:
School administrators and principals often lack visibility into family satisfaction, disengagement trends, and relationship health until a crisis occurs (e.g., student dropouts, silent unvoiced complaints, unpaid tuition defaults, or sudden withdrawals). Traditional parent records only list contact numbers and basic student links.

### Strategic Objective:
Build a centralized **Parent Engagement Intelligence & Relationship Health Center** answering:
> **"Which families need attention, why, and what is the proactive retention action?"**

### Quantifiable Target Outcomes:
1. **Increase Parent Retention:** Proactively identify disengaged families and drop-off risks before the next academic term.
2. **Accelerate Fee Collection:** Correlate communication engagement with tuition settlement velocity.
3. **Reduce Silent Complaints:** Rapidly detect unresolved parent grievances (>14 days) and satisfaction friction points.
4. **Foster VIP Advocacy:** Systematically reward and engage high-value multi-child households through executive advisory and loyalty recognition.

---

## 2. Mandatory Constitutional Compliance & Architectural Laws

- **Constitution Article 19 (User Stories):** Clear value and acceptance criteria across Admin, Principal, Finance Officer, and Parent personas.
- **Constitution Article 21 (Change Impact Analysis):** Evaluates modules, database relations, API schemas, security policies, and frontend rendering.
- **Design System Architecture (`ARCH-DASH-001`):** **Zero UI Duplication**. Does NOT create a detached dashboard; embeds intelligence directly into the unified **Family 360 Workspace** (`Family360Workspace.tsx`) and canonical primitives (`IntelligenceCard`, `RiskCenterCard`, `KpiCard`, `ActivityTimeline`).
- **Multi-Tenant Isolation (`SEC-001`):** Enforces strict `schoolId` database querying and role-based data masking (teachers cannot view raw family financial balances).

---

## 3. Core Feature Capabilities

### Feature 1: Parent Engagement Score (`ParentEngagementScore`)
Computes a normalized score (0–100) and tier (`HIGH`, `MEDIUM`, `LOW`):
- **Communication (25%):** Notification open rates, announcement interactions, and message responses.
- **Academic Involvement (25%):** Child grade tracking, homework monitoring, and absence request accountability.
- **Financial Reliability (25%):** Payment timeliness and invoice aging behavior.
- **School Participation (15%):** Event RSVPs, meeting check-ins, and activity attendance.
- **Satisfaction & Sentiment (10%):** Grievance history and complaint resolution rate.

### Feature 2: Family Relationship Health Radar (`IntelligenceCard`)
Visualizes 5-dimensional balance:
- Communication
- Academic Involvement
- Financial Reliability
- School Participation
- Satisfaction

### Feature 3: Actionable Parent Risk Signals (`IntelligenceSignal`)
Synthesizes high-priority alerts:
- `PARENT_ENGAGEMENT_DROP`: Severe portal inactivity (>30–45 days).
- `UNRESOLVED_COMPLAINT_RISK`: Grievance pending without resolution for >14 days.
- `FINANCIAL_RELATIONSHIP_STRAIN`: Tuition delinquency >60 days.
- `ACADEMIC_DISENGAGEMENT`: Truancy/failure without guardian contact.

### Feature 4: Retention Opportunity Engine
Surfaces high-value family opportunities:
- VIP Family Recognition & Advisory Invitation
- Sibling Policy Enrollment for Multi-Child Households
- Community Referral & Ambassador Programs

### Feature 5: Multi-Domain Parent Interaction Timeline (`ActivityTimeline`)
Aggregates payments, discounts, admissions, absence requests, complaints, and event check-ins.

---

## 4. Article 21 Change Impact Analysis

| Dimension | Impact Assessment |
| :--- | :--- |
| **Modules Affected** | `ParentsModule`, `FeesFinanceModule`, `CommunicationModule`, `ComplaintsModule` |
| **Database Schema** | No destructive schema migrations; utilizes existing Prisma models (`Parents`, `Users`, `UserNotifications`, `Announcements`, `Events`, `EventRsvps`, `Complaints`, `FeeInvoices`, `FeePayments`, `ClassAttendance`, `Grades`). |
| **API Layer** | Enriches `GET /parents/:id/intelligence` with `engagement`, `healthRadar`, and `opportunities`. |
| **Frontend UI** | Extends `Family360Workspace.tsx`, `Family360Header.tsx`, adds `FamilyEngagementRadarCard.tsx` reusing `IntelligenceCard`. |
| **Security & Privacy** | Preserves tenant `schoolId` scope and role-based financial masking. |
| **Performance** | Multi-query parallelization with Redis cache layer (`CACHE_TTL_MS = 180000`). |
