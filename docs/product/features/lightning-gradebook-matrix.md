# Feature Specification: Lightning Gradebook Matrix

**Status:** Approved  
**Target Milestone:** Q1-M1 (Academic Operations)  
**Feature Owner:** Senior Product Architect & Full-Stack Engineer  
**Related Epic:** Academic Operations & High-Efficiency Teacher Workspaces  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** Classroom Teacher or Academic Coordinator  
- **I want** a rapid, keyboard-navigable spreadsheet matrix to enter, adjust, and review student grades across all assessment types simultaneously  
- **So that** I can complete semester and monthly grade entries for 30–40 students across 6 assessment categories in under 3 minutes with zero mouse dependency, instant validation, and zero data loss risk.

### 1.2 The Real School Problem
In real school operations, grade entry during exam weeks is one of the highest friction workflows:
- **Click Fatigue:** Standard web forms require teachers to select a dropdown for every single student or switch pages for every assessment type (Quiz 1, Midterm, Homework, Final Exam), requiring 200+ mouse clicks per class.
- **Accidental Loss & Slow Sync:** Teachers often write grades on paper or Excel first because traditional school management systems lack fast keyboard navigation (`Enter` to go down, `Tab` to go across, `Ctrl+S` to save).
- **Validation Errors:** Scores exceeding the maximum ceiling or typos (e.g. entering 95 on a 20-point quiz) are discovered only after submitting the whole form, disrupting flow.
- **Disconnected Aggregation:** Teachers cannot see real-time class averages or student totals while inputting grades, making it hard to spot anomalies or distribution imbalances.

### 1.3 Target Users & Personas
- **Primary Persona:** Classroom Teacher (entering continuous assessments, midterm, and final grades).
- **Secondary Persona:** Academic Administrator / Principal (reviewing grade records, class averages, and approving submissions).

### 1.4 Business & Product Value
- **Operational Value:** Reduces grade entry time by **75%** (from ~15 minutes per subject class down to ~3 minutes).
- **Teacher Retention & Delight:** Eliminates administrative friction, positioning Smart School as a best-in-class teacher-centric platform.
- **Data Integrity & Risk Mitigation:** Inline bounds validation prevent out-of-scale marks, while atomic batch transactions prevent partial saves.

---

## 2. Change Impact Analysis (Constitution Article 21)

| Dimension | Impact Assessment & Strategy |
| :--- | :--- |
| **Affected Modules** | Frontend: `src/features/grades/`, `src/app/[locale]/teacher/grades/`, `src/app/[locale]/admin/grades/`, `messages/en/grades.json`, `messages/ar/grades.json`.<br>Backend: `nestjs-school-api-v1/src/modules/academics/grades/` (reuses existing `GradeBulkService`, `GradesController`). |
| **Database Impact** | **Zero schema changes**. Reuses existing `Grades` Prisma model and multi-tenant indexes. |
| **API Impact** | **Zero breaking changes**. Uses existing `POST /grades/teacher/me/bulk` and `POST /grades/bulk` endpoints. |
| **Frontend Impact** | Replaces old single-column `GradeEntryTable` with modern `LightningGradebookMatrix` featuring sticky student columns, keyboard navigation (`Tab`, `Enter`, arrows), dirty tracking, inline stats, and `Ctrl+S` hotkey. |
| **Security Impact** | Multi-tenant tenant boundary checks and teacher classroom scoping are strictly enforced via backend `GradeValidationService`. |
| **Migration Impact** | Zero database migration needed. Fully backward-compatible. |

---

## 3. User Journey & Step-by-Step Workflow

```text
[Select Class & Subject] -> [Load Students & Assessments Matrix] -> [Rapid Keyboard Entry (Tab/Enter)] -> [Real-time Validation & Auto-Stats] -> [Save (Ctrl+S / Click)]
```

