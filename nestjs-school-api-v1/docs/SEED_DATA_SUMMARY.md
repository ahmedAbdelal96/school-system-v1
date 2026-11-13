# 📊 Seed Data Summary - قاعدة البيانات المتكاملة

## نظرة عامة

تم إنشاء قاعدة بيانات متكاملة تحتوي على **3 مدارس** مع بيانات كاملة لكل مدرسة.

---

## 🏫 المدارس الثلاثة

### 1️⃣ International School of Cairo (ISC)

- **النوع**: International (دولية)
- **الكود**: ISC
- **البريد**: info@iscairo.edu.eg
- **الموقع**: 123 Nile Corniche, Maadi, Cairo

### 2️⃣ Al Nile Private School (NPS)

- **النوع**: Private (خاصة)
- **الكود**: NPS
- **البريد**: info@alnile.edu.eg
- **الموقع**: 45 Ahmed Zaki St, Mohandessin, Giza

### 3️⃣ Future Leaders Academy (FLA)

- **النوع**: Private (خاصة)
- **الكود**: FLA
- **البريد**: info@futureleaders.edu.eg
- **الموقع**: 78 Road 9, Maadi, Cairo

---

## 👥 المستخدمين لكل مدرسة

### 🔐 Admin (1 لكل مدرسة)

- **Email Pattern**: `admin@[school-code].edu.eg`
- **أمثلة**:
  - admin@isc.edu.eg
  - admin@nps.edu.eg
  - admin@fla.edu.eg

### 👨‍🏫 Teachers (10 لكل مدرسة)

- **Email Pattern**: `teacher[1-10]@[school-code].edu.eg`
- **أمثلة**:
  - teacher1@isc.edu.eg → Ahmed Hassan
  - teacher2@isc.edu.eg → Fatima Ali
  - teacher3@isc.edu.eg → Mohamed Ibrahim
  - ...وهكذا حتى teacher10
- **تخصصات**: كل معلم مخصص لـ 2-3 مواد دراسية

### 👨‍🎓 Students (30 لكل مدرسة)

- **Email Pattern**: `student[1-30]@[school-code].edu.eg`
- **أمثلة**:
  - student1@isc.edu.eg → Sara Mohamed 1
  - student2@isc.edu.eg → Ali Ahmed 2
  - student3@isc.edu.eg → Hana Khaled 3
  - ...وهكذا حتى student30
- **التوزيع**: موزعين على جميع الفصول

### 👨‍👩‍👧 Parents (15 لكل مدرسة)

- **Email Pattern**: `parent[1-15]@[school-code].edu.eg`
- **أمثلة**:
  - parent1@isc.edu.eg → Khaled Mohamed
  - parent2@isc.edu.eg → Amira Hassan
  - parent3@isc.edu.eg → Tarek Ibrahim
  - ...وهكذا حتى parent15
- **الربط**: كل ولي أمر مرتبط بطالبين

### 👷 Staff (5 لكل مدرسة)

- **Email Pattern**: `staff[1-5]@[school-code].edu.eg`
- **الوظائف**:
  1. IT Specialist (أخصائي تقنية)
  2. Librarian (أمين مكتبة)
  3. Accountant (محاسب)
  4. Nurse (ممرض)
  5. Security (أمن)

---

## 📚 البنية الأكاديمية لكل مدرسة

### 📅 السنوات الدراسية (Academic Years)

- 2024-2025 (Active)
- 2025-2026 (Upcoming)

### 🎓 المستويات الدراسية (Grade Levels) - 7 مستويات

| الترتيب | المستوى  | الاسم بالعربية | الكود | المرحلة      |
| ------- | -------- | -------------- | ----- | ------------ |
| 1       | KG 1     | الروضة الأولى  | KG1   | Kindergarten |
| 2       | KG 2     | الروضة الثانية | KG2   | Kindergarten |
| 3       | Grade 1  | الصف الأول     | G01   | Primary      |
| 4       | Grade 2  | الصف الثاني    | G02   | Primary      |
| 5       | Grade 3  | الصف الثالث    | G03   | Primary      |
| 6       | Grade 7  | الصف السابع    | G07   | MiddleSchool |
| 7       | Grade 10 | الصف العاشر    | G10   | HighSchool   |

### 🏛️ الفصول (Classes) - ~19 فصل لكل مدرسة

- **KG 1 & KG 2**: فصلين لكل مستوى (A, B)
- **Grade 1-3, 7, 10**: ثلاثة فصول لكل مستوى (A, B, C)

### 📖 المواد الدراسية (Subjects) - 10 مواد

| #   | اسم المادة         | الاسم بالعربية   | الكود |
| --- | ------------------ | ---------------- | ----- |
| 1   | Mathematics        | الرياضيات        | MATH  |
| 2   | Science            | العلوم           | SCI   |
| 3   | English            | اللغة الإنجليزية | ENG   |
| 4   | Arabic             | اللغة العربية    | ARB   |
| 5   | History            | التاريخ          | HIST  |
| 6   | Geography          | الجغرافيا        | GEO   |
| 7   | Physical Education | التربية البدنية  | PE    |
| 8   | Art                | الفنون           | ART   |
| 9   | Music              | الموسيقى         | MUS   |
| 10  | Computer Science   | الحاسوب          | CS    |

### 📢 الإعلانات (Announcements) - 3 لكل مدرسة

1. **Welcome to New Academic Year** - ترحيب بالعام الدراسي الجديد
2. **Parent-Teacher Meeting** - اجتماع أولياء الأمور والمعلمين
3. **Sports Day Event** - يوم الرياضة

### 🎉 الفعاليات (Events) - 2 لكل مدرسة

