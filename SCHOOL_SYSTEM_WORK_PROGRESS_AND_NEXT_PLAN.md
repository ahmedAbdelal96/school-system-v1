# School System — Work Progress, Decisions, and Next Plan

## 1. هدف الوثيقة

هذه الوثيقة تلخص طريقة العمل المتبعة في مشروع نظام إدارة المدارس، وما تم تنفيذه حتى الآن، والقرارات التي تم تثبيتها، والحالة الحالية لكل جزء مهم، وما هي المراحل القادمة المقترحة.

الهدف منها أن تكون مرجعًا عمليًا للفريق والـAgent بحيث لا نعيد دراسة نفس النقاط من البداية، ولا نكرر Workflows أو APIs موجودة بالفعل، ونحافظ على Business Rules موحدة وآمنة.

---

# 2. طريقة العمل المعتمدة في المشروع

## 2.1 القاعدة الأساسية

قبل تنفيذ أي Feature جديدة:

1. نعمل Discovery / Audit للـFrontend والـBackend.
2. نحدد الموجود فعليًا.
3. نحدد الـAPIs والخدمات القابلة لإعادة الاستخدام.
4. نحدد أي Duplication أو Legacy Flow.
5. نحدد Business Rules والـValidation قبل كتابة الواجهة.
6. نثبت Source of Truth لكل Domain.
7. بعد ذلك فقط نبدأ التنفيذ.
8. بعد التنفيذ:
   - Unit Tests
   - Integration Tests عند الحاجة
   - TypeScript
   - Lint
   - Build
   - Authenticated UI Smoke Test
9. لا يتم اعتبار المرحلة مغلقة إلا بعد إثبات Runtime حقيقي للـWorkflow الأساسي.

## 2.2 قواعد ثابتة

- لا نكرر Backend business logic داخل Student 360 أو أي شاشة جديدة.
- لا ننشئ API ضخم يجمع كل شيء بدون حاجة.
- نعيد استخدام APIs الموجودة داخل كل Module.
- لا نستخدم Generic Student Update لتغيير Academic Year / Grade / Class.
- أي عملية High-Risk لها Workflow مخصص.
- لا نرجع Legacy code فقط لإرضاء اختبارات قديمة.
- لا نستخدم destructive Git commands.
- نحافظ على كل uncommitted work.
- لا نعمل DB reset/reseed إلا لو المهمة تطلب ذلك صراحة وببيئة معزولة.
- Backend هو المرجع النهائي للـValidation.
- Frontend يساعد المستخدم ويمنع الأخطاء المبكرة لكنه لا يستبدل Server Validation.
- كل الشاشات يجب أن تدعم Arabic / English وRTL / LTR وDesktop / Tablet / Mobile، مع Loading / Empty / Error / Forbidden / Success states وAccessibility وReusable DatePicker الموحد.

---

# 3. Academic Lifecycle

تم تثبيت دورة حياة السنوات الدراسية والترمات:

```text
draft → active → closed → archived
```

والـreopen الوحيد:

```text
closed → active
```

القواعد الرئيسية:

- سنة دراسية Active واحدة فقط لكل مدرسة.
- لا يوجد overlap بين السنوات.
- الترم داخل السنة.
- لا يوجد overlap بين الترمات.
- Current Academic Year / Term يتم تحديدهما من Status + Date.
- لا يوجد Auto-close أو Auto-switch.
- الحذف والتعديل محميان عند وجود dependencies.

---

# 4. Student Creation Consolidation

## 4.1 المشكلة القديمة

كان يوجد أكثر من Student creation flow في Frontend وBackend.

## 4.2 القرار النهائي

تم تثبيت مسار واحد فقط:

```text
Frontend: /admin/students/admission
Backend: POST /student-admissions
Service: StudentAdmissionService
```

تم حذف:

```text
/admin/students/new
POST /students
POST /students/with-user
```