1. **Discovery & Access:** Teacher navigates to `/teacher/grades/entry` or clicks **"Bulk Gradebook Matrix"** from the main grades workspace.
2. **Context Selection:** Teacher selects Academic Year, Class/Section, and Subject. The system instantly loads the student roster and assessment categories.
3. **Spreadsheet Matrix Entry:**
   - Grid renders Students as Rows and Assessment Types as Columns (e.g., Exam, Midterm, Quiz, Homework, Project, Participation).
   - Pressing **`Tab`** moves right to the next assessment for the same student.
   - Pressing **`Shift+Tab`** moves left.
   - Pressing **`Enter`** moves vertically down to the same assessment for the next student.
   - Pressing **`Shift+Enter`** moves up.
   - Pressing Arrow keys (`↑`, `↓`, `←`, `→`) moves between adjacent matrix cells.
4. **Visual Feedback & Real-time Calculations:**
   - Modified cells are flagged as "dirty" with a subtle indicator.
   - Row-level student total & letter badge dynamically recalculate on the fly.
   - Column-level class averages and completion counts update in the footer in real time.
   - Out-of-bounds numbers (> maxScore or < 0) are highlighted with instant red validation rings.
5. **Batch Persistence:**
   - Pressing **`Ctrl+S`** or clicking **"Save All Changes"** dispatches an atomic bulk payload.
   - Toast notification confirms successful batch save and clears the dirty state.

---

## 4. UX & Design Requirements

### 4.1 Interface Layout & Component Hierarchy
- **Primary Component:** `LightningGradebookMatrix.tsx` in `src/features/grades/components/`.
- **Sticky Columns:** Student Name and ID columns are pinned sticky left (or sticky right in RTL) while grade columns scroll horizontally on dense screens.
- **Ergonomics:**
  - Auto-selects text on cell focus so teachers can overwrite existing grades simply by typing.
  - Floating action bar appears when dirty changes exist, showing dirty count, `Ctrl+S` hint, and Discard/Save buttons.
- **Footer Stats Row:** Fixed bottom row displaying Column Average, Min Score, Max Score, and Completion rate.

### 4.2 Localization & Accessibility (RTL / LTR)
- Full English and Arabic translations for all matrix headers, helper hotkeys, and toast messages.
- Direction-aware arrow key navigation: `ArrowRight` advances to next assessment in LTR and previous in RTL; `ArrowLeft` reverses.
- Mobile viewport displays responsive horizontal scrolling with smooth swipe and sticky student identifiers.

---

## 5. Backend & Service Architecture

- Reuses existing backend service layer:
  - `GradeBulkService.bulkCreate()` in NestJS.
  - `GradeValidationService.validateTeacherGradeCreateScope()`.
  - Transaction-safe batch insertions with tenant counters updates.

---

## 6. Acceptance Criteria

- [ ] **AC-1:** Matrix renders all enrolled students in the selected class and all configured assessment types as columns.
- [ ] **AC-2:** Keyboard navigation works seamlessly: `Tab`/`Shift+Tab` horizontally, `Enter`/`Shift+Enter` vertically, Arrow keys for matrix traversal.
- [ ] **AC-3:** Focusing a cell auto-selects its content for rapid typing without manual backspacing.
- [ ] **AC-4:** Real-time dirty state tracking highlights unsaved cells and provides a one-click / `Ctrl+S` batch save.
- [ ] **AC-5:** Validation prevents scores outside 0..maxScore with clear visual flags.
- [ ] **AC-6:** Dynamic student total and class column averages update instantly as grades are typed.
- [ ] **AC-7:** Fully responsive with sticky student roster column and complete RTL Arabic support.
- [ ] **AC-8:** Zero regressions in existing grade query and statistics APIs.

---

## 7. Verification & Testing Plan

### 7.1 Automated & Tool Verification
- Frontend checks: `npm run check:nav`, `npm run check:i18n`, `npx tsc --noEmit`.
- API validation: Verify `POST /grades/teacher/me/bulk` response format and error handling.

### 7.2 Manual Quality Checklist
1. Select Class and Subject in Teacher Portal -> verify matrix loads with student roster.
2. Enter grades rapidly using `Enter` key down 10 students -> verify cursor moves down smoothly.
3. Use `Tab` across assessments -> verify cursor moves right.
4. Press `Ctrl+S` -> verify all dirty cells are saved in a single network request and toast is shown.
5. Switch to Arabic locale -> verify RTL layout, arrow navigation orientation, and translations.