1. **Science Fair 2025** - معرض العلوم (15 مارس 2025)
2. **Cultural Festival** - المهرجان الثقافي (20 أبريل 2025)

### 📅 جداول الحصص (Timetables) - ~75 حصة لكل مدرسة

- **أيام الأسبوع**: من الإثنين إلى الجمعة
- **الحصص اليومية**: 5 حصص في اليوم
- **مدة الحصة**: 45 دقيقة
- **التوقيت**: من 8:00 صباحاً
- **ملاحظة**: تم إنشاء جداول لأول 3 فصول كعينة

### 💰 محافظ الطلاب (Student Wallets) - 30 محفظة لكل مدرسة

- **رصيد ابتدائي**: عشوائي بين 100-600 جنيه
- **لكل طالب**: محفظة خاصة به
- **الاستخدام**: للمدفوعات المدرسية والكافتيريا

### 📝 سجلات الدرجات (Grades) - ~30 سجل لكل مدرسة

- **للطلاب**: أول 10 طلاب كعينة
- **المواد**: 3 مواد لكل طالب
- **نوع الدرجة**: Midterm (منتصف الفصل)
- **النطاق**: 70-100 درجة
- **التقديرات**: A (ممتاز), B (جيد جداً), C (جيد)

---

## 🔗 العلاقات والروابط

### ClassSubjects (ربط الفصول بالمواد والمدرسين)

- كل فصل لديه 6 مواد
- كل مادة مرتبطة بمدرس
- **إجمالي**: ~114 ربط لكل مدرسة

### TeacherSubjects (تخصصات المدرسين)

- كل مدرس متخصص في 2-3 مواد
- مسجل سنوات الخبرة لكل تخصص

### ParentStudents (ربط أولياء الأمور بالطلاب)

- كل ولي أمر مرتبط بطالبين
- مسجل نوع العلاقة (Father/Mother)

---

## 🔐 بيانات تسجيل الدخول

### Super Admin (للنظام بالكامل)

```
Email: superadmin@smartschool.com
Password: admin123
```

### School Admins

```
ISC:  admin@isc.edu.eg     (Password: admin123)
NPS:  admin@nps.edu.eg     (Password: admin123)
FLA:  admin@fla.edu.eg     (Password: admin123)
```

### أنماط البريد الإلكتروني

```
Teachers:  teacher[1-10]@[school].edu.eg
Students:  student[1-30]@[school].edu.eg
Parents:   parent[1-15]@[school].edu.eg
Staff:     staff[1-5]@[school].edu.eg
```

**ملاحظة**: جميع كلمات المرور: `admin123`  
**[school]** يمكن أن يكون: `isc`, `nps`, أو `fla`

---

## 📊 الإحصائيات الإجمالية

### لكل مدرسة:

- 👤 **Admins**: 1
- 👨‍🏫 **Teachers**: 10
- 👨‍🎓 **Students**: 30
- 👨‍👩‍👧 **Parents**: 15
- 👷 **Staff**: 5
- 🎓 **Grade Levels**: 7
- 🏛️ **Classes**: 19
- 📖 **Subjects**: 10
- 📅 **Academic Years**: 2
- 📢 **Announcements**: 3
- 🎉 **Events**: 2
- 📅 **Timetable Entries**: 75
- 💰 **Student Wallets**: 30
- 📝 **Grade Records**: 30
- 🔗 **Class-Subject Links**: 114

### الإجمالي الكلي:

- 🏫 **مدارس**: 3
- 👥 **إجمالي المستخدمين**: 183 (3 × 61)
- 🏛️ **إجمالي الفصول**: 57
- 📢 **إجمالي الإعلانات**: 9
- 🎉 **إجمالي الفعاليات**: 6
- 📅 **إجمالي جداول الحصص**: 225
- 💰 **إجمالي المحافظ**: 90
- 📝 **إجمالي سجلات الدرجات**: 90
- 🔗 **إجمالي الروابط**: 342

---

## 🚀 كيفية تشغيل السيد مرة أخرى

### إعادة تعيين قاعدة البيانات مع السيد:

```bash
npm run db:reset
```

### تشغيل السيد فقط:

```bash
npm run db:seed
```

### تشغيل السيد الكامل (seed.ts):

```bash
npm run db:seed:full
```

---

## 📝 ملاحظات هامة

1. ✅ **جميع العلاقات مربوطة بشكل صحيح** بين الجداول
2. ✅ **البيانات متعددة اللغات** (إنجليزي وعربي)
3. ✅ **التوزيع منطقي** للطلاب على الفصول
4. ✅ **المدرسين مرتبطين بالمواد والفصول**
5. ✅ **أولياء الأمور مرتبطين بالطلاب**
6. ✅ **جميع الحسابات مفعلة** (Active Status)
7. ✅ **جداول الحصص منظمة** (75 حصة × 3 مدارس)
8. ✅ **محافظ الطلاب جاهزة** برصيد ابتدائي
9. ✅ **درجات عينة للطلاب** (30 درجة × 3 مدارس)
10. ✅ **إعلانات وفعاليات** لكل مدرسة

---

## 🎯 الاستخدام المقترح

### للتطوير:

1. استخدم `superadmin@smartschool.com` للوصول الكامل
2. استخدم admin لكل مدرسة لإدارة مدرسة معينة
3. استخدم حسابات المعلمين لتجربة وظائف التدريس
4. استخدم حسابات الطلاب لتجربة واجهة الطالب

### للعرض التوضيحي:

- اعرض المدرسة الأولى (ISC) للعميل
- جهز بيانات لمدارس متعددة
- اعرض العلاقات بين الكيانات المختلفة

---

**آخر تحديث**: تم إنشاء هذه البيانات في 15 نوفمبر 2025
