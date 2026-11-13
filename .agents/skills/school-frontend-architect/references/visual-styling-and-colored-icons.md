# Smart School System — دليل الأيقونات الملونة والتنسيق البصري الجمالي (Visual Styling & Colored Icons)

**المرجعية:** `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md` & `docs/architecture/dashboard-design-system.md`  
**الهدف:** منح واجهات النظام مظهراً عصرياً، حيوياً، ومريحاً للعين (Modern Educational SaaS UI/UX) باستخدام حاويات الأيقونات الملونة المتناسقة (Tinted Icon Badges) التي تزيد من جاذبية التصميم وسرعة الاستيعاب البصري.

---

## 🎨 1. فلسفة الأيقونات الملونة في نظام المدارس

المستخدم في المدرسة (سواء كان ناظر المدرسة، معلماً، محاسباً، أو ولي أمر) يتصفح كميات كبيرة من البيانات التشغيلية.  
**الأيقونة الملونة ذات الحاوية الناعمة (Tinted Icon Badge)** تحقق ثلاثة أهداف جوهرية:
1. **الجمال والأناقة (Aesthetic Polish):** تكسر رتابة النصوص والبيانات الجافة وتمنح الصفحة روحاً عصرية فائقة النظافة دون فوضى بصرية.
2. **التمييز البصري الفوري (Instant Cognitive Recognition):** تُمكّن العين من إدراك نوع المعلومة فوراً (مالية، أكاديمية، حافلات، شؤون طلاب) من النظرة الأولى وبدون قراءة كل كلمة.
3. **توازن الكثافة وتوجيه التركيز (Visual Hierarchy):** تجعل عناصر الـ KPI وشاشات الجداول والقوائم تبدو مصممة بعناية فائقة واحترافية عالية.

---

## 🌈 2. التوقيع اللوني المعتمد للقطاعات المدرسية الـ 5 (The 5 Domain Signatures)

يُمنع استخدام ألوان عشوائية بدون دلالة. يعتمد النظام **5 توقيعات لونية ثابتة** تمثل ركائز المدرسة:

```
+---------------------------------------------------------------------------------------------------------+
| القطاع المدرسي             | حزمة الألوان المعتمدة (Tailwind)    | نمط الحاوية (Container Classes)             |
+---------------------------------------------------------------------------------------------------------+
| 🎓 القطاع الأكاديمي والامتحانات | Indigo / Violet (النيلي والبنفسجي) | bg-indigo-50 text-indigo-600 border-indigo-100|
| 👥 شؤون الطلاب والمعلمين     | Sky / Blue (السماوي والأزرق النقي) | bg-sky-50 text-sky-600 border-sky-100      |
| 💰 المصروفات والخزينة والمالية| Emerald / Teal (الأخضر الزمردي)    | bg-emerald-50 text-emerald-600 border-emerald-100|
| 🚌 العمليات، الباصات، المقصف | Amber / Orange (الكهرماني والبرتقالي)| bg-amber-50 text-amber-600 border-amber-100  |
| 📢 الإشعارات، العيادة، الطوارئ | Rose / Red (القرمزي والوردي الهادئ)| bg-rose-50 text-rose-600 border-rose-100   |
+---------------------------------------------------------------------------------------------------------+
```

---

## 📐 3. الأنماط الهندسية الثلاثة لحاويات الأيقونات (Icon Container Archetypes)

يتم دائماً وضع الأيقونة داخل **حاوية ناعمة ذات حواف دائرية وبوردر خفيف مع خلفية شفافة بنسبة مناسبة** (Tinted Badge):

### النمط أ: الحاوية القياسية لبطاقات المؤشرات والـ KPI (Standard Widget Badge)
يُستخدم في أعلى بطاقات الـ KPI والداشبورد (`KpiCard`, `TrendCard`, `IntelligenceCard`):

```tsx
<div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100/80 text-indigo-600 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105">
  <GraduationCap className="w-5 h-5" strokeWidth={1.75} />
</div>
```

### النمط ب: الحاوية المصغرة لصفوف الجداول والقوائم (Table / List Mini-Badge)
توضع بجانب اسم الطالب، أو رقم الفاتورة، أو المادة الدراسية، أو خط السير لتمييز نوع السجل:

