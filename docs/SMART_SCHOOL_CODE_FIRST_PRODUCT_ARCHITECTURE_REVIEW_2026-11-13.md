# Smart School Management System — Code-First Product, UX & Architecture Review

**المستودع:** `ahmedAbdelal96/school-system-v1` (Private)  
**تاريخ الفحص:** 13 نوفمبر 2026  
**الفرع:** `main`  
**Commit:** `1fd1e0efd653248463906584bcf2a045a94ab142`  
**منهج العمل:** مراجعة الكود الفعلي المرفوع على GitHub؛ لم تُستخدم ملفات التوثيق كمصدر لإثبات اكتمال الوظائف.  
**حالة التقرير:** مراجعة هندسية ومنتجية ثابتة **Static Code Review**؛ ليست شهادة اختبار تشغيلية ولا تدقيق اختراق مكتملًا.

---

## الملخص التنفيذي

هذا المشروع ليس مجرد SIS لتسجيل الطلاب؛ بل منصة مدرسية متعددة المجالات تشمل دورة حياة الطالب، الدراسة والتقييم، الحضور، النقل وNFC، التواصل والشكاوى، الخدمات، الرسوم الدراسية والمحافظ، ودفتر أستاذ محاسبي وتقارير الإدارة. عمق ترابط هذه الوحدات هو فرصة المنتج الأقوى. في المقابل، كبر قاعدة الكود وسطح الصلاحيات يجعل جودة التكامل ومصدر الحقيقة وأمان البيانات أهم من إضافة مزيد من الشاشات الآن.

**الحكم:** يوجد Product Foundation كبير ومكوّنات تشغيلية غنية، لكنه **ليس قابلًا للحكم عليه كـ Production Ready** من الكود وحده، كما أن النسخة الموجودة على GitHub بها عائق ظاهر في تتبع مصدر Backend أساسي. الأولوية الأولى ليست إعادة كتابة النظام ولا الانتقال إلى Microservices؛ بل إصلاح نسخة البناء، وتأكيد صلاحيات الأدوار لكل عملية، ثم توحيد دورة البيانات وتشغيل اختبارات E2E فعلية، قبل الاستثمار في مزيد من الوظائف.

**النتائج الأعلى أهمية:**
1. **P0 — فشل بناء متوقع من المستودع:** القاعدة `**/uploads/` في `.gitignore` أخفت مجلد كود `src/modules/operations/uploads/`، بينما تستورده Modules عديدة. الملف `uploads.module.ts` غائب من Snapshot الـ GitHub.
2. **P0 للتحقق الأمني / P1 للعلاج:** المصادقة JWT **عالمية فعلًا عبر AuthModule**. ولكن 12 من 15 Route في `StudentsController` بلا قيود Roles/Permissions صريحة؛ Global RoleGuard يسمح بالمرور عند غيابها، بينما SchoolScope يثبت المدرسة لا أهلية المستخدم لتعديل الطالب. يجب تجربة Teacher/Student/Parent cross-role وIDOR فورًا.
3. **P0/P1 — بوابة الدفع قد تُرفض قبل معالجة Webhook:** `FeesFinanceController` محمي بـ `@Auth` على مستوى الـ Class بأدوار إلزامية، بينما `POST /fees-finance/webhooks/digital-tuition` محدد `@Public` فقط؛ `JwtAuthGuard` يحترم Public لكن `RoleGuard` لا يتحقق من `@Public` ويرث أدوار الـ Class، فيرفض الطلب بلا مستخدم. هذا تعارض مباشر في الـ metadata يحتاج Integration Test وإصلاحًا قبل الدفع الفعلي.
4. **P1 — حماية ملفات:** `main.ts` يعرض `/uploads/` كـ static assets؛ النموذج يدعم مستويات `Private`؛ يلزم التأكد من ألا يمكن تحميل ملفات حساسة بالرابط المباشر بلا Authorization.
5. **P1 — نقطة ضعف جلسات الويب:** Access Token مخزن في Cookie غير HttpOnly ومقروء من JavaScript لإضافته إلى Axios؛ يخالف تعليقات المصدر التي تصفه بأنه HTTP-only.
6. **P1 — تزامن الجدول:** فحص تعارض الحصص يتم قبل Transaction الإضافة، ولا يوجد قيد DB مؤكد يمنع تداخل الفترات؛ سباق الطلبات المتزامنة محتمل.
7. **P1 — جودة التسليم:** ملف CI داخل `nestjs-school-api-v1/.github/workflows/test.yml` بدل مجلد `.github/workflows/` في جذر GitHub؛ خطوات lint/coverage/security تسمح بالخطأ (`continue-on-error`).
8. **P1 — وظائف حسب الدور:** Admin/Teacher أفضل اكتمالًا من واجهات Accountant/Librarian/HR وغيرهم؛ توجد قوائم وروابط لا تقابلها صفحات معتمدة ومسار Redirect لبعض الأدوار قد يدور على نفسه.
9. **P2 — الاستدامة:** خدمات مالية ضخمة (FeesFinanceService ~142KB وLedgerService ~119KB) وإشارات لعمليات N+1 ومصادر بيانات متوازية تستلزم تفكيكًا تدريجيًا محكومًا بالاختبارات.

## 1. نطاق المراجعة وأرقامها

| المؤشر | الرصد |
|---|---:|
| ملفات المستودع | 2,903 |
| Backend Controllers | 76 ملف Controller |
| ملفات Backend Modules | 63 ملف `*.module.ts` |
| صفحات Next.js داخل `[locale]` | 204 صفحة |
| Prisma Models | 134 |
| Prisma Enums | 81 |
| Models تحتوي صراحة على `schoolId` | 123 من 134 |
| `@@index` في Prisma Schema | 304 |
| `@@unique` في Prisma Schema | 66 |
| ملفات SQL Migration | 47 |
| ملفات اختبارات TypeScript `*.spec.ts` و `*.e2e-spec.ts` | 98 (81 تحت Backend src، و17 تحت Backend test) |

هذه **أرقام هيكلية** وليست نسبًا لإكمال الموديولات أو نجاح الاختبارات. لم يتم تشغيل PostgreSQL/Redis أو Test Suite أو الواجهة؛ ولم تُفحص البيئة الإنتاجية، إعداداتها، الأسرار، البيانات الحقيقية أو أداء قاعدة فعلية. بعض ملفات المكتبة أو generated bundles ليست مصدرًا لإثبات جودة الكود.

