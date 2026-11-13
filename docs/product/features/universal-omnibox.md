# Feature Specification: Universal Omnibox (`Ctrl+K`)

**Status:** Approved for Implementation  
**Target Milestone:** Milestone Q1 (Months 1–3)  
**Feature Owner:** Product Architect & Senior Full-Stack Lead  
**Related Epic:** Fast Operational Ergonomics & Search Acceleration  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Administrator, Teacher, Accountant, or Principal
- **I want** a universal, instant command palette (`Ctrl + K` / `Cmd + K`) accessible from any screen
- **So that** I can find students, parents, teachers, classes, invoices, and direct system actions in under 150ms without navigating through multi-level menus.

### 1.2 The Real School Problem
In daily school operations, staff must rapidly switch between tasks (e.g., a parent calls asking about an invoice while the registrar is in the middle of scheduling classes). Navigating nested sidebars takes 5–8 clicks and 15–30 seconds per lookup. Staff waste up to 45 minutes daily simply navigating the software.

### 1.3 Target Users & Personas
- **Primary Personas:** School Administrator, Principal, Registrar, Accountant, Teacher.
- **Secondary Personas:** Superadmin, Receptionist, Parent, Student.

### 1.4 Business & Product Value
- **Operational Value:** Reduces record lookup and navigation time by 80% (from 20s to <2s).
- **Adoption Value:** Delivers a modern, keyboard-first B2B SaaS experience comparable to Linear, Stripe, and Slack.
- **Error Reduction:** Direct deep-linking to Student 360 and Invoice details eliminates misdirected workflows.

---

## 2. User Journey & Step-by-Step Workflow

```text
[1. User presses Ctrl+K or clicks Header Search]
   │
   ▼
[2. Omnibox Modal opens with recent searches & categorized quick navigation]
   │
   ▼
[3. User types query e.g. "Ahmed" or "INV-2026" or "Finance"]
   │
   ├── (Instant client match): System navigation routes & common actions
   └── (Debounced 300ms server search): Students, Parents, Teachers, Classes, Invoices
   │
   ▼
[4. User navigates results via Arrow keys (Up/Down) & presses Enter]
   │
   ▼
[5. Modal closes instantly & routes to target record / workspace]
```

---

## 3. UX & Design Requirements

### 3.1 Interface Layout & Component Hierarchy
- **Trigger:** Global keydown listener for `Ctrl+K` and `Cmd+K` + clickable input in `AppHeader`.
- **Modal Design:** Backdrop blur modal positioned at top 15% of viewport with a large search input, clear button, loading spinner, and categorized list.
- **Keyboard Ergonomics:**
  - `ArrowDown` / `ArrowUp`: Highlights active result item.
  - `Enter`: Selects highlighted result and pushes router to target URL.
  - `Escape`: Closes the Omnibox.
- **Result Categories:**
  - ⚡ **Quick Navigation & Actions** (e.g., "Go to Fee Invoices", "Create Student", "Attendance Records")
  - 🎓 **Students** (Displays name, student code, grade/class)
  - 👨‍🏫 **Teachers** (Displays name, employee code, subject)
  - 👨‍👩‍👦 **Parents** (Displays name, phone, children count)
  - 🏫 **Classes & Grade Levels** (Displays class name, grade)
  - 💳 **Invoices** (Displays invoice number, student name, amount, status)

### 3.2 Localization & Accessibility (RTL / LTR)
- Full Arabic (MSA) translations for all categories, placeholders, empty states, and action titles.
- Strict CSS logical properties (`start-`, `end-`, `ps-`, `pe-`) ensuring natural RTL direction.
- ARIA attributes: `role="combobox"`, `aria-expanded`, `aria-autocomplete="list"`.

### 3.3 State Representation
- **Initial / Empty Input State:** Displays common navigation shortcuts and recent system actions.
- **Loading State:** Subtle loading indicator without layout thrashing.
- **No Results State:** Localized "No results found for '{query}'" with helpful suggestions.

---

## 4. Backend & Service Architecture

