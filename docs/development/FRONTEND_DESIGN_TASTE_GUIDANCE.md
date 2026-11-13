# Smart School System — Frontend Design & Taste Guidance

**Document Reference:** `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`  
**Purpose:** Project-level frontend design, visual quality, layout, and UX standards integrating Taste Skill principles into the established Smart School System Next.js architecture.

---

## 1. Core Principles: Smart School Architecture + Taste Quality

All frontend work in the Smart School System must combine **established application architecture** with **high visual and interaction quality**:

```
Smart School Next.js App Router Architecture
       +
Existing Design Tokens & Components (Radix UI, Tailwind v4, lucide-react)
       +
Existing Localization (next-intl, RTL/LTR) & React Query Conventions
       +
Taste Quality Principles (Visual hierarchy, spacing, density, anti-slop Polish)
       =
Production-Grade Operational School Management UX
```

---

## 2. Dial Configuration for School Management Workspaces

For operational B2B SaaS surfaces (School Management System for school staff, admins, teachers, and finance officers):

* **`DESIGN_VARIANCE: 4`** — Structured, clean, predictable grid hierarchy (not chaotic or experimental).
* **`MOTION_INTENSITY: 2`** — Subtle, fast, non-distracting CSS transitions (150ms–200ms ease-out). No heavy or blocking canvas/physics animations.
* **`VISUAL_DENSITY: 6-7`** — High-clarity operational data density. Compact yet readable forms, structured DataTables, and clear KPI summary metrics.

---

## 3. Visual & Aesthetic Standards (Anti-Slop Discipline)

### A. Typography & Text Hierarchy
- **Font Stack:** Primary font loaded via `next-intl` and Next.js font optimization (Arabic: Cairo/Tajawal; English: Inter/Geist).
- **Hierarchy:**
  - Page Titles: `text-xl` to `text-2xl`, `font-bold`, `text-slate-900 dark:text-white`.
  - Section Headers: `text-base`, `font-bold`, `text-slate-800 dark:text-slate-100`.
  - Body Text: `text-sm`, `font-normal`, `text-slate-700 dark:text-slate-300`.
  - Muted Metadata / Subtitles: `text-xs`, `text-slate-500 dark:text-slate-400`.
- **Anti-Slop Rule:** Avoid uniform text weight. Always pair strong bold titles with muted secondary metadata.

### B. Colors, Borders & Cards
- **Card Containers:** Muted borders (`border border-slate-200 dark:border-slate-800`), soft rounded corners (`rounded-xl` or `rounded-2xl`), clean white/dark background (`bg-white dark:bg-slate-900`). Avoid heavy drop shadows or bright neon borders.
- **Status Badges:** Use semantic background/border pairs:
  - Active/Success/Approved: `bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800`.
  - Pending/Warning/Draft: `bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800`.
  - Suspended/Danger/Rejected: `bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800`.
  - Neutral/Info/Draft: `bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700`.

### C. Layouts, Spacing & Grid Discipline
- **Spacing:** Use consistent vertical rhythm (`space-y-6` for page sections, `gap-4` for form grids, `p-6` for cards/dialogs).
- **Asymmetric Grid Balance:** Avoid forcing 3 identical equal cards when 1 primary KPI + 2 secondary indicators better serve operational decision making.

### D. Form Inputs & Dialogs
- **Inputs:** Clean rounded inputs (`rounded-xl`), explicit focus ring (`focus:ring-2 focus:ring-primary/20 focus:border-primary`), clear label above input.
- **Modals/Drawers:** Fixed backdrop (`bg-slate-900/60 backdrop-blur-xs`), header with clear title + subtitle + close button, explicit action footer with primary action on the end (RTL aware).

---

## 4. Component Reuse & Infrastructure Governance

- **Icons:** Use `@lucide-react` with standard stroke width (`strokeWidth={1.75}`).
- **Data Tables:** Use existing shared `@tanstack/react-table` patterns (`DataTable.tsx`).
- **Data Fetching:** Use `@tanstack/react-query` v5 query key factories and custom hooks.
- **Notifications:** Use `sonner` (`toast.success()`, `toast.error()`).
- **Forms & Validation:** Use `react-hook-form` + `zod` schema validation.
- **Localization:** Use `next-intl` with explicit Arabic (RTL) and English (LTR) business translation keys. Never expose raw technical enums (e.g. `PENDING_APPROVAL`, `ONBOARDING`) to end users.

---

## 5. Mobile & Responsive Adaptability

- **Desktop (1440×900):** Full multi-column data tables and operational matrix layouts.
- **Tablet (1024px):** Responsive overflow handling and collapsible filter bars.
- **Mobile (390×844):** Transform dense tables into touch-friendly cards (`block md:hidden`). Touch targets must be at least 44×44px.