## 2. التقييم المنتجّي — ما المشكلة التي يحلها النظام؟

**القيمة الأساسية:** إدارة يوم دراسي كامل بمصدر بيانات متصل: إدارة المدرسة تصنع العام والفصول والجداول؛ المعلم يعلم ويسجل الحضور والتقييم؛ الطالب يستلم أعماله ونتائجه؛ ولي الأمر يتابع ويتدخل ويدفع؛ العمليات المدرسية توفر الحافلات والخدمات وتربط الحوادث بأصحابها؛ المدير يتلقى إشارات تستحق اتخاذ قرار.

البديل الأضعف هو 10 أدوات لا تتكلم معًا: سجل طلاب، Excel جداول، تطبيق حضور، محفظة، منصة واجبات، حسابات مالية منفصلة. المشروع لديه فرصة لاستبدال هذا التجزؤ **لو حقق اعتمادًا يوميًا** ولم يضاعف إدخال البيانات أو يربك الأدوار.

### مبادئ Product التي أوصي بتحويلها إلى قواعد قبول
- **الوظيفة قبل القائمة:** لا نُظهر Role Menu item إلا لو الصفحة والـ API والصلاحيات والـ Empty/Error states تعمل.
- **معلومة واحدة تُكتب مرة:** التسكين، الحضور، الرسوم والدفعات يكون لكل منها مصدر حقيقة محدد، والباقي projections أو read models موثقة.
- **تجربة حسب الوظيفة لا حسب الموديول:** المدرس يبدأ بـ «حصصي اليوم»، والولي بـ «أبنائي وما يتطلب تدخلي»، والمسؤول بـ «ما الذي يحتاج قرارًا؟».
- **كل رقم قابل للتفسير:** أي تنبيه مخاطر أو KPI يوضح المدخلات والنطاق والفترة وآخر تحديث، مع انتقال مباشر للإجراء.
- **التوسع الآمن:** أي إجراء يؤثر على طالب أو أموال يجب أن يمر بعزل المدرسة، صلاحية الدور، Ownership، Transaction، Idempotency وأثر تدقيقي بحسب الحالة.

## 3. خريطة المجالات: وجود بالكود ≠ اكتمال المنتج

**مقياس الحالة:** «مسار ظاهر» = Backend API + خدمات أو Pages/Features موجودة في Snapshot؛ «متفاوت» = مجال له تنفيذ في بعض الطبقات لكن وصول الأدوار أو تكامله لم يثبت؛ «Schema فقط/جزئي» = لا يثبت جاهزية منتج كامل. لا توجد علامة «Production Verified» في هذه الدراسة.

| المجال | ما رُصد فعليًا | مستوى الثقة |
|---|---|---|
| الهوية والمدارس | Schools/Users/Roles/Permissions، JWT Sessions، Persona، MFA structure، SchoolScope | مسار Backend واضح؛ صلاحيات التفاصيل تحتاج QA |
| القبول | StudentAdmission، كشف تكرار، ربط حساب/Guardian، admission status، Wizard واجهة | Backend + Frontend واضح |
| التسكين | Year enrollment، Class capacity، assign/move/remove/bulk assign، history | Backend + Frontend واضح؛ مخاطر تزامن/قوائم |
| الطلاب 360 | Profile, Guardians, Enrollment, Attendance, Exams, Fees, Health, Notes, Timeline وRisk Radar | UI واسع وRead Services فعلية؛ صلاحيات خصوصية حاسمة |
| السنوات والمراحل والمواد والفصول | AcademicYears/Terms/GradeLevels/Subjects/Classes/TeacherSubjects/ClassSubjects | مسار واضح |
| الجداول | Class/Teacher/Room، check-conflicts، free slots، substitutions، clone، workload | مسار واضح مع فجوة سباق الكتابة |
| الحضور | CheckIn/CheckOut, Bulk, Realtime Gateway، NFC، ClassAttendance | تنفيذ واسع؛ مصدر الحقيقة بحاجة تثبيت |
| الواجبات/الاختبارات/الدرجات | HomeworkSubmissions، تصحيح فردي/جماعي، Exams results، GradingScale، Transcripts | مسارات متعددة للأدوار |
| الأنشطة | CRUD, supervisors, registrations, attendance, feedback, metrics | مسار API واضح وواجهة Admin |
| أولياء الأمور | Children overview/grades/attendance/bus/finance، اختيار ابن، تنبيهات | Backend+UI واضح |
| الرسوم المالية | FeeStructures/Invoices/Installments/Payments/Adjustments/DayClose، payment plans | مسارات كثيفة جدًا |
| المحاسبة | Chart of Accounts، Journal/Postings، Periods، TrialBalance، P&L، BalanceSheet، reconciliation | Backend + Admin UI واضح؛ صحة الأرقام تحتاج اختبارات DB |
| المحفظة والكافتيريا | WalletTransactions/TopUps، Paymob hooks، NFC POS، Refund | مسارات حقيقية، تحتاج E2E مالي |
| النقل | Buses/Routes/Student Bus Routes/Trips/Tracking/Attendance | Backend واضح؛ Driver UX ليس مكتملًا كمساحة دور متكاملة |
| المكتبة | Books/Borrow/Renew/Return/Overdue/Reports | Backend+Admin UI؛ Librarian workspace ناقص |
| الملفات الطبية | Medical records/emergency/reports | مسارات API+UI؛ Privacy barrier ذات أهمية عالية |
| التواصل | Announcements/Events/Messaging/Notifications | مسارات واضحة؛ delivery/retry والتحكم في الجمهور يحتاج إثبات |
| الشكاوى والطلبات | Complaints status history/internal notes وOperationalRequests | مسار Backend+UI لبعض الأدوار |
| الشركاء | Partners/Offers/Redemptions/Settlements/Self Service | Backend+واجهة قوية نسبيًا |
| الإدارة الذكية | Executive dashboard/read models/interventions/intelligence | قواعد وإحصاءات فعلية، وليس دليلًا على ML/LLM |
| HR شامل | Salaries, Leaves, TeacherEvaluations كـ Models وبعض طلبات موظفين | لا يوجد دليل كافٍ على Module HR متكامل CRUD/payroll/workflows |
| اشتراكات SaaS تجارية | `SchoolModule` تفعيل مدرسي ووحدات | لا يكفي لإثبات Billing/Entitlements/Plans كامل |
| إدارة الملفات | Frontend upload UI وStorageService محلي | Backend uploads source مفقود من GitHub Snapshot |

