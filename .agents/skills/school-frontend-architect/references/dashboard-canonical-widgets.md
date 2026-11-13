# Smart School System — The 7 Canonical Dashboard Widgets

**Authority Reference:** `docs/architecture/dashboard-design-system.md` (ARCH-DASH-001)  
**Location:** `school-dashboard/src/components/dashboard/`

Every dashboard across all portals (`admin`, `teacher`, `parent`, `student`, `driver`, `staff`, `super-admin`) must be composed exclusively using these 7 Canonical Widgets. Custom ad-hoc card wrappers or untracked metrics are strictly forbidden.

---

## 1. KPI Widget (`KpiCard.tsx`)

### Purpose
Renders a single high-impact operational metric, ratio, or count with contextual trend delta and secondary indicator.

### Import Path
```tsx
import { KpiCard } from "@/components/dashboard/KpiCard";
```

### Props Contract
```typescript
export interface KpiCardProps {
  id: string;
  label: string;                        // Localized title (e.g. "نسبة حضور اليوم")
  value: string | number;               // Formatted metric (e.g. "98.4%", "1,240")
  delta?: {
    value: string;                      // e.g. "+2.4%"
    trend: 'up' | 'down' | 'neutral';
    label?: string;                     // e.g. "مقارنة بالأسبوع الماضي"
  };
  domain: 'platform' | 'people' | 'academics' | 'operations' | 'engagement';
  icon: LucideIcon;
  href?: string;                        // Optional deep link
  statusBadge?: {
    label: string;
    variant: 'success' | 'warning' | 'danger' | 'info';
  };
  isLoading?: boolean;
}
```

### Styling Invariant
- Container: `rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs`
- Number: `text-2xl sm:text-3xl font-extrabold text-text-primary`

---

## 2. Trend & Velocity Widget (`TrendCard.tsx`)

### Purpose
Displays historical time-series data, tuition collection curves, attendance patterns, and seasonal academic velocity.

### Import Path
```tsx
import { TrendCard } from "@/components/dashboard/TrendCard";
```

### Props Contract
```typescript
export interface TrendCardProps {
  id: string;
  title: string;
  subtitle?: string;
  series: Array<{
    name: string;
    data: number[];
  }>;
  categories: string[];                 // Month/Day labels (localized)
  chartType?: 'area' | 'bar' | 'line';
  height?: number;                      // Fixed between 240px and 320px
  domain?: 'platform' | 'people' | 'academics' | 'operations' | 'engagement';
  action?: React.ReactNode;             // Dropdown for period selection (7d, 30d, term)
  isLoading?: boolean;
}
```

### Density Rules
- Maximum 3 concurrent data series to prevent visual noise.
- Tooltips must be localized with currency symbols and date formatting.

---

## 3. Strategic Intelligence Widget (`IntelligenceCard.tsx`)

### Purpose
Visualizes synthesized domain distribution, multi-quadrant student health radars, grade distribution, or fee aging breakdown.

### Import Path
```tsx
import { IntelligenceCard } from "@/components/dashboard/IntelligenceCard";
```

### Key Use Cases
- **Student 360 Health Radar:** 4 quadrants (Academic, Attendance, Behavior, Financial status).
- **Academic Grade Distribution:** Segmented breakdown (ممتاز ≥90%, جيد جداً 80-89%, جيد 65-79%, خطة علاجية <65%).
- **Fee Overdue Aging:** Aging buckets (<30 Days, 30–60 Days, >60 Days).

---

## 4. Operational Risk & Alert Widget (`RiskCenterCard.tsx`)

### Purpose
Real-time prioritized operational decision stream with immediate 1-click CTA resolution.

### Import Path
```tsx
import { RiskCenterCard } from "@/components/dashboard/RiskCenterCard";
```

### Props Contract
```typescript
export interface RiskAlert {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  domain: string;
  timestamp: string;
  ctaText: string;                      // e.g. "متابعة السداد", "اعتماد الغياب"
  ctaHref?: string;
  onAction?: (id: string) => void;
}
```

### Rules
- Items sorted strictly by severity (`critical` -> `high` -> `medium`).
- Never show an empty cryptic box; if 0 alerts, show the serene "الوضع التشغيلي مستقر" state with green micro-badge.

---

## 5. Executive Action Toolbar (`ActionToolbar.tsx`)

### Purpose
High-efficiency command ribbon providing instant keyboard shortcuts, global omnibox search (`Ctrl + K`), and 1-click quick-action modals.

### Import Path
```tsx
import { ActionToolbar } from "@/components/dashboard/ActionToolbar";
```

### Key Actions
- تسجيل طالب جديد (Admit Student)
- رصد غياب فصل (Take Attendance)
- إصدار سند قبض (Issue Receipt)
- إرسال تعميم فوري (Broadcast Announcement)

---

## 6. Chronological Activity Stream (`ActivityTimeline.tsx` / `GovernanceTimeline.tsx`)

### Purpose
Immutable, multi-domain audit trail of recent events across the school (e.g. fees paid, grade roster approved, bus route departed, parent inquiry received).

### Import Path
```tsx
import { ActivityTimeline } from "@/components/dashboard/ActivityTimeline";
```

---

## 7. High-Density Data Grid Widget (`DataTableWidget.tsx`)

### Purpose
Virtualized tabular view powered by `@tanstack/react-table` for large operational rosters.

### Features
- Server-side sorting, pagination, and multi-facet filtering.
- Localized empty states and column visibility toggles.
- Automatic mobile card stack fallback (`block md:hidden`).
- Built-in row action menus with permission checks.