## 4.3 حالات Admission المدعومة

1. Profile Only
2. Enrollment Without Class
3. Enrollment With Class

وتم فصل Admission وEnrollment وClass Placement عن بعضهم بشكل صحيح.

---

# 5. Student Academic Enrollment & Placement

## 5.1 Source of Truth

تم اعتماد:

```text
StudentAcademicYears
```

كمصدر الحقيقة للتسكين داخل سنة دراسية.

أما:

```text
Students.gradeLevelId
Students.classId
```

فهي Current Summary Fields فقط.

أي Placement Command يجب أن يحدث الاثنين داخل Transaction واحدة.

## 5.2 Placement States

```text
pending
assigned
```

## 5.3 Placement Commands

```text
GET  /student-placements/pending
GET  /student-placements/classes
GET  /student-placements/students/:studentId
GET  /student-placements/students/:studentId/history
POST /student-placements/assign
POST /student-placements/move
POST /student-placements/remove
POST /student-placements/bulk-assign
```

## 5.4 Validation

- نفس المدرسة.
- نفس السنة.
- نفس الصف.
- الفصل يتبع الصف.
- Enrollment موجود.
- Assign من pending فقط.
- Move من assigned إلى فصل مختلف فقط.
- Remove يعيد الحالة إلى pending.
- Move / Remove لهما reason + effective date.
- effective date داخل السنة.
- no-op مرفوض.
- bulk all-or-nothing.
- تغيير الصف أو السنة ليس Class Move.

## 5.5 Capacity Safety

تم استخدام PostgreSQL `FOR UPDATE` على الفصل مع إعادة حساب السعة داخل Transaction لمنع concurrent overbooking.

تم اختبار Last-seat race وBulk race بقاعدة PostgreSQL فعلية.

---

# 6. Bulk Class Placement UX

تم إنشاء Workspace لتوزيع الطلاب على الفصول بالـflow التالي:

```text
Academic Year
→ Grade Level
→ Target Class
→ Pending Students
→ Review
→ Confirm
```

ثم تم تحسين اختيار الطلاب ليصبح Multi-select ComboBox بدل Search-first table.

السلوك المطلوب:

- المستخدم لا يحتاج أن يكتب.
- فتح الـComboBox يعرض الطلاب المنتظرين مباشرة.
- البحث اختياري فقط.
- Select All حتى السعة المتاحة.
- عرض selected count / remaining seats.
- منع تجاوز السعة.
- الحفاظ على selection عند 409 capacity conflict.

---

# 7. Student 360 Workspace

## 7.1 الهدف

تحويل `/admin/students/:id` من صفحة Profile بسيطة إلى Student 360 Operational Workspace.

## 7.2 الفكرة

كل Tab:

- يعرض الحالة.
- يعرض التاريخ.
- يتيح العمليات المسموحة.
- يعيد استخدام الـModule المسؤول.
- لا يكرر Business Logic.

## 7.3 Tabs الحالية

- Overview
- Personal Profile
- Academic Enrollment
- Placement & Movement
- Attendance
- Grades & Exams
- Fees & Account
- Guardians & Family
- Health
- Notes

Tabs أخرى لا يتم إضافتها إلا بعد التأكد من APIs حقيقية وآمنة.

## 7.4 قواعد Student 360

- URL tab state.
- Lazy loading لكل Tab.
- Selected Academic Year context.
- No raw UUIDs.
- Admission Number يظهر بدل internal ID.
- Permission-aware actions.
- كل Tab مستقل في Loading/Error/Forbidden.
- High-risk workflows تستخدم Modal / Drawer / Deep-link حسب الحاجة.

---

# 8. Student 360 Operational Actions

## Overview

Quick actions مثل Enroll in Year وAssign Section وMove Section وRecord Payment وLink Guardian، لكن التنفيذ الحقيقي يحدث داخل الـTab المسؤول.

## Personal Profile