## 4. تحليل العمليات الأساسية بالتتابع

### 4.1 إعداد المدرسة والعام الدراسي
- Backend يمتلك Schools, SchoolSetup, AcademicYears, AcademicTerms, GradeLevels, Classes, Subjects, Assignments.
- تجربة الإدارة يجب أن تتسلسل: تعريف المدرسة → السنة والتيرم → المراحل → الفصول والسعة → المواد → توزيع معلمين → إعداد الجداول → فتح تسجيل الطلاب.
- **فجوة UX محتملة:** عرض كل الإعدادات دفعة واحدة يخلق حيرة عند مدرسة جديدة؛ نحتاج Setup Checklist يبين «جاهز» و«يتطلب إجراء» وينقل للشاشة المطلوبة.
- **قاعدة قبول:** لا يُسمح بالبدء التشغيلي لعملية تعتمد على سنة/تيرم أو تعيين فصل غير صالح؛ الرسالة تعرض السبب والإجراء التصحيحي.

### 4.2 قبول طالب
- `StudentAdmissionService.checkDuplicates()` يفحص البريد والهوية ورقم القيد؛ `create()` يتحقق من ارتباط السنة/المرحلة/الفصل والمدرسة ومن سعة الفصل، ثم Transaction تُنشئ User وStudent وWallet وغيرها؛ `admissionKey` يتيح Idempotency بحالة إعادة المحاولة.
- واجهة القبول Wizard من 4 خطوات: Profile/Guardian/Placement/Review، مع modes `profile_only`, `enroll_later`, `enroll_now`.
- **قوة:** فصل الهوية عن السجل الأكاديمي، مع حالة قبول مرنة وتدفقات Guardian.
- **مخاطر:** اكتشاف التكرار قبل الـ Transaction لا يغني عن فهارس/قيود DB نهائية ومراجعة رسائل أخطاء السباق؛ كلمة المرور الابتدائية تُنشأ عشوائيًا، فلازم مسار دعوة/تنشيط موحد وآمن للمستخدم بدل حساب غير قابل للدخول عمليًا.
- **UX:** إظهار اسم ولي الأمر الحالي أو إتاحة إنشاء جديد في نفس التدفق، وتلخيص القرار النهائي قبل الحفظ، وزر آمن لإعادة المحاولة بدون إنشاء طالب آخر.

### 4.3 التسكين ونقل الطلاب
- `StudentAcademicYears` هو سجل السنة/المرحلة/الفصل، و`StudentPlacementHistory` يحفظ الحركة والسبب والتاريخ والمستخدم.
- `assign`/`move`/`bulkAssign` تستخدم Transaction وقفل فصل `FOR UPDATE` وفحص سعة؛ نقطة معمارية جيدة.
- `getPending()` يعيد `findMany()` دون pagination؛ و`getClasses()` يستخدم `Promise.all` لعد إشغال كل فصل، ما ينتج عدد استعلامات يتناسب مع عدد الفصول.
- `enroll()` يفحص السعة ثم ينشئ enrollment خارج Transaction مشتركة مع الفحص؛ يلزم مراجعة السباق.
- `Students.classId` و`Students.gradeLevelId` يتعايشان مع `StudentAcademicYears`؛ حددوا أيهما المرجع للحالة الحالية، وكيف يتم تحديث النسخة الأخرى ذرّيًا.
- **Acceptance:** نقل جماعي في ضغط متزامن لا يتجاوز سعة فصل ولا يُسكن طالبًا مرتين؛ سجلات التاريخ غير قابلة للتعديل الصامت.

### 4.4 الحصص والجداول
- خدمة `TimetableConflictService` تتعرف على تعارض **فصل/مدرس/قاعة** مع حساب تداخل الوقت؛ `TimetableService` فيها CRUD وBulk/Clone/Substitution/Revert؛ وRead/Stats خدمات مفصولة.
- **مخاطرة Concurrent Writes:** التحقق من التعارض يتم قبل بداية Transaction الإضافة. استعلامان متزامنان يمكن أن يجتازا الفحص معًا. لا يظهر في Prisma Schema قيد Exclusion للفترات المتداخلة.
- **مخاطرة Business Rule:** فترة اليوم الثابتة 06:00–22:00 وأيام الأسبوع السبعة لا تعكس تلقائيًا أيام عمل/فسح/دوامات كل مدرسة.
- **Product roadmap:** أنماط حصص وفسح وفترات يمكن إعدادها؛ «عرض قبل النشر» لجدول كامل؛ كشف تعارضات/بدائل؛ نشر نسخة مجدولة للطلاب والمعلمين مع Audit وتاريخ تشغيل.
- **Acceptance:** تحت 20 طلبًا متزامنًا لنفس مدرس/قاعة/وقت تنجح واحدة فقط؛ بقية الطلبات ترجع 409 مع سبب قابل للفهم.

### 4.5 حضور اليوم مقابل حضور الحصة
- `Attendance` يحتفظ بأحداث CheckIn/CheckOut مع `sessionId` ومصدر device و`contextType` (DAILY_MOVEMENT / CLASS_SESSION) و`timetableId`، ويوجد أيضًا `ClassAttendance`.
- **سؤال تصميم بيانات حاسم:** هل `ClassAttendance` Legacy Projection من `Attendance`، أم المصدر الأساسي لحضور الحصص؟ ازدواجية الكتابة تعرض تقارير الإدارة والأسرة لأرقام مختلفة.
- **Acceptance:** حصر جميع Writers/Readers، اعتماد ownership لكل نوع حدث، واختبار تكرار NFC وlate events وعدم تسجيل طالب في رحلة أو حصة خاطئة.

### 4.6 امتحانات وواجبات ودرجات
- Endpoints Exams تشمل creation/edit للمدير والمعلم، نتائج فردية وجماعية، Statistics وUpcoming. Homework تشمل teacher self flows، submissions، grading، bulk grade، Grade revisions. درجات تشمل approval/reject/lock/unlock/transcript.
- **تصميم منتج:** المعلم يحتاج «عمل اليوم»: درّس الحصة → سجّل حضور الفصل → أدخل التقييم أو الواجب → اعرف المتأخر في التصحيح. لا تتركه يتنقل بين وحدات منعزلة.
- **Acceptance:** حق المعلم مرتبط فعلًا بالفصول والمواد المسندة إليه؛ الطالب يرى تقييماته المعلنة فقط وفق حالة النشر؛ الولي يرى أبناءه المرتبطين فقط.