```tsx
<div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100/60 text-sky-600 dark:bg-sky-950/30 dark:border-sky-800 dark:text-sky-400 flex items-center justify-center shrink-0">
  <UserCheck className="w-4 h-4" strokeWidth={1.75} />
</div>
```

### النمط ج: الحاوية المميزة لرؤوس النوافذ والحالات الفارغة (Hero / Spotlight Badge)
توضع في أعلى نوافذ الحوار المنبثقة (`Dialog`) أو رسائل الحالة الفارغة الإرشادية (`Empty State`):

```tsx
<div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300 flex items-center justify-center mx-auto mb-4 shadow-sm">
  <Receipt className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.75} />
</div>
```

---

## 🎯 4. جدول الأيقونات الملونة حسب شاشات وسياقات المدرسة

| الشاشة / المكون | الأيقونة الموصى بها | تنسيق الألوان المعتمد (Tailwind Classes) | الانطباع البصري المطلوب |
|:---|:---|:---|:---|
| **الطلاب والحضور اليومي** | `UserCheck` / `Users` | `bg-sky-50 text-sky-600 border-sky-100` | انتظام وهدوء ونظافة |
| **المصروفات وسندات القبض** | `Receipt` / `Wallet` | `bg-emerald-50 text-emerald-600 border-emerald-100` | طمأنينة ونجاح مالي |
| **الامتحانات ورصد الدرجات** | `Award` / `FileCheck` | `bg-indigo-50 text-indigo-600 border-indigo-100` | رصانة أكاديمية وتميز |
| **جدول الحصص والتوقيت** | `Calendar` / `Clock` | `bg-purple-50 text-purple-600 border-purple-100` | تنظيم زمني دقيق |
| **أسطول الحافلات والمحطات** | `Bus` / `MapPin` | `bg-amber-50 text-amber-600 border-amber-100` | حركة ونشاط وسلامة |
| **المقصف والوجبات الذكية** | `Utensils` / `Apple` | `bg-orange-50 text-orange-600 border-orange-100` | حيوية وتغذية صحية |
| **العيادة والملف الطبي** | `HeartPulse` / `Shield` | `bg-rose-50 text-rose-600 border-rose-100` | رعاية صحية وطوارئ |
| **المكتبة والكتب المدرسية** | `BookOpen` / `Bookmark` | `bg-teal-50 text-teal-600 border-teal-100` | معرفة وهدوء وثقافة |
| **الشكاوى والمقترحات** | `MessageSquare` / `Send` | `bg-blue-50 text-blue-600 border-blue-100` | إنصات وتواصل إيجابي |
| **بطاقة السلوك والتميز** | `Sparkles` / `Star` | `bg-amber-50 text-amber-500 border-amber-200` | بهجة وتشجيع وتكريم |

---

## 🚫 5. محظورات استخدام الأيقونات (Anti-Patterns)

1. **حظر الأيقونات العارية (No Bare Icons):**  
   تجنب وضع أيقونة رمادية باهتة معلقة في الفراغ بدون حاوية ملونة ناعمة تحدد شكلها وترفع مستواها الجمالي.
2. **حظر الألوان الصارخة والنيون (No Glaring / Neon Solid Boxes):**  
   لا تستخدم مربعات مصمتة بألوان حارقة تفقع العين (مثل `bg-red-600 text-white` في كل مكان). دائماً استخدم خلفيات فاتحة شفافة ناعمة (`bg-red-50 text-red-600`).
3. **حظر عشوائية الألوان (No Rainbow Clutter):**  
   لا تخلط 7 ألوان مختلفة في سطر واحد بدون دلالة وظيفية. يجب أن يتبع كل قطاع توقيعه اللوني الخاص.
4. **تناسق الاستدارة (Radius Harmony):**  
   إذا كانت بطاقاتك تستخدم `rounded-xl` أو `rounded-2xl`، يجب أن تتناسق حاويات الأيقونات معها (`rounded-lg` أو `rounded-xl`)، وتجنب استخدام الأيقونات الدائرية بالكامل `rounded-full` إلا في الصور الشخصية والأفاتار.
5. **سُمك الخط المعتمد (Stroke Width):**  
   استخدم دائماً `strokeWidth={1.75}` من مكتبة `lucide-react` للحفاظ على رقة الخط وأناقته المتناسقة مع خطوط النصوص العربية (Cairo و IBM Plex Sans Arabic).
