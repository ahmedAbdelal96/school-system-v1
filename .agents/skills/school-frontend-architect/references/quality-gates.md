# Smart School System — Quality Gates & Verification Ladder

**Target:** `school-dashboard` (Root directory: `school-dashboard/`)

Before reporting any frontend feature, bugfix, or refactoring task as complete, you must execute the applicable quality gates in this ladder.

---

## The Verification Ladder

### Gate 1: i18n Encoding & File Health
Validates that all translation bundles are encoded in clean UTF-8 without BOM or corrupted character sequences.
```bash
npm --prefix school-dashboard run check:i18n
```

### Gate 2: Arabic Text & Mojibake Detection
Scans JSX and translation dictionaries for garbled characters, double-encoded UTF-8, or mojibake.
```bash
# Check only
npm --prefix school-dashboard run check:ar-text

# Auto-fix known encodings
npm --prefix school-dashboard run fix:ar-text
```

### Gate 3: Navigation Paths & Routing Parity
Ensures all localized link targets (`href`) match valid App Router pages across all portals.
```bash
npm --prefix school-dashboard run check:nav
```

### Gate 4: Critical Business Entrypoints
Verifies critical operational paths, such as the student registration entrypoint:
```bash
npm --prefix school-dashboard run check:student-entrypoint
```

### Gate 5: Static Analysis & ESLint
Ensures React 19 rules of hooks, next-intl conventions, and TypeScript linting rules pass with 0 errors.
```bash
npm --prefix school-dashboard run lint
```

### Gate 6: Production Build & Typecheck
Compiles Next.js production bundle and verifies complete type safety:
```bash
npm --prefix school-dashboard run build
```

### Gate 7: Responsive E2E Acceptance (When Applicable)
Executes Playwright responsive testing across Desktop (1440px), Tablet (1024px), and Mobile (390px):
```bash
npm --prefix school-dashboard run test:e2e:c5
```

---

## Reporting Rule
In your final turn response, always provide the status of the executed checks:
```text
بوابات الجودة المنفذة (Verification Ladder):
- i18n Encoding: PASSED
- Arabic Text (No Mojibake): PASSED
- Navigation Paths: PASSED
- Lint & Types: PASSED
- Production Build: PASSED
```