### 4.7 رسوم ومدفوعات ومحاسبة
- Financial domain يحوي FeesFinanceService كبيرة مع structures, plans, discounts/waivers, invoices, installments, payments, reversal/reallocation, day close and audience payment intents.
- LedgerService يدعم accounts, financial periods, manual journals, opening balances, P&L, balance sheet, trial balance, reconciliation/backfill.
- توجد Database idempotency constraints مثل `FeePayments(schoolId,idempotencyKey)`, `LedgerJournal(schoolId,sourceType,sourceId,sourceEventType)`، ومحافظ WalletTransactions(idempotency).
- توجد WalletFunding Paymob webhook signature checks وDigitalTuitionCheckoutService.
- **القواعد غير القابلة للتنازل:** لا تسجيل دفعة بلا Transaction+idempotency، لا تكرار قيد لنفس الحدث، لا عكس يؤثر على فترة مغلقة دون سياسة صريحة، لا اعتماد على frontend confirmation دون Webhook server-side.
- **عائق للصيانة:** التمركز في خدمتين ضخمتين؛ قسّمهما تدريجيًا إلى InvoiceLifecycle, PaymentAllocation, Reversal, DayClose, Posting, PeriodManagement, Reporting بعد تثبيت acceptance tests؛ لا تعيد كتابة المحاسبة من الصفر.
- **Acceptance:** حالات duplicate webhook، callbacks reversed order، نجاح gateway وفشل التسجيل، رد الأموال، reconciliation، double-post وتعدّد العملة تمر مع بيانات قاعدة حقيقية.

### 4.8 محفظة/NFC/كافتيريا
- Wallet + WalletFunding + GatewayTransactions + GatewayWebhookLogs + NFC cards lifecycle + Cafeteria orders/refund.
- قوة المنتج: استخدام بطاقة الطالب للدخول والمشتريات، مع صلاحيات الأسرة وحدود الاستخدام.
- **Boundary مهم:** محفظة الطالب التزام مالي على المدرسة، وحركة الكافتيريا تبقى Ledger event له مسؤولية مالية واضحة. لا تعتمد على Balance cache بدل ledger.
- **Acceptance:** شراءان متزامنان لا يسحبان الرصيد مرتين؛ عدم تكرار خصم NFC، واحترام بطاقة مفقودة أو معطلة، وإرجاع المبلغ مرة واحدة.

### 4.9 النقل المدرسي
- Backend يحوي إدارة المركبات، المسارات، المشرفين، سكن الطلاب على خطوط، رحلة تبدأ/تنتهي، locations/events وحضور على الحافلة.
- **Product gap:** صفحة Driver trip لا تعني اكتمال Workspace السائق. يلزم وضوح «من صعد، من نزل، مَن مازال على الحافلة، آخر تسجيل، عدم وجود إنترنت، حالات الطوارئ».
- **Acceptance:** السائق لا يصل لبيانات طبية أو مالية غير مصرح بها، ولا يمكنه تسجيل Student غير معيّن بالرحلة، وتوجد آلية تسوية أحداث offline.

### 4.10 منصة الأسرة
- ParentDashboard API له ChildrenOverview, grades, ranking, attendance, bus attendance, fee summaries/invoices/payments/ledger.
- ParentContext يختار ابنًا ويحفظ `selected-child-id` محليًا؛ مناسب لتعدد الأبناء، لكن يجب إعادة التحقق من أن الابن مرتبط بالولي في كل Backend request.
- **UX:** لوحة الأسرة تعرض «ماذا حدث؟ وما المطلوب مني؟» بدل 20 رقمًا، مع تجميع إشعارات الغياب، الواجبات، الأنشطة والمبالغ المستحقة.

### 4.11 Executive Intelligence
- `DashboardPage` يعرض DailyExecutiveBrief, RiskCenter, ManagementIntelligence, StatsOverview, Financial/Academic KPIs, Calendar and OperationalTelemetry.
- `StudentIntelligenceService` يجمع Academic/Attendance/Finance/Medical/Behavior/Siblings وtimeline، مع role-based masking وcache.
- `InterventionEngineService` يصنع intervention tasks من signals، و`OperationalIntelligenceService` يجمع المدرسة والبيانات المجالية.
- **تصنيف دقيق:** هذا ذكاء تشغيلي قائم على قواعد وتحليل وتجميع بيانات؛ **ليس دليلًا على AI/LLM مثبت**. لا ينبغي تسويقه بوصفه نظام AI تنبؤي دون نماذج أو تقييم فعلي.
- **UX:** كل alert يحتاج Source, Severity, Why, owner, due date, action and outcome. لا تختبئ تعقيدات القواعد وراء مؤشر أحمر لا يفهمه المستخدم.

## 5. تقييم المعمارية

```text
[Next.js 16 / React 19]
    |-- Next app routes / role shells / AR-EN RTL-LTR
    |-- Feature UI / React Query / Form & Table components
    |-- Server Actions + API clients / session cookies
                 |
                 v
[NestJS 11 API — Modular Monolith]
    |-- AuthModule global JWT/Role/Persona/Permission/SchoolScope Guards
    |-- Academic, People, Engagement, Operations, Platform modules
    |-- Interceptors, ValidationPipe, DTOs, audit/logging
                 |
        +--------+-------------+
        |                      |
    [Prisma/PostgreSQL]     [Redis / Queues / Cache / Socket.IO]
        |
    [134 Models; Outbox; Idempotency; financial ledger]
```

**التقييم:** Modular Monolith هنا الاختيار الأقرب للصواب، لأن المعاملات الأكاديمية والمالية والأسرية عميقة الترابط. ليست الأولوية تفكيكها إلى Microservices؛ الأولوية Modular Boundaries وعقود API واختبارات Isolation. مرجع التحسين: `modules/` + Context services + DTOs + Prisma.

**نقاط إيجابية بالتصميم:** Domain grouping، Service/Query/Repository في عدة موديولات، DTO validation، idempotency/outbox schema، tests واسعة في Backend، tenant context، تنفيذ قواعد الفصل والجدول، dashboards read models.

