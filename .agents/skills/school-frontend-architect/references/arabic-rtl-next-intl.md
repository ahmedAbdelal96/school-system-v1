# Smart School System — معايير العربية الأصيلة والـ RTL وتكامل next-intl

**المرجعية الدستورية:** `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` (المادة 4)  
**الهدف:** ضمان أن تكون الواجهة باللغة العربية واجهة مدرسية أصيلة مريحة ومفهومة فوراً لأي موظف أو ولي أمر، دون أي تعريب مشوه أو ترجمات حرفية مستوردة.

---

## 1. الدستور اللغوي لمنع المصطلحات المصطنعة والمترجمة

### القاعدة الأولى: الحديث بلغة المنظومة التعليمية الرسمية
- في المدارس العربية، توجد أنظمة ولوائح وزارية واضحة ومستقرة منذ عقود. لا داعي لاختراع مصطلحات أجنبية معربة.
- الكلمات المستوردة المشوهة ممنوعة نهائياً في الواجهات:
  - ❌ ممنوع: "الداشبورد" ⬅️ ✅ المعتمد: **"لوحة التحكم والمؤشرات"**
  - ❌ ممنوع: "البروفايل" ⬅️ ✅ المعتمد: **"الملف الشخصي / بيانات الحساب"**
  - ❌ ممنوع: "اللوكيشن" ⬅️ ✅ المعتمد: **"موقع المحطة / موقع المدرسة"**
  - ❌ ممنوع: "الأساينمنت / الهوم وورك" ⬅️ ✅ المعتمد: **"الواجب المدرسي"**
  - ❌ ممنوع: "الكويز" ⬅️ ✅ المعتمد: **"الاختبار القصير"**
  - ❌ ممنوع: "السيشن" ⬅️ ✅ المعتمد: **"الحصة الدراسية"**
  - ❌ ممنوع: "التاسك" ⬅️ ✅ المعتمد: **"المهمة الموكلة"**
  - ❌ ممنوع: "الأكاديميك يير" ⬅️ ✅ المعتمد: **"العام الدراسي"**
  - ❌ ممنوع: "الجريد / السيكشن" ⬅️ ✅ المعتمد: **"الصف الدراسي / الشعبة"**

### القاعدة الثانية: منع التسريب التقني في نصوص المستخدم (Zero Technical Leakage)
المستخدم في المدرسة ليس مبرمجاً؛ لا تعرض له تفاصيل قاعدة البيانات أو أخطاء الخادم أبداً:
- ❌ ممنوع عرض أسماء الحقول وقواعد البيانات: `student_id`, `school_id`, `PrismaClientKnownRequestError`, `UUID`, `boolean`, `null`.
- ❌ ممنوع عرض الرموز الإنجليزية للحالات (`ENROLLED`, `PENDING_APPROVAL`, `ABSENT_EXCUSED`, `CREDIT_MEMO`).
- ✅ دائماً يتم تحويل الحالات إلى شارات عربية ذات دلالة عملية:
  - `ENROLLED` ⬅️ **مقيد ومنتظم**
  - `PENDING_APPROVAL` ⬅️ **بانتظار اعتماد الإدارة**
  - `ABSENT_EXCUSED` ⬅️ **غائب بعذر مقبول**
  - `ABSENT_UNEXCUSED` ⬅️ **غائب بدون عذر**
  - `PARTIALLY_PAID` ⬅️ **مسدد جزئياً (متبقي قسط)**
  - `PAID` ⬅️ **مسدد بالكامل**

### القاعدة الثالثة: نبرة التخاطب (Tone of Voice)
- **مهنية، محترمة، وواضحة:** استخدام صيغة الجمع المهذبة في التوجيه ("يرجى تحديد الفصل الدراسي للمتابعة"، "يمكنك مراجعة حسابات الطالب من هنا").
- **توجيهية مفيدة عند حدوث خطأ:** لا تكتفِ بالقول "حدث خطأ"، بل وضّح للموظف كيفية الحل:
  - ❌ "فشل في حفظ البيانات: كود الخطأ 400"
  - ✅ **"يرجى استكمال البيانات الإلزامية الناقصة: الرقم الأكاديمي وتاريخ ميلاد الطالب مطلوبان."**

---

## 2. الهندسة المعمارية لـ next-intl

### تنظيم المفاتيح حسب السياق والميدان المدرسي
يجب تنظيم ملفات الرسائل (`messages/ar.json` و `messages/en.json`) بشكل مهيكل وواضح:

```json
{
  "students": {
    "roster": {
      "pageTitle": "قوائم وسجلات الطلاب",
      "pageSubtitle": "إدارة توزيع الطلاب وقيدهم حسب المراحل والفصول للعام الدراسي الحالي",
      "searchPlaceholder": "ابحث باسم الطالب، الرقم الأكاديمي، أو رقم الهوية...",
      "actions": {
        "admitStudent": "تسجيل وقيد طالب جديد",
        "exportCallingList": "تصدير كشف المناداة",
        "transferStudent": "تحويل طالب لشعبة أخرى"
      },
      "empty": {
        "title": "لا يوجد طلاب مسجلون بهذا الفصل حالياً",
        "description": "يمكنك بدء توزيع الطلاب من شاشة شؤون القبول والتسجيل.",
        "action": "توزيع طلاب على الفصل"
      }
    },
    "status": {
      "enrolled": "مقيد ومنتظم",
      "applicant": "طلب قيد جديد",
      "transferred": "محول إلى مدرسة أخرى",
      "suspended": "موقوف مؤقتاً",
      "graduated": "متخرج"
    }
  }
}
```

