# Smart School System — Frontend Architecture Profile

## System Metadata
- **Project Name:** Smart School Operating Platform (`school-dashboard`)
- **Framework:** Next.js 16 (App Router)
- **Runtime:** React 19
- **Language:** TypeScript 5.9 (Strict Mode)
- **Styling:** Tailwind CSS v4 + Semantic CSS Variables
- **Component Primitives:** Radix UI
- **Icons:** Lucide React (`strokeWidth={1.75}`)
- **State Management:** TanStack React Query v5 + Zustand
- **Forms & Validation:** react-hook-form + zod
- **Localization:** next-intl (Arabic RTL Cairo/Tajawal, English LTR Inter/Geist)
- **Feedback & Alerts:** Sonner
- **Charts:** ApexCharts / react-apexcharts

## Canonical Dashboard Widgets
1. `KpiCard` (`src/components/dashboard/KpiCard.tsx`)
2. `TrendCard` (`src/components/dashboard/TrendCard.tsx`)
3. `IntelligenceCard` (`src/components/dashboard/IntelligenceCard.tsx`)
4. `RiskCenterCard` (`src/components/dashboard/RiskCenterCard.tsx`)
5. `ActionToolbar` (`src/components/dashboard/ActionToolbar.tsx`)
6. `ActivityTimeline` / `GovernanceTimeline` (`src/components/dashboard/ActivityTimeline.tsx`)
7. `DataTableWidget` (`src/components/dashboard/DataTableWidget.tsx`)

## Persona Portals (`src/app/[locale]/`)
- `admin`: School Administration ERP
- `teacher`: Teacher Classroom Cockpit
- `parent`: Multi-child Parent Portal
- `student`: Student Self-Service Portal
- `driver`: Bus Fleet & Boarding Scanner
- `staff`: Employee HR Self-Service
- `super-admin`: Platform Multi-Tenant Hub