**نقاط ينبغي إعادة تصميمها:**
- وجود `PrismaService` بمركزيّة كبيرة تعتمد على dynamic Prisma extension؛ يجب إثبات التغطية في `$transaction`، والعلاقات nested، و`$queryRaw`, وكل الموديلات المستثناة، وعدم اعتبارها معادلًا تلقائيًا لـ DB Row Level Security.
- `Users`, `SchoolModule`, `Uploads` مستثناة من tenant extension؛ قد يكون مقصودًا لكن يتطلب سجلًا رسميًا للأسباب واختبارات منع Cross-school access.
- ضخامة Classes المالية والتحليلات تضعف عزل المسؤوليات وصيانة الإصلاحات.
- تعدد واجهات وأسماء API Clients (`api-client`, `http-client`, `api/config`, hooks) يرفع خطر drift، كما تظهر بقايا أسماء Domains قديمة مثل `salonName` و`/tenants`.
- اعتماد `schoolId` في DTO/HTTP inputs ينبغي عدم اعتباره مصدرًا موثوقًا؛ مصدر الحقيقة هو سياق المستخدم والقيم المفروضة بالـ Backend.
- Business Events مالية وتشغيلية يجب أن تظل idempotent transactionally وتتوافق مع Outbox/Inbox policy.

## 6. تدقيق المصادقة والتفويض وخصوصية البيانات

### الحقيقة التي يجب البدء بها
`AuthModule` يعرّف **GLOBAL** `APP_GUARD` لكل من JWT, Role, Persona, Permission, SchoolScope. لذلك **لا يصح وصف Student endpoints بأنها anonymous** اعتمادًا على غياب `@Auth` في `AppModule` وحده. هذا التصحيح مهم.

### A. Authorize action, not merely authenticate session — P0 investigation
- `StudentsController` 15 HTTP endpoints؛ ثلاثة مسارات للدفع لديها `@Auth` على مستوى method؛ مسارات القائمة والتعديل والحذف وbulk والطالب 360 بلا قيود roles/permissions مصرح بها في Controller.
- `RoleGuard` يسمح بالمرور إذا requiredRoles فارغة، و`SchoolScopeGuard` يعزل مدرسة المستخدم لكنه لا يغني عن التحقق من وظيفة/ملكية السجل.
- `UsersController` كذلك يحتوي على endpoints `/users/:id` و`/users/:id/stats` و`/users/me/profile` بلا `@Auth` مخصص؛ وعزل `Users` مستثنى من الـ Prisma tenant extension، فيجب مراجعة service ownership بدقة.
- **الإجراء:** inventory لكل Endpoint: public/authenticated/allowed roles/permissions/record scope، ثم tests 401/403/404 لكل Actor غير مسموح، لا الاكتفاء بحظر أزرار الواجهة.

### B. Public payment webhook versus class-level roles — P0/P1
- `FeesFinanceController` لديه `@Auth({ roles: [...], requireSchoolAccess: true })` على مستوى الـ Class.
- `processGatewayWebhook()` يحمل `@Public()` لكن دون override لـ `auth:roles`. `JwtAuthGuard` يحترم `@Public` ويتجاوز التحقق من JWT، بينما `RoleGuard` لا يفحص public flag، ويحصل على required roles من الـ Class باستخدام `getAllAndOverride`; وعند غياب `request.user` يرمي `ForbiddenException`.
- **الاستنتاج من الكود:** استدعاء Gateway-to-Server دون JWT يبدو أنه سيُرفض 403 **قبل** وصول HMAC signature verification إلى الـ Service. لم يتم تشغيل طلب فعلي حتى الآن.
- **الإجراء:** إصلاح سياسة Public unified في جميع Guards بشكل مركزي ومنضبط، أو override صريح آمن لهذا المسار، ثم Integration Test يحاكي gateway callback صالحًا وآخر بتوقيع غير صالح، وتكرار callback؛ لا ينبغي أن يكون `@Public` وحده كافيًا لتجاوز فحص HMAC داخل الـ Service.

### C. JWT accessible to JavaScript — P1
- `setAuthCookies()` يخزن access token عبر `PUBLIC_COOKIE_OPTIONS`, not HttpOnly، و`api-client.ts` يقرأ `school_access_token` عبر `document.cookie` لإرسال Bearer.
- Refresh Token HttpOnly، لكن Access Token ذاته قابل للاستخراج إذا حدث XSS. تعليقات «الـ tokens لا تمر عبر Client» غير دقيقة مع هذا التنفيذ.
- **الإجراء:** تقييم نقل auth إلى same-origin BFF / server proxy مع HttpOnly Secure SameSite cookies؛ اجعل frontend لا يحتاج Bearer JS، مع CSRF / origin safeguards وsession rotation.

### D. Client route trust — P1/P2
- `proxy.ts` يستخرج role من Cookie عام أو payload JWT بدون تحقق cryptographic داخل Proxy. مناسب لتوجيه شكلي فقط، **ليس مصدر تفويض أمني**.
- بعض roles تتحول إلى `/{locale}/dashboard` والمسار نفسه يعيدها إلى نفس الوجهة. ينبغي إصلاح حلقات redirect، وتوحيد role-to-home mapping بناءً على صفحات موجودة فعلًا.

### E. Files and student sensitive data — P1
- `main.ts` يعرض `/uploads` مباشرة كـ static assets.
- توجد بيانات حساسة عن طالب/أسرة/ملف طبي/شكوى/دفع. إذا خزنت ملفات Private تحت نفس المسار العام، قد تصبح متاحة لمن يعرف URL. لا توجد أدلة كافية للحسم دون Backend uploads المفقود.
- **الإجراء:** public files فقط في static public bucket؛ الملفات الحساسة خلف authenticated download route يراجع scope/ownership ويستخدم signed expiring links حسب النمط. Audit للتحميل والمشاركة، وتشفير/سياسات retention عند الحاجة.

### F. Payment and personally identifiable information — P1
- Portal المعلم، الطالب والولي يجب أن لا يرى رقم الهوية/الملف الطبي/تقرير نفسي أو مالي إلا حسب purpose والحد الأدنى للبيانات.
- اختبارات privacy role-masking على Student 360 وExecutive Dashboard، وعلى exports وnotifications وليس UI فقط.

## 7. UX / Product Design — مراجعة حسب الشخصية