يسمح فقط بتعديل بيانات الهوية والاتصال المدعومة Backend. لا يسمح بـGrade/Class/Academic Year change.

## Academic Enrollment

يسمح بعرض Enrollment history وإضافة الطالب لسنة جديدة واختيار Grade وترك Placement pending ومنع duplicate enrollment.

## Placement & Movement

يسمح بـAssign / Move / Remove / Capacity / Movement history.

## Attendance

يعرض التقارير ويعمل deep-link للعمليات التي تحتاج session/timetable context.

## Grades & Exams

يعرض summary/history ويعمل deep-link لعمليات Grade Entry / Exam Management.

## Fees & Account

تحول إلى Operational Finance Workspace.

## Guardians / Health / Notes

تستخدم APIs الموديولات الموجودة للربط والفصل وإضافة السجلات والملاحظات حسب الصلاحيات.

---

# 9. Student 360 Authenticated Smoke Test

تم تشغيل Smoke Test فعلي authenticated على:

```text
Frontend: http://localhost:3000
Backend:  http://localhost:8000/api/v1
Database: localhost:5432/smart_school_system
```

وتم اختبار Shell وOverview وProfile وEnrollment وPlacement وAttendance وGrades وFinance read state وGuardians وHealth وNotes وArabic RTL وEnglish LTR وDesktop/Tablet/Mobile وDatePicker.

أهم المشاكل التي تم اكتشافها وإصلاحها:

- Attendance كان يرسل 2000→2100 بينما Backend يسمح بـ180 يوم فقط، وتم ضبط النطاق.
- تم ترجمة statuses مثل Active/Open/Paid.
- تم إصلاح Currency formatting مثل `$54235 EGP` ليصبح Locale-aware.

---

# 10. Finance داخل Student 360

تم تحويل Tab الحسابات من Read-only إلى Operational Workspace.

العمليات الموجودة:

- Generate Invoice
- Record Payment
- Add Adjustment
- Waive / Discount
- Cancel Invoice
- View Ledger
- Open Full Finance Module

كلها تعتمد على APIs الحالية في `fees-finance`.

---

# 11. Finance Validation

تم تشديد Validation في Frontend وBackend.

## Invoice

- Fee Structure من نفس المدرسة.
- متوافق مع Academic Year.
- Term متوافق مع السنة.
- due date لا يسبق issue date.
- currency ليست user-entered.
- totals من Backend.
- منع Invalid lifecycle.

## Payment

- Eligible invoice.
- amount > 0.
- overpayment مرفوض.
- payment method valid.
- fully paid invoice لا تستقبل Payment.
- duplicate submission ممنوع.

## Adjustment

- amount positive.
- reason required.
- effective date من reusable DatePicker.
- Debit يزيد الرصيد.
- Credit يقلل الرصيد.

## Waiver

- amount > 0.
- لا يتجاوز remaining balance.
- reason required.
- eligible lifecycle only.

## Cancellation

- reason required.
- status يسمح.
- لا يتم حذف التاريخ المالي.

---

# 12. Isolated Finance Mutation Smoke Test

تم تنفيذ دورة حقيقية مع Fixture معزول على Development DB.

نجحت السيناريوهات:

- Invoice generation
- Partial payment
- Idempotency
- Overpayment rejection
- Full payment
- Waiver
- Debit adjustment
- Credit adjustment
- Invoice cancellation
- Payment reversal
- Tenant isolation
- Permissions

تم تنظيف Fixtures باستخدام cancellation / reversal / soft-delete بدون حذف بيانات Development العادية.

---

# 13. Phase 9A — Finance and Accounting Discovery

## 13.1 النتيجة العامة

النظام الحالي Billing-first وليس Full Accounting System بعد.

يوجد نظامان:

```text
Student Billing
General Ledger
```

لكنهم منفصلان حاليًا.

---

# 14. Student Billing الحالي

يشمل:

- Fee Structures
- Fee Invoices
- Fee Installments
- Fee Payments
- Payment Allocations
- Adjustments
- Payment Reversals
- Student Ledger
- Day Close
- Student Wallet
- Wallet Funding

---

# 15. General Ledger الحالي

يوجد Models وخدمات لـ:

- LedgerAccount
- LedgerJournal
- LedgerPosting
- Trial Balance
- Reconciliation
- Account Seeding
- Ledger Backfill

لكن المدارس التي تم فحصها لديها:

```text
Ledger Accounts = 0
Journals = 0
Postings = 0
```

وبالتالي لا توجد دورة GL فعلية مفعلة.

---

# 16. Ledger Posting Behavior

حاليًا Ledger Posting هو Best Effort:

```text
Invoice / Payment / Adjustment
→ يحاول إنشاء Journal
→ لو Ledger Accounts غير موجودة
→ Warning
→ Billing operation تستمر
```

وهذا يعني أن المدرسة يمكنها إصدار فواتير وتحصيل أموال بدون أن يدخل شيء إلى المحاسبة العامة.

---

# 17. GL Mapping الموجود في الكود

Account blueprint الحالي يتضمن أمثلة مثل:

```text
1100 Cash on Hand
1200 Cash in Bank
1300 Payment Gateway Clearing
1400 Student Receivables
2100 Wallet Liability
3100 Tuition Revenue
3200 Cafeteria Revenue
4100 Discounts/Waivers
4200 Refunds/Reversals
4300 Gateway Fees
5100 POS Clearing
5200 Wallet Clearing
```

Mappings الحالية:

```text
Invoice:
Dr Student Receivables
Cr Tuition Revenue

Cash Payment:
Dr Cash
Cr Student Receivables

Bank Payment:
Dr Bank
Cr Student Receivables

Card Payment:
Dr Gateway Clearing
Cr Student Receivables

Waiver:
Dr Discounts/Waivers
Cr Student Receivables

Debit Adjustment:
Dr Student Receivables
Cr Revenue
```

---

# 18. Invoice Lifecycle

الحالات:

```text
Open
Partial
Paid
Overdue
```

الإلغاء ليس Status واضحًا؛ يعتمد على flags مثل void/closed/locked.

المسار الطبيعي:

```text
Open → Partial → Paid
```

والـOverdue يتم إعادة حسابه حسب التاريخ.

---

# 19. Invoice Generation Gaps

تم اكتشاف:

- لا يوجد Request-level Idempotency.
- لا يوجد Duplicate Generation Policy واضحة.
- Enrollment ليس شرطًا حاليًا.
- academicYear / term nullable.
- لا يوجد Currency Snapshot واضح على معظم السجلات.
- لا يوجد Invoice Items model منفصل حاليًا.
- FeeStructure نفسه محدود.

---

# 20. Installments & Balance

يتم إنشاء أقساط مرتبطة بالفاتورة، لكن البيانات الحالية بها بعض الفواتير بدون Installments وبعض Payment Allocations تتجاوز Effective Payment Amount وبعض Balance mismatches.

الحساب الحالي يعتمد على:

```text
Base Invoice
+ Debit Adjustments
- Credit Adjustments
- Active Payments
```

Active Payment:

```text
Payment Amount - Reversed Amount
```

Student Ledger مشتق من Billing records، وليس من General Ledger.

---

# 21. Payment / Waiver / Adjustment / Reversal

## Payment

- school scoped.
- server-dated.
- school-scoped idempotency.
- allocation تلقائي أو صريح.
- partial/full payment.
- reversal.
- overpayment protection.

## Waiver

ليس Entity مستقلة، بل Credit Adjustment مع `auditMeta.action = INVOICE_WAIVE`.

## Adjustments

Debit يزيد المديونية، وCredit يقللها.

## Payment Reversal