---

## 3. المعايير الهندسية لـ RTL (RTL Layout Standards)

### الخصائص المنطقية حصراً (CSS Logical Properties)
يُحظر استخدام الكلاسات الاتجاهية الجامدة (`ml-*`, `mr-*`, `left-*`, `right-*`). تُستخدم بدائلها المنطقية:

```tsx
// ❌ خطأ - سيعكس التصميم بشكل غير صحيح أو يتطلب كتابة كود مخصص لكل لغة
<div className="ml-4 pl-2 text-left">

// ✅ صحيح - متوافق طبيعياً وتلقائياً مع العربية RTL والإنجليزية LTR
<div className="ms-4 ps-2 text-start">
```

### أيقونات الحركة والاتجاه (Directional Icons)
- أيقونات الأسهم، خطوات التنقل، والرجوع للأمام والخلف يجب أن تنعكس في العربية (`rtl:rotate-180` أو استخدام المكونات الذكية).
- الأيقونات غير الاتجاهية (ساعة، مكالمة، بحث، صح، إعدادات، تقويم) تبقى كما هي دون عكس.

---

## 4. العزل ثنائي الاتجاه الصارم (`<bdi>`)

عند دمج نصوص عربية مع أرقام أو رموز أجنبية أو تواريخ، يجب عزلها باستخدام `<bdi>` أو المكون الحامي لمنع تشوه الترقيم:

```tsx
// ✅ منع قلب الأقواس والشرطات في كود الطالب
<span className="text-text-primary">
  كود الطالب: <bdi className="font-mono">{student.academicCode}</bdi>
</span>

// ✅ منع تشوه المبالغ النقدية والعملة
<span className="font-bold">
  <bdi>{formatCurrency(invoice.totalAmount, invoice.currencyCode)}</bdi>
</span>

// ✅ منع تشوه التواريخ والساعات
<span className="text-text-muted">
  تاريخ الاستحقاق: <bdi>{formatDate(invoice.dueDate)}</bdi>
</span>
```

---

## 5. الحماية من تلف الحروف (Mojibake & Encoding Protection)

- يجب حفظ جميع الملفات بترميز **UTF-8 بدون BOM**.
- تشغيل أدوات التدقيق للتأكد من عدم تسرب أي نصوص تالفة:
  ```bash
  npm --prefix school-dashboard run check:i18n
  npm --prefix school-dashboard run check:ar-text
  npm --prefix school-dashboard run fix:ar-text
  ```

## 6. خطوط الإنتاج المحلية

لا تعتمد عملية البناء على جلب خطوط Google أثناء build. تستخدم الواجهة حزم
Fontsource المحلية المرخصة بترخيص OFL لخطّي `Inter` و`Noto Kufi Arabic`، مع
تطبيق العائلة المناسبة حسب `lang` و`dir` في الجذر. يحافظ ذلك على الخط العربي
والإنجليزي وثبات التخطيط في بيئات CI أو البيئات المغلقة دون تعطيل RTL/LTR.

## Smart School CI and password-path review — 2026-11-14

- The `ea6122d` Fontsource transition removes build-time `next/font/google` use in root layout and the agent reports local frontend production build 287/287 routes PASS; remote CI is NOT PASS.
- GitHub Actions push run [43631119013](https://github.com/ahmedAbdelal96/school-system-v1/actions/runs/43631119013) for `ea6122d` is **completed/failure**; Frontend checks, Backend checks and Backend PostgreSQL integration each failed ~2 seconds after start and have zero exposed steps in the GitHub jobs API. Failure is **pre-step / startup-like by evidence**; do not assume that Node/npm/Prisma/frontend source failed, and do not claim a runner/billing cause without reading the exact run failure banner. Confirm Actions availability/repository settings and use logs/UI to identify the error before changing application code.
- `school-dashboard/scripts/password-browser-e2e.mjs` tests the **forced first-password change** UI/route (`/auth/force-change-password`), including wrong current password, mismatched confirmation, session revocation, re-login, ar/en direction and mobile overflow. This is valuable coverage, but **does not prove ordinary self-service `PATCH /users/me/password` in Chromium**. Add a proportionate real-browser smoke for the ordinary change path when that workflow is used.
- Frontend `http-client.ts` bypasses 401-refresh/logout only for `/auth/force-change-password`; a wrong current password on ordinary `/users/me/password` still enters refresh logic and may log out if the refresh fails or no refresh token exists. Treat 401 wrong-credential on both forms as recoverable only while independently detecting revoked/expired auth; test no accidental logout and genuine revocation handling.