| الشخصية | العمل اليومي الحقيقي | ما ينبغي أن يبدأ به الـ Home | وضع الكود الظاهر |
|---|---|---|---|
| مدير المدرسة | الاستثناءات، الإشراف، الوضع المالي، الغياب | Risk queue + KPIs + تنفيذ الإجراءات | Dashboard غني قائم على data services |
| شؤون الطلاب | القبول والبيانات والتسكين والنقل | Pending admissions/placements + حالات ناقصة | Wizard/Placement/Student360 موجودة |
| المعلم | جدول اليوم، حضور الحصة، الواجب/الاختبار | «حصصي اليوم» + Quick Attendance + Grading | Teacher routes وتعامل Academic APIs واضح |
| ولي الأمر | متابعة الأبناء والدفع والتواصل | ملخص طفل + إجراء مطلوب + دفع | Parent dashboard وFinance موجودان |
| الطالب | الحصص القادمة والواجبات والدرجات | جدول اليوم + تكليفات/نتائج | Student APIs وبعض الصفحات؛ nav غير مكتملة |
| المحاسب | تحصيل وتسوية وإغلاق ومراجعة | Day close + exceptions + receivables | Admin finance قوي، Accountant workspace غير ظاهر |
| أمين المكتبة | الإعارة والتأخيرات والمخزون | Scan/Issue/Return/Overdue | Admin library APIs/UI، role nav غير موصولة |
| مسؤول النقل/السائق | بدء الرحلة والصعود والنزول | Trip manifest + safety status | Backend غني وDriver trip page، باقي الـ Workspace متفاوت |
| المدرسة المستجدة | بدء تشغيل السنة الدراسية | Setup checklist/activation steps | أدوات إعداد، لكن رحلة إعداد متكاملة تحتاج QA |

### ملاحظات UX دقيقة من كود Frontend
1. **ميزة:** reusable `DashboardLayout`, role navigation config, `WizardContainer`, student 360 components، DataTable، dialogs، Skeletons وError state؛ بنية قابلة للتطوير.
2. **دخول الأدوار غير متسق:** admin/teacher/parent/super-admin routes موجودة؛ Accountant, Librarian, HR وغيرها لديها menu configs لكن ليست لها تطبيقات صفحات متكاملة تحت دورها؛ بعض redirect paths لم يتم تنفيذها أصلًا.
3. **التحقق من الـ Nav ناقص:** `validate-navigation-paths.mjs` يراقب فقط admin وsuper-admin، وليس teacher/student/parent/roles الأخرى، ولا query/path semantic integrity.
4. **ترجمة غير سليمة في source:** `teacher/my-schedule/page.tsx` به نصوص عربية مشوهة مثل `Ø§Ù„Ø£Ø­Ø¯`؛ أداة `check:i18n` تفحص JSON ترجمة فقط ولا تراجع كل TSX.
5. **Branding صلب:** `app/layout.tsx` يكتب `Future Leaders Academy` وFLA في metadata؛ منصة مدارس متعددة ينبغي استخدام اسم المدرسة أو اسم المنصة ودليل branding حسب tenant، مع عدم تسريب شعار مدرسة لمستخدم مدرسة أخرى.
6. **النماذج الثقيلة:** `FeesFinancePage.tsx` كبير، والتقسيم المتكرر للصفحات قد يربك عمليات تحتاج تسلسلًا؛ أولويات التصميم تكون وقفة المستخدم ومن يملك الإجراء.
7. **تجربة الجوال:** فيه Script اختبار AR/EN عبر viewports desktop/tablet/mobile وتصاوير؛ هذا **ليس** إثباتًا لاختبار شامل للتفاعلات أو وصول Accessibility ولا يوجد CI frontend متكامل حسب Snapshot.

### هيكل تنقل مقترح — مثال وليس مطلب إعادة تصميم شامل
- **School Admin:** Today / Students & Families / Academics / Staff & Operations / Finance / Communications / Reports / Settings.
- **Teacher:** Today / My Timetable / Attendance / Assignments / Exams & Grades / Class Communication.
- **Parent:** My Children / Today's Updates / Schoolwork & Results / Transport / Fees & Wallet / Messages & Requests.
- **Accountant:** Collection Today / Receivables / Payments / Day Closing / Reconciliation / Ledger / Financial Reports.

نفضل تقليل عدد الاختيارات الرئيسية وإخفاء التفاصيل الإدارية في مستوى ثانٍ، مع role entitlements من Backend لا من Frontend فقط.

## 8. الأداء والبيانات على نطاق مدرسة كبيرة

### نتائج مباشرة من القراءة
- `StudentPlacementService.getPending()` يعيد كل الحالات بالـ `findMany` من دون pagination.
- `StudentPlacementService.getClasses()` يحسب occupancy بعملية `count` لكل فصل؛ عدد الاستعلامات ينمو حسب عدد الفصول؛ يفضَّل `groupBy` واحد أو read model.
- خدمات Reporting وFinance متعددة كبيرة؛ يلزم قياس query fan-out في Dashboard وStudent 360 وتحديد P95 وليس التخمين.
- PrismaService يراقب slow queries وN+1 بتجميع SQL patterns لكن ذلك لا يغني عن tracing، ويحتفظ بـ query cache ذات مؤقت لمسح الأنماط.

### الأداء المطلوب قبل إطلاق واسع
- Pagination Backend **إجباري** لكل القوائم غير المحدودة؛ حد ثابت ومؤشرات total/nextCursor حسب الحالة، ومنع إرسال آلاف سجلات للعميل.
- Indexes على `(schoolId, status, academicYearId, createdAt)` حسب EXPLAIN للـ Queries الفعلية لا بناءً على التخمين.
- Keyset pagination للـ logs والحضور التاريخي وledger عند زيادتها، ومعرفة أي حالات تحتاج offset للإدارة.
- تجميع read models (dashboard, occupancy, student 360) مع freshness timestamp وevent invalidation.
- عدم Cache بيانات حساسة باستخدام مفتاح غير مرتبط بـ `schoolId` و`userId` أو audience/role mask.
- اختبارات load مع مدارس متنوعة 500/3000/10000 طالب مع ترتيب الزيادة الواقعي؛ لا نضع SLA أرقامًا مصطنعة قبل baseline.

## 9. جودة الاختبارات وCI/CD

**الموجود:** Jest وBackend tests متنوعة (unit, integration, E2E) ومجلد CI script يخدم Postgres وRedis. هذا نضج نسبي في التفكير بالاختبارات.

**ما لم يُثبت:** نجاحها على commit الحالي؛ `npm run build` للـ Backend بعد استعادة مجلد uploads؛ E2E كامل بأدوار مستخدمين وبيانات حقيقية؛ test coverage حقيقي؛ صلاحية run في GitHub Actions.