لا يتم حذف Payment؛ يتم إنشاء FeePaymentReversal والاحتفاظ بالتاريخ وعكس allocations ومحاولة عكس Journal إن وجد.

---

# 22. Student Wallet

يوجد balance وtransactions وtop-up وdeduction وfreeze/unfreeze وrefund، لكن:

- لا يوجد Wallet Currency واضحة.
- Wallet منفصلة جزئيًا عن Invoice Billing.
- علاقة overpayment / invoice settlement بالـWallet تحتاج قرار.
- يوجد Schema Drift خاص بـ`WalletTransactions.reversalOfTransactionId`.

---

# 23. Currency Problem

تم اكتشاف تضارب:

```text
schools.currency = EGP
SchoolSettings.currency = SAR
FeeStructures = EGP
Service default = SAR
Ledger assumptions = EGP
Wallet assumptions = EGP
```

ومعظم الفواتير والمدفوعات لا تحفظ Currency Snapshot تاريخية.

هذه من أهم المشاكل المطلوب حلها قبل التوسع.

---

# 24. Financial Periods

لا يوجد FinancialPeriod model حقيقي.

الموجود فقط `FeeDayCloseSnapshots`، وهذا لا يعوض Open/Closed/Locked periods أو Year-end closing أو Backdated posting validation.

---

# 25. Historical Finance Reporting

بعض Finance Reports تستخدم:

```text
Students.gradeLevelId
Students.classId
```

وهي Current Summary فقط، وبالتالي قد تنسب Invoice تاريخية إلى الفصل الحالي للطالب بعد انتقاله.

يجب لاحقًا الاعتماد على Academic Context التاريخي.

---

# 26. Data Integrity Findings

## Al Mostaqbal

```text
68 balance mismatches
23 allocation overages
```

## Mediterranean

```text
59 balance mismatches
22 allocation overages
```

## Nile Buds

```text
30 balance mismatches
9 invoices without installments
2 payments without allocations
8 allocation overages
```

النقاط الجيدة:

- no cross-school mismatches.
- no negative balances.
- no paid-over-total.
- no duplicate payment idempotency keys.

لا يتم إصلاح أي Data قبل Classification ودراسة Root Cause.

---

# 27. Test Infrastructure

Backend baseline:

```text
59 suites passed
317 tests passed
```

لكن توجد 5 Integration Suites قديمة تفشل في Module Loading بسبب imports Legacy محذوفة.

المشكلة في Test Infrastructure وليست سببًا لإعادة Legacy Runtime Code.

---

# 28. القرارات المطلوبة الآن

## 28.1 Finance Mode

الاقتراح الأفضل:

```text
Billing Only
Full Accounting
```

### Billing Only

- invoices/payments تعمل.
- العملية تظهر بوضوح أنها Unposted.
- يمكن Posting لاحقًا.
- لا ندّعي أن General Accounting مكتملة.

### Full Accounting

- Ledger Accounts mandatory.
- كل mutation لها Journal.
- Journal failure يمنع العملية أو يدخل Queue واضحة حسب policy.
- لا يوجد silent success.

---

# 29. Currency Ownership

يجب تحديد Source واحد:

```text
School Finance Currency
```

ثم Snapshot على Fee Structure وInvoice وPayment وAdjustment وWallet وLedger/Journal.

---

# 30. Financial Periods

يجب إضافة دورة واضحة:

```text
Open
Closed
Locked
```

مع قواعد للتاريخ والـposting.

---

# 31. Invoice Idempotency & Duplicate Policy

يجب إضافة:

- Request-level idempotency.
- duplicate generation guard.
- business duplicate policy.
- academic context.
- currency snapshot.
- concurrency protection.

---

# 32. Data Reconciliation

لا يتم Repair مباشر.

الطريقة المعتمدة:

```text
Read-only Classification
→ Dry Run
→ Root Cause
→ Approved Repair Plan
→ Transactional Repair
→ Verification
```