### 4.1 Modular Ownership
- **Target Backend Module:** `nestjs-school-api-v1/src/modules/platform/dashboard/` (or dedicated Omnibox service in platform domain).
- **Service Integration:** Aggregates scoped queries via Prisma with parallel `Promise.all`:
  - `Students`: Search by `fullName`, `studentCode`, `nationalId`.
  - `Teachers`: Search by `fullName`, `employeeCode`, `phone`.
  - `Parents`: Search by `fullName`, `phone`, `email`.
  - `Classes`: Search by `name`.
  - `FeeInvoices`: Search by `invoiceNumber`.

### 4.2 Business Rules & Domain Logic
- Query must be at least 2 characters to trigger database search.
- Queries are strictly capped at 5 results per category to guarantee sub-100ms response times.
- Results are filtered by authenticated user permissions (e.g., non-accountants do not see financial invoices).

---

## 5. Database & Persistence Impact

### 5.1 Schema Changes
- **No new database models required.** The feature leverages existing indexed columns (`schoolId`, `studentCode`, `fullName`, `invoiceNumber`).
- **Index Verification:** Ensure `fullName`, `studentCode`, and `invoiceNumber` have B-Tree or GIN indexes for fast ILIKE / text search.

---

## 6. API Specifications & Data Contracts

### 6.1 Endpoints
```http
GET /api/v1/dashboard/omnibox?q=ahmed
```

### 6.2 Response Envelope
```json
{
  "success": true,
  "data": {
    "students": [
      { "id": "uuid", "title": "Ahmed Ali", "subtitle": "Grade 8A (#ST-1049)", "url": "/admin/students/uuid" }
    ],
    "teachers": [
      { "id": "uuid", "title": "Ahmed Mahmoud", "subtitle": "Math Teacher (#T-204)", "url": "/admin/teachers/uuid" }
    ],
    "parents": [
      { "id": "uuid", "title": "Ahmed Mansour", "subtitle": "+20 100 123 4567", "url": "/admin/parents/uuid" }
    ],
    "classes": [
      { "id": "uuid", "title": "Grade 8A", "subtitle": "Middle School", "url": "/admin/classes" }
    ],
    "invoices": [
      { "id": "uuid", "title": "#INV-2026-004", "subtitle": "Ahmed Ali - $1,200 (Unpaid)", "url": "/admin/fees-finance/invoices" }
    ]
  },
  "message": "Search completed"
}
```

---

## 7. Security, Tenancy & Authorization

### 7.1 Guard & Permission Configuration
```typescript
@Auth({
  roles: ['Admin', 'Manager', 'Teacher', 'Accountant', 'HR', 'Staff'],
  schoolScoped: true
})
```
- **Strict Tenant Boundary:** All Prisma queries enforce `schoolId: user.schoolId`. Cross-school results are strictly impossible.

---

## 8. Acceptance Criteria

- [ ] **AC-1:** Pressing `Ctrl + K` (or `Cmd + K`) on any page opens the Omnibox modal.
- [ ] **AC-2:** Clicking the header search input opens the Omnibox modal.
- [ ] **AC-3:** Typing a query searches static navigation items instantly and queries backend entities with 300ms debounce.
- [ ] **AC-4:** Navigating with `ArrowUp` / `ArrowDown` highlights items; pressing `Enter` navigates to target URL and closes modal.
- [ ] **AC-5:** Pressing `Escape` or clicking outside closes the modal.
- [ ] **AC-6:** Multi-tenant isolation verified (only active school data returned).
- [ ] **AC-7:** Full Arabic RTL localization with natural typography and zero layout shifting.
- [ ] **AC-8:** Zero TypeScript errors (`tsc --noEmit`), `check:nav` PASS, `check:i18n` PASS.

---

## 9. Verification & Testing Plan

### 9.1 Automated Tests
- Backend controller test verifying search endpoint with school scoping.
- Frontend verification scripts: `npm run check:nav`, `npm run check:i18n`, `npx tsc --noEmit`.

### 9.2 Manual Testing Checklist
- Test keyboard shortcut on Windows (`Ctrl+K`) and Mac (`Cmd+K`).
- Search for a student name, teacher name, invoice number, and navigation route.
- Verify smooth navigation with arrow keys and `Enter`.
- Verify full RTL layout in Arabic mode.

---

## 10. Documentation Updates

- [ ] Update `docs/product/master-roadmap.md` marking Universal Omnibox as Completed.
