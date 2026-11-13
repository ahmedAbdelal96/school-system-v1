# Smart School System — Arabic-First, RTL & next-intl Engineering Standards

**Authority Reference:** `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` (Article 4) & `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`

---

## 1. The Supreme RTL Law

Arabic is the primary language of the Smart School System. Every screen must be engineered **RTL-first**, not as an English UI flipped via automated mirror hacks.

### Logical CSS Properties Exclusively
Never use physical directional utility classes (`ml-*`, `mr-*`, `left-*`, `right-*`, `text-left`, `text-right`) for layout. Always use CSS logical utilities:

| Physical (FORBIDDEN) | Logical Utility (MANDATORY) | Intended Meaning |
|:---|:---|:---|
| `ml-4` | `ms-4` | Margin Inline Start (Right in RTL, Left in LTR) |
| `mr-4` | `me-4` | Margin Inline End (Left in RTL, Right in LTR) |
| `pl-6` | `ps-6` | Padding Inline Start |
| `pr-6` | `pe-6` | Padding Inline End |
| `left-0` | `start-0` | Inset Inline Start |
| `right-0` | `end-0` | Inset Inline End |
| `text-left` | `text-start` | Aligns toward the start of reading direction |
| `text-right` | `text-end` | Aligns toward the end of reading direction |

---

## 2. Direction-Aware Icons

- **Icons that MUST flip in RTL:**  
  Arrows, navigation chevrons, pagination controls, progress steps (`ChevronLeft`, `ChevronRight`, `ArrowRight`, `ArrowLeft`). Use `rtl:rotate-180` or responsive direction helper.
- **Icons that MUST NOT flip:**  
  Clocks, search loupes, calendars, checkmarks, exclamation marks, phone handsets, money notes, camera, NFC badges.

---

## 3. Strict Bidirectional Isolation (`<bdi>`)

When numbers, codes, or Latin acronyms appear alongside Arabic text, the browser BiDi algorithm will flip punctuation (e.g., `-` or `()`) unless isolated.

**Always wrap the following inside `<bdi>`:**
- Student academic codes (e.g. `<bdi>STD-2026-0891</bdi>`)
- Phone numbers (e.g. `<bdi>+966 50 123 4567</bdi>`)
- Monetary amounts with currency (e.g. `<bdi>4,500.00 ر.س</bdi>`)
- Date stamps and ISO times (e.g. `<bdi>2026/09/15</bdi>`)
- Grade calculations and ratios (e.g. `<bdi>95 / 100</bdi>`)

---

## 4. `next-intl` Message Architecture

Messages live in `school-dashboard/src/i18n/` (or `messages/ar.json` & `messages/en.json`).

### Hierarchy & Key Structure
Organize keys by domain and feature slice:
```json
{
  "students": {
    "roster": {
      "title": "سجل قيد الطلاب",
      "subtitle": "إدارة وتوزيع الطلاب المسجلين بالعام الدراسي الحالي",
      "addNew": "تسجيل طالب جديد",
      "emptyState": "لا يوجد طلاب مسجلون بهذا الفصل حالياً"
    },
    "status": {
      "enrolled": "مقيد",
      "applicant": "طلب جديد",
      "transferred": "منقول",
      "graduated": "متخرج",
      "suspended": "موقوف"
    }
  }
}
```

### Zero Technical Enum Leakage
Never display raw backend enum constants (`PENDING`, `APPROVED`, `PARTIAL_PAID`, `STUDENT_ABSENT`). Map them through translation dictionaries or semantic badge helpers.

---

## 5. Mojibake Prevention & Character Encoding

School names and Arabic student records must never suffer character corruption:
- Ensure all files are saved in **UTF-8 without BOM**.
- Periodically run the project encoding scanners:
  ```bash
  npm --prefix school-dashboard run check:i18n
  npm --prefix school-dashboard run check:ar-text
  npm --prefix school-dashboard run fix:ar-text
  ```