**مشاكل مؤكدة:**
1. Workflow مخزن تحت `nestjs-school-api-v1/.github/workflows/test.yml`، بينما GitHub Actions يحتاج `.github/workflows/` في جذر المستودع.
2. الخطوات تفترض `npm ci` من جذر المستودع بينما manifests داخل subprojects؛ عند نقله يجب ضبط `working-directory` وcache paths.
3. `lint`, `coverage threshold`, `npm audit` تعمل بـ `continue-on-error: true`، فلا تعتبر quality gates مانعة للدمج.
4. لم يُرصد مكون اختبار Frontend unit/UI مستقل مماثل لاختبارات Backend، ولا CI Frontend root workflow.
5. `check:nav` لا يشمل كل الأدوار، و`check:i18n` لا يشمل المصدر TSX/TS.

**خطّة Acceptance Test Matrix**

| نوع الاختبار | الحالة المطلوبة | معيار القبول |
|---|---|---|
| Authentication | No token / expired / revoked token | 401 حاسم بلا معلومات داخلية |
| Authorization | Parent/Student/Teacher يطلب تعديل طالب آخر | 403 أو 404، لا side effect |
| Cross-school | طلب IDs من مدرسة أخرى | لا إرجاع أو تعديل أو export، ولا بيانات في cache |
| Admission | 10 retries بنفس idempotency key | سجل واحد + wallet واحد |
| Placement | bulk/parallel near-capacity | لا تجاوز للسعة ولا ازدواج enrollment |
| Timetable | same teacher & overlapping time parallel | طلب واحد فقط ينجح والباقي 409 |
| Attendance/NFC | duplicate/delayed/offline scans | حدث واحد منطقي بلا duplicate session |
| Homework/Grades | teacher not assigned to class | منع القراءة والكتابة |
| Finance webhook auth | callback صالح من Gateway بلا JWT | يصل لمرحلة فحص HMAC، ثم يعالج الحدث مرة واحدة فقط |
| Finance | duplicate webhook, reversal, callback reordering | حركة مالية واحدة لكل حدث + balanced ledger |
| Student 360 | دور مقيد + بيانات حساسة | masking في Backend وليس Presentation فقط |
| Download | private uploads direct URL | لا يصل الملف بدون authorization |
| Navigation | جميع الأدوار والـ locales | 0 broken paths / 0 redirect loops |
| Deploy | fresh clone + migrate + seed + build | عمل بيئة نظيفة بلا ملفات محلية مخفية |

## 10. ترتيب الإصلاحات حسب الخطورة والتبعية

### P0 — منع الاستخدام الإنتاجي قبل إغلاقها
**P0-01 Source completeness:** إصلاح `.gitignore` المبالغ فيه، استعادة `uploads` source بالكامل، fresh clone build والتأكد من اكتمال migrations/seed.  
**P0-02 Authorization certification:** Inventory endpoints خصوصًا Students وUsers وStudent 360 والمناطق المالية والطبية؛ role/ownership matrix اختبارات حقيقية. قد يرتقي أي تسريب مثبت إلى Incident أمني.

### P1 — سلامة العمليات والتسليم
**P1-00 Digital tuition webhook authentication:** تصحيح تعارض `@Public` مع Class-level Roles وتحليل بقية Webhooks المماثلة، مع tests HMAC/duplicate.  
**P1-01 Session model:** خطة BFF/HttpOnly access-token، مراجعة CORS وCSRF وClient role cookie.  
**P1-02 Timetable race:** DB/transaction-level conflict guarantee واختبارات concurrent.  
**P1-03 Private file access:** عدم Serve مباشر لملفات Private ومراجعة URL signatures.  
**P1-04 Role navigation:** إصلاح redirects، بناء dashboards حقيقية أو تضييق القوائم على المسارات الموجودة، وتغطية كل الأدوار في validation.  
**P1-05 GitHub CI:** نقل Workflow للجذر وضبط subdirectory، وإضافة Frontend typecheck/build/lint/test، وإزالة `continue-on-error` من gates.  
**P1-06 Payments/finance integration:** E2E real DB على المبالغ، العكس، الدفع الإلكتروني، الإغلاق، والدفتر.  
**P1-07 Student/School data authority:** توثيق وإثبات مصدر الحقيقة للتسكين والحضور والبيانات المالية.

### P2 — قابلية الصيانة وتجربة المستخدم
**P2-01** تفكيك الخدمات الكبيرة تحت tests بدل rewrites.  
**P2-02** Pagination على Pending Students وغيرها مع queries مجمعة وتقليل N+1.  
**P2-03** Dynamic school calendar: أيام العمل والحصص والفسح والمواقع وتوقيت كل مدرسة.  
**P2-04** إصلاح Arabic mojibake وفحص TSX، وتغطية RTL/accessibility/responsive.  
**P2-05** إزالة API/domain drift مثل salon/tenants والأسماء القديمة بعد فحص الاستعمال.  
**P2-06** school-driven branding بدل `Future Leaders Academy` الثابت.  
**P2-07** معالجة كل تنبيه Intelligence بمصدر ومالك وتاريخ Outcome بدل مجرد KPI.

### P3 — تطوير المنتج بعد إثبات الأساس
- تجربة بدء المدرسة في Setup Wizard و«جاهزية تشغيل» للعام الدراسي.
- UI workflows للموظفين المتخصصين: محاسب، أمين مكتبة، سائق، تمريض، HR حسب الطلب المثبت.
- تعلم وتنبؤ أو AI مساعد للمدير/المعلم/الولي **بعد** تثبيت سياسات البيانات، وإثبات ROI، وحماية المحتوى والصلاحيات.
- SaaS billing/entitlements وتفويض الموديولات حسب الباقات، لو الهدف التجاري فعليًا تعدد المدارس كمشتركين.

## 11. خطة تنفيذ هندسية عملية مقترحة

**المرحلة A — استعادة الثقة في مصدر الكود:** Fresh clone؛ Fix Ignore؛ source completeness؛ backend/frontend builds؛ CI root؛ migrations replay؛ baseline log؛ لا تغييرات في business logic قبل ذلك إلا security hotfix. **معيار الخروج:** لا missing imports أو ignored production source، وCI حقيقي أخضر.

**المرحلة B — Authorization + correctness:** كل controller & resource ownership، school isolation، file privacy، payment idempotency، timetable race، placement concurrency. **معيار الخروج:** Cross-role and cross-school negative tests + critical E2E zero failures.

