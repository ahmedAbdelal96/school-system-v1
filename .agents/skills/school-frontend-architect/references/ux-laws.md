# Smart School System — UX Laws & Anti-Slop Visual Standards

**Authority Reference:** `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md` & `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` (Article 8)

---

## 1. Dial Configuration for Educational SaaS

For school management surfaces (Admin ERP, Teacher Cockpit, Parent Portal, Registrar Desk):

```typescript
export const SCHOOL_UX_DIALS = {
  DESIGN_VARIANCE: 4,      // Structured, clean, predictable grid hierarchy (no chaos)
  MOTION_INTENSITY: 2,     // Subtle, fast CSS transitions (150-200ms ease-out)
  VISUAL_DENSITY: 6.5,     // Compact yet highly readable operational density
};
```

---

## 2. Anti-Slop Visual Rules

1. **Hierarchy via Weight & Tone, Not Font Sizes:**
   - Pair a bold dark title (`text-text-primary font-bold text-lg`) with a muted secondary subtitle (`text-text-secondary text-xs font-normal`).
   - Avoid uniform text weight across a card.
2. **Surface Elevation & Borders:**
   - Avoid dark, muddy drop shadows or borderless ghost cards that blend into backgrounds.
   - Use clean card containers: `rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs`.
3. **Colored Icon Badges & Visual Harmony (الأيقونات الملونة والتنسيق البصري):**
   - Every KPI, metric card, modal header, and list item must use **tinted colored icon badges** (`w-11 h-11 rounded-xl bg-[domain]-50 text-[domain]-600 border border-[domain]-100`) rather than bare, floating monochrome icons.
   - Follow the 5 canonical school domain signatures:
     - 🎓 Academics & Exams: `bg-indigo-50 text-indigo-600 border-indigo-100`
     - 👥 People & Students: `bg-sky-50 text-sky-600 border-sky-100`
     - 💰 Fees & Cashier: `bg-emerald-50 text-emerald-600 border-emerald-100`
     - 🚌 Transport & Canteen: `bg-amber-50 text-amber-600 border-amber-100`
     - 📢 Engagement & Health: `bg-rose-50 text-rose-600 border-rose-100`
   - Icons must use `@lucide-react` with standard stroke width (`strokeWidth={1.75}`).
   - Reference: [`references/visual-styling-and-colored-icons.md`](./visual-styling-and-colored-icons.md).
4. **Asymmetric Grid Balance:**
   - Avoid forcing 3 identical rectangular cards when 1 primary KPI + 2 secondary indicators better serve operational decision making.

---

## 3. Strict Separation of Concerns (Zero Mixed Form Collision)

1. **List Pages (`ListPage`):**
   - Exclusively for browsing, searching, filtering, and assessing status.
   - **Strictly forbidden** to embed inline creation or edit form fields directly into or beside list tables.
2. **Quick Actions (1–4 fields):**
   - Centered Modal Dialog (`@/components/ui/dialog`) with focus trapping.
3. **Medium Workflows (5–12 fields):**
   - Slide-over side drawer or focused dialog.
4. **Complex Document Workflows (13+ fields, e.g. Student Registration):**
   - Multi-step wizard (`@/components/ui/wizard`) with persistent progress bar and draft auto-save.

---

## 4. The 6 Mandatory UI States

Every view or data container must handle all 6 states:

1. **Loading Skeleton:** Structural skeleton matching exact grid/table columns. Zero layout shifts.
2. **Guided Empty State:** Clear illustration + friendly explanation + prominent primary CTA button (e.g., *"لا يوجد فصول دراسية مسجلة حالياً. [إضافة فصل جديد]"*).
3. **Actionable Error State:** Localized error message + direct retry button.
4. **No Permission State:** Clean, respectful explanation; never allow an actionable button to click and throw HTTP 403.
5. **Partial / Filtered State:** Shows active filter chips with 1-click clear action.
6. **Stale / Concurrency Collision State:** Subtle banner indicating data was updated by another administrator.

---

## 5. Responsive Adaptability & Touch Targets

- **Desktop (1440×900):** Full multi-column data tables with row selection and action menus.
- **Tablet (1024px):** Collapsible filters and horizontal table scroll with fixed end-column actions.
- **Mobile (390×844):** Responsive card stack view (`block md:hidden`) replacing wide horizontal tables.
- **Minimum Touch Target:** Interactive elements (buttons, inputs, checkboxes, table row menus) must have a touch target of at least **44×44px**.