---

# 33. Schema Drift

يجب حل الفروقات بين Prisma والـDB، خصوصًا:

```text
WalletTransactions.reversalOfTransactionId
```

قبل الاعتماد على Wallet/Reversal في Production.

---

# 34. المراحل القادمة المقترحة

## Phase 9B — Finance Mode and Ledger Readiness

- تثبيت Billing Only / Full Accounting.
- Ledger readiness rules.
- GL account provisioning.
- missing-account behavior.
- posting status.
- unposted queue / retry إن لزم.

## Phase 9C — Currency Ownership and Historical Snapshots

- تحديد العملة الرسمية.
- Currency Snapshot.
- منع mismatch.
- معالجة historical records strategy.

## Phase 9D — Financial Periods and Posting Enforcement

- FinancialPeriod model.
- Open / Closed / Locked.
- backdated/future rules.
- posting enforcement.

## Phase 9E — Invoice Idempotency and Duplicate Policy

- idempotency.
- duplicate invoice rules.
- concurrency.
- enrollment / academic context policy.

## Phase 9F — Data Reconciliation and Schema Drift

- تصنيف mismatches.
- Dry-run repair.
- wallet schema drift.
- safe backfill.

## Phase 9G — Concurrency and Accounting Integration Tests

- real PostgreSQL payment races.
- invoice generation races.
- waiver/payment races.
- journal atomicity.
- reconciliation.

## Phase 9H — Historical Finance Reporting Corrections

- وقف الاعتماد على Current Student Class/Grade في historical finance reports.
- استخدام academic snapshots.
- reconciliation between billing reports and GL reports.

---

# 35. الأولوية الحالية

لا نضيف Features مالية جديدة قبل إغلاق أساسيات:

```text
1. Finance Mode
2. Currency
3. Financial Periods
4. Invoice Idempotency
5. Data Integrity
6. GL Readiness
```

لأن إضافة Features فوق هذه الفجوات ستضاعف صعوبة الإصلاح لاحقًا.

---

# 36. الحالة الحالية باختصار

## Student / Academic

```text
Student creation: consolidated
Enrollment: separated
Placement: canonical and safe
Movement history: implemented
Capacity concurrency: proven
Student 360: operational baseline
```

## Finance

```text
Billing: operational
Invoice/payment/waiver/adjustment/reversal: tested
Student Ledger: operational
General Ledger primitives: exist
GL setup: not configured
Currency ownership: inconsistent
Financial periods: missing
Data integrity: mismatches exist
Historical finance reporting: needs correction
```

---

# 37. مراجع Finance الأساسية

من الآن أي مهمة Finance يجب أن تبدأ من هذه الوثائق:

- `docs/audits/finance-accounting-current-state.md`
- `docs/product/finance-accounting-business-model.md`
- `docs/architecture/finance-accounting-data-flow.md`
- `docs/architecture/finance-ledger-posting.md`
- `docs/decisions/finance-mode-and-ledger-readiness.md`
- `docs/business-flows/student-billing-lifecycle.md`
- `docs/business-flows/payment-waiver-adjustment-reversal.md`
- `docs/audits/finance-data-integrity.md`
- `docs/audits/finance-test-infrastructure.md`

ولا يتم إعادة Discovery كامل إلا إذا ظهرت معلومات جديدة أو تغير نفس الجزء.

---

# 38. Next Recommended Action

الخطوة التالية:

```text
Phase 9B — Finance Mode and Ledger Readiness
```

وقبل التنفيذ يجب تثبيت قرار Product:

```text
هل المدرسة يمكن أن تستخدم Billing بدون General Ledger؟
```

الاقتراح الحالي:

```text
Yes — through explicit Billing Only mode.
```

ومع Full Accounting:

```text
GL setup becomes mandatory.
```

بعد تثبيت هذا القرار نبدأ التنفيذ بطريقة آمنة ومنظمة.