**المرحلة C — School Day Core:** سيناريو تشغيل يوم كامل لمدرسة: Setup → Enrollment → Placement → Schedule → Attendance → Homework/Exam/Grade → Parent view → Fee collection → Ledger close. **معيار الخروج:** Full-stack acceptance بخطوات مستخدم حقيقية وبيانات مترابطة.

**المرحلة D — Product UX and scaling:** Admin/Teacher/Parent/Student/Accountant journey improvements، mobile, AR/EN, pagination, queries، alerts actionability، monitoring. **معيار الخروج:** زمن إنجاز المهام ينخفض ويقل التبديل بين الشاشات، مع قياس أداء فعلي ومراجعة accessibility.

**نصيحة قرار:** لا يبدأ فريق التنفيذ بتحسين الـ Dashboard أو إضافة Module جديد قبل إثبات Fresh Clone وSecurity Matrix. كما لا نوقف المشروع بسبب كبره أو نعِد بتغيير Stack؛ نحافظ على الاستثمار في الكود الصحيح ونصلح مناطق المخاطرة وفق أثرها الحقيقي.

## 12. ما الذي لم أستطع التحقق منه — وتبعات ذلك

- لم يتم تشغيل الـ Backend/Frontend أو قاعدة PostgreSQL أو Redis، ولم يتم إجراء Penetration Test أو أدلة network traces؛ لذلك لا أدّعي نجاح أو فشل اختبارات Runtime.
- لم أتحقق من الأسرار أو متغيرات Production ولا من نظام الدفع في وضع live ولا من وجود نسخ Backup فعالة.
- لم أجرِ walkthrough بصريًا داخل تطبيق يعمل بأدوار فعلية، وبالتالي أحكام UX على مسارات التطبيق وComponents مبنية على الكود وسير التفاعل المكتوب، وليست User Testing.
- عدد الملفات والـ Controllers لا يساوي نسبة الإنجاز؛ «منفذ» يعني أن الكود الخاص بالوظيفة موجود، وليس أنه مستوفٍ لكل Acceptance Criteria.
- الملف المفقود `uploads` قد يكون موجودًا عند المطور محليًا؛ النتيجة المثبتة تخص **نسخة المستودع المرفوعة**، وليس بالضرورة نسخة الجهاز المحلي.

## 13. مراجع كود أصلية أساسية

### Repository & architecture
- [Root tree](https://github.com/ahmedAbdelal96/school-system-v1/tree/main)
- [Root .gitignore](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/.gitignore)
- [Backend package.json](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/package.json)
- [Frontend package.json](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/package.json)
- [Nest AppModule](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/app.module.ts)
- [Backend main.ts](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/main.ts)
- [Prisma schema](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/prisma/schema.prisma)
- [PrismaService](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/database/prisma/prisma.service.ts)
- [Backend workflow (mislocated)](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/.github/workflows/test.yml)

### Auth & tenancy
- [AuthModule global guards](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/platform/auth/auth.module.ts)
- [RoleGuard](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/platform/auth/guards/role.guard.ts)
- [SchoolScopeGuard](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/platform/auth/guards/school-scope.guard.ts)
- [TenantAuthorizationService](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/common/tenant/tenant-authorization.service.ts)
- [StudentsController](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/people/students/students.controller.ts)
- [UsersController](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/platform/users/users.controller.ts)
- [Browser cookies server.ts](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/lib/auth/server.ts)
- [Frontend api-client.ts](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/lib/api-client.ts)
- [Frontend proxy.ts](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/proxy.ts)

### Core business flows
- [Student Admission](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/people/students/admission/student-admission.service.ts)
- [Student Placement](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/people/students/placement/student-placement.service.ts)
- [Timetable service](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/timetables/services/timetable.service.ts)
- [Timetable conflicts](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/timetables/services/timetable-conflict.service.ts)
- [Timetable validation](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/timetables/services/timetable-validation.service.ts)
- [Attendance service](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/attendance/services/attendance.service.ts)
- [Exams Controller](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/exams/exams.controller.ts)
- [Homework Controller](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/academics/homework/homework.controller.ts)
- [FeesFinanceController public webhook](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/operations/fees-finance/fees-finance.controller.ts)
- [FeesFinanceService](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/operations/fees-finance/fees-finance.service.ts)
- [LedgerService](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/operations/ledger/ledger.service.ts)
- [WalletFundingService](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/operations/wallet-funding/wallet-funding.service.ts)
- [TransportController](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/operations/transport/transport.controller.ts)
- [Parent dashboard API](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/people/parents/parent-dashboard.controller.ts)
- [Student Intelligence](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/nestjs-school-api-v1/src/modules/people/students/services/student-intelligence.service.ts)

### UX, navigation & quality
- [Admin navigation](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/config/navigation/admin.tsx)
- [Student navigation](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/config/navigation/student.tsx)
- [Accountant navigation](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/config/navigation/accountant.tsx)
- [Student Admission Wizard](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/app/%5Blocale%5D/admin/students/admission/page.tsx)
- [Placement Workspace](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/app/%5Blocale%5D/admin/students/placement/page.tsx)
- [Student 360 Components](https://github.com/ahmedAbdelal96/school-system-v1/tree/main/school-dashboard/src/features/students/components/student-360)
- [Executive Dashboard](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/features/dashboard/components/DashboardPage.tsx)
- [Parent Dashboard](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/app/%5Blocale%5D/parent/dashboard/page.tsx)
- [Teacher Schedule mojibake](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/src/app/%5Blocale%5D/teacher/my-schedule/page.tsx)
- [Nav validator](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/scripts/validate-navigation-paths.mjs)
- [i18n validator](https://github.com/ahmedAbdelal96/school-system-v1/blob/main/school-dashboard/scripts/validate-i18n-encoding.mjs)

---

**النتيجة النهائية:** النظام يملك أساسًا حقيقيًا وقيمة واضحة في توحيد دورة تشغيل المدرسة. لكن الحكم المهني الصحيح الآن هو **«منصة واسعة قيد التحصين والتكامل والتحقق»** وليس «نظام جاهز» ولا «مجرد مشروع أولي». النضج الذي نحتاجه في المرحلة القادمة هو: قابلية البناء من المستودع، أمان الأدوار، صحة المعلومة، اكتمال رحلة المستخدم، وقياسات قبول قابلة للتكرار.
