# System Architecture: Executive Dashboard Data & Aggregation Pipelines

**Document Identifier:** ARCH-EXEC-DASH-DATA-001  
**Version:** 2.0  
**Target Systems:** `nestjs-school-api-v1` (NestJS 11 + Prisma ORM + PostgreSQL + Redis) & `school-dashboard` (Next.js 16 + TanStack React Query v5)  
**Governing Laws:**
- [The Smart School Constitution (CONST-001 Articles 3, 4, 17, 18, 20)](file:///e:/Web/Projects/full%20projects/school-system/docs/constitution/SMART_SCHOOL_CONSTITUTION.md)
- [Dashboard Design System Architecture (ARCH-DASH-001)](file:///e:/Web/Projects/full%20projects/school-system/docs/architecture/dashboard-design-system.md)
- [Executive Dashboard Current-State Audit](file:///e:/Web/Projects/full%20projects/school-system/docs/audits/executive-dashboard-current-state.md)

---

## 1. High-Level Data Flow Architecture

The Executive Management Dashboard operates as a **thin, high-speed management intelligence layer** that synthesizes data across five operational pillars without duplicating business logic or creating detached data stores:

```mermaid
flowchart TD
    subgraph Client Layer [Next.js 16 Frontend]
        UI[Executive Dashboard Page]
        RQ[TanStack Query Cache]
        COMP[7 Canonical Widgets]
    end

    subgraph API Gateway & Auth [NestJS API Layer]
        CTRL[DashboardController]
        GUARD[@Auth schoolScoped: true]
        MASK[applyRoleMasking Middleware]
    end

    subgraph Caching Tier [Redis / CacheManager]
        CACHE[(Redis Cache - 180s TTL)]
    end

    subgraph Aggregation Core [Platform Services]
        DS[DashboardService]
        OIS[OperationalIntelligenceService]
    end

    subgraph Authoritative Domain Sources [Prisma Relational Core]
        P_PEOPLE[(Students / Parents / Teachers)]
        P_ACAD[(AcademicYears / Terms / Grades / Exams)]
        P_ATT[(Attendance / ClassAttendance)]
        P_FIN[(FeeInvoices / LedgerJournal / DayClose)]
        P_OPS[(Classes / Calendar / Requests / Partners)]
    end

    UI --> RQ
    RQ -->|GET /dashboard/executive| CTRL
    RQ -->|GET /dashboard/intelligence| CTRL
    CTRL --> GUARD
    GUARD --> CACHE
    CACHE -->|Cache Hit: <5ms| MASK
    CACHE -->|Cache Miss| DS
    CACHE -->|Cache Miss| OIS
    DS -->|Parallel Aggregations| P_PEOPLE
    DS -->|Parallel Aggregations| P_ACAD
    DS -->|Parallel Aggregations| P_ATT
    DS -->|Parallel Aggregations| P_FIN
    DS -->|Parallel Aggregations| P_OPS
    OIS -->|Signal Synthesis| P_FIN
    OIS -->|Signal Synthesis| P_ACAD
    DS --> CACHE
    OIS --> CACHE
    MASK --> UI
```

---

## 2. Authoritative Source-of-Truth & Aggregation Mapping

Every metric displayed on the executive dashboard maps strictly to an authoritative database model and calculation pipeline:

```
========================================================================================================
METRIC / KPI                AUTHORITATIVE PRISMA MODEL          AGGREGATION METHOD & SQL FILTER
========================================================================================================
Active Students             `students`                          `COUNT(*) WHERE schoolId = $1 AND isDeleted = false AND status = 'Active'`
New Admissions (Month)      `students`                          `COUNT(*) WHERE schoolId = $1 AND createdAt >= startOfMonth`
Pending Section Placements  `students`                          `COUNT(*) WHERE schoolId = $1 AND classId IS NULL AND status = 'Active'`
Today's Attendance Rate     `attendance`                        `COUNT(Present + Late) / COUNT(Total Marked) * 100 WHERE timestamp >= today`
Campus Absences & Late      `attendance`                        `COUNT(*) GROUP BY status WHERE timestamp >= today`
Academic Average GPA        `grades`                            `AVG(score) WHERE schoolId = $1 AND isDeleted = false AND score IS NOT NULL`
Passing Percentage          `grades`                            `COUNT(score >= 50) / COUNT(total) * 100`
Grade Level Rankings        `grade_levels` JOIN `grades`        `SELECT gl.name, AVG(g.score) GROUP BY gl._id ORDER BY avg DESC`
Total Billed Tuition        `fee_invoices`                      `SUM(totalAmount) WHERE schoolId = $1 AND isVoided = false`
Total Revenue Collected     `fee_invoices` / `fee_payments`     `SUM(paidAmount) WHERE schoolId = $1 AND isVoided = false`
Overdue Aging (<30/30-60/>60)`fee_invoices`                     `SUM(balanceAmount) FILTER (WHERE dueDate < now) BUCKETED BY (now - dueDate)`
Day-Close Ledger Status     `fee_day_close_snapshots`           `SELECT status FROM fee_day_close_snapshots ORDER BY closeDate DESC LIMIT 1`
Active Sections & Faculty   `classes`, `teachers`               `COUNT(*) WHERE schoolId = $1 AND isDeleted = false`
Campus Health Index (0-100) `OperationalIntelligenceService`    `100 - (12 * criticalCount) - (4 * warningCount)`
========================================================================================================
```

---

## 3. Database Indexes & Query Optimization

To guarantee sub-200ms database response times across schools with tens of thousands of historical records:

### 3.1 Existing Verified Indexes Utilized
1. **Students:** `@@index([schoolId, isDeleted, status])`, `@@index([schoolId, gradeLevelId])`, `@@index([schoolId, classId])`.
2. **Attendance:** `@@index([schoolId, timestamp, isDeleted])`, `@@index([schoolId, studentId, timestamp])`.
3. **Grades:** `@@index([schoolId, isDeleted, score])`, `@@index([studentId, isDeleted])`.
4. **Fee Invoices:** `@@index([schoolId, isVoided, status])`, `@@index([schoolId, dueDate])`, `@@index([studentId])`.
5. **Ledger Journals:** `@@index([schoolId, journalDate])`, `@@index([schoolId, sourceType, sourceId])`.

### 3.2 Optimized SQL Aggregation Patterns
To prevent loading thousands of rows into Node.js heap memory, heavy multi-bucket aggregations use single-pass PostgreSQL queries:

```sql
-- Single-pass attendance aggregation for today
SELECT 
    COUNT(*) FILTER (WHERE a."status" = 'Present')::bigint AS present_count,
    COUNT(*) FILTER (WHERE a."status" = 'Late')::bigint AS late_count,
    COUNT(*) FILTER (WHERE a."status" = 'Absent')::bigint AS absent_count,
    COUNT(*) FILTER (WHERE a."status" = 'Excused')::bigint AS excused_count
FROM "attendance" a
WHERE a."schoolId" = $1::uuid
  AND a."timestamp" >= $2::timestamp
  AND a."timestamp" < $3::timestamp
  AND a."isDeleted" = false;
```

```sql
-- Single-pass overdue aging aggregation for financial intelligence
SELECT 
    COALESCE(SUM(inv."totalAmount"), 0)::numeric(14,2) AS total_billed,
    COALESCE(SUM(inv."paidAmount"), 0)::numeric(14,2) AS total_collected,
    COALESCE(SUM(inv."balanceAmount"), 0)::numeric(14,2) AS total_outstanding,
    COALESCE(SUM(CASE WHEN inv."dueDate" < NOW() AND (NOW() - inv."dueDate") <= INTERVAL '30 days' THEN inv."balanceAmount" ELSE 0 END), 0)::numeric(14,2) AS overdue_under_30,
    COALESCE(SUM(CASE WHEN inv."dueDate" < NOW() AND (NOW() - inv."dueDate") > INTERVAL '30 days' AND (NOW() - inv."dueDate") <= INTERVAL '60 days' THEN inv."balanceAmount" ELSE 0 END), 0)::numeric(14,2) AS overdue_30_to_60,
    COALESCE(SUM(CASE WHEN inv."dueDate" < NOW() AND (NOW() - inv."dueDate") > INTERVAL '60 days' THEN inv."balanceAmount" ELSE 0 END), 0)::numeric(14,2) AS overdue_over_60
FROM "fee_invoices" inv
WHERE inv."schoolId" = $1::uuid
  AND inv."isVoided" = false;
```

---

## 4. Multi-Tenant Isolation & Role Masking Architecture

```
+----------------------------------------------------------------------------------------------------+
|                                    SECURITY & ISOLATION INVARIANTS                                 |
|                                                                                                    |
|  1. School Scope Invariant: All queries MUST include WHERE "schoolId" = $1::uuid.                  |
|  2. Zero Client Authority: schoolId is extracted strictly from authenticated JWT token context.    |
|  3. Server-Side Masking: Financial numbers are stripped at backend boundary for non-finance roles. |
|  4. Ledger Non-Repudiation: Balances MUST match general ledger postings exactly (Delta = 0.00).    |
+----------------------------------------------------------------------------------------------------+
```

### Role-Based Financial Masking Logic
```typescript
private applyRoleMasking(
  dashboard: ExecutiveDashboardDto,
  userRoles: string[],
): ExecutiveDashboardDto {
  const roles = userRoles.map((r) => r.toUpperCase());
  const hasFinanceAccess = roles.some((r) =>
    ['SUPERADMIN', 'ADMIN', 'ACCOUNTANT', 'MANAGER', 'PRINCIPAL', 'OWNER'].includes(r),
  );

  if (hasFinanceAccess) {
    return dashboard;
  }

  // Strip all sensitive financial data for teachers/academic counselors
  return {
    ...dashboard,
    kpis: {
      ...dashboard.kpis,
      finance: {
        totalBilled: 0,
        totalCollected: 0,
        outstandingBalance: 0,
        overdueFees: 0,
        collectionRate: 0,
        currency: dashboard.kpis.finance.currency,
        isMasked: true,
      },
    },
    financialIntelligence: {
      billedVsCollectedMonthly: [],
      overdueAging: { under30Days: 0, between30And60Days: 0, over60Days: 0 },
      dayCloseStatus: 'RECONCILED',
    },
  };
}
```

---

## 5. Caching & Invalidation Strategy

### 5.1 Multi-Tier Caching Topology
1. **Server-Side Cache (`CacheModule` / Redis):**
   - Key: `dashboard:executive:${schoolId}` (TTL: **180 seconds**).
   - Key: `dashboard:operational-intelligence:${schoolId}` (TTL: **120 seconds**).
2. **Client-Side Cache (TanStack React Query v5):**
   - `staleTime: 60 * 1000` (1 minute).
   - `gcTime: 5 * 60 * 1000` (5 minutes).
   - `refetchOnWindowFocus: false` (Prevents excessive background requests).

### 5.2 Event-Driven Cache Invalidation
When major batch operations occur (e.g. bulk attendance check-in, mass tuition invoicing, gradebook batch save), the system triggers targeted cache invalidation:

```typescript
// On mass student placement or fee payment
await Promise.all([
  this.cacheManager.del(`dashboard:executive:${schoolId}`),
  this.cacheManager.del(`dashboard:operational-intelligence:${schoolId}`),
]);
```

---

## 6. Progressive Loading vs Monolithic Endpoint Architecture

To balance initial page load speed with granular error isolation:

| Architecture Layer | Current Endpoint | Payload Strategy | Scaling Behavior |
| :--- | :--- | :--- | :--- |
| **Executive Header & KPIs** | `GET /dashboard/executive` | Consolidated macro snapshot | Cached in Redis; served in $<10\text{ms}$ on cache hit. |
| **Operational Intelligence & Risks** | `GET /dashboard/intelligence` | Risk queue & morning brief | Isolated query; failure does not block KPI header. |
| **Universal Omnibox (Ctrl+K)** | `GET /dashboard/omnibox?q=...` | On-demand debounced fuzzy search | Dedicated lightweight index search; $<100\text{ms}$. |
| **Calendar Widget** | Existing `/academic-calendar` | Client-cached static event list | Loaded independently with its own skeleton state. |

---

## 7. Scaling Road to Enterprise Multi-Campus Federation (Q4 Vision)

For future enterprise school chains operating across multiple branches:
1. **Read-Model Materialization:** Periodic Redis background worker pre-computing hourly rollups for instantaneous executive dashboard loads.
2. **Multi-Branch Aggregator:** Super-Admin cockpit aggregating tenant health across 10+ campuses with zero cross-tenant data leakage.
