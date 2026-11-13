# 🔧 Grading Scales Schema Update Required

## المشكلة الحالية

الـ schema الموجود في Prisma **ناقص** ومش كافي لنظام تقديرات متطور.  
لازم نحدثه علشان يدعم كل المميزات المطلوبة.

---

## Schema الحالي (ناقص):

```prisma
model GradingScales {
  id                String              @id @default(uuid())
  schoolId          String?
  name              String              @db.VarChar(50)
  nameAr            String?
  description       String?
  createdAt         DateTime?
  updatedAt         DateTime?
  gradingScaleItems GradingScaleItems[]
  schools           Schools?
}

model GradingScaleItems {
  id             String         @id @default(uuid())
  gradingScaleId String?
  schoolId       String?
  gradeLabel     String         @db.VarChar(10)    // ❌ قصير جداً
  minScore       Decimal?
  maxScore       Decimal?
  remarks        String?                           // ❌ مش واضح
  createdAt      DateTime?
  updatedAt      DateTime?
}
```

### ❌ المشاكل:

1. **مفيش `isDefault`** - مش عارفين أنهي سلم هو الافتراضي للمدرسة
2. **مفيش `passingGrade`** - مش عارفين الطالب ناجح ولا راسب
3. **مفيش `gpaValue`** - مش قادرين نحسب المعدل التراكمي
4. **مفيش `gradeAr`** - مفيش دعم للغة العربية في الدرجات
5. **مفيش `order`** - مش قادرين نرتب الدرجات
6. **الحقول مش واضحة** - `gradeLabel` و `remarks` مش واضحين

---

## ✅ Schema المحدث (المطلوب):

```prisma
model GradingScales {
  id                String              @id @default(uuid()) @map("_id") @db.Uuid
  schoolId          String?             @db.Uuid
  name              String              @db.VarChar(100)
  nameAr            String?             @db.VarChar(100)
  description       String?             @db.Text
  descriptionAr     String?             @db.Text
  isDefault         Boolean             @default(false)      // ✅ جديد
  createdAt         DateTime?           @default(now()) @db.Timestamp(6)
  updatedAt         DateTime?           @updatedAt @db.Timestamp(6)
  gradingScaleItems GradingScaleItems[]
  grades            Grades[]            // علاقة مع الدرجات
  schools           Schools?            @relation(fields: [schoolId], references: [id], onDelete: Cascade)

  @@index([schoolId, isDefault], map: "idx_grading_scales_school_default")
  @@map("gradingScales")
}

model GradingScaleItems {
  id             String         @id @default(uuid()) @map("_id") @db.Uuid
  gradingScaleId String?        @db.Uuid
  schoolId       String?        @db.Uuid
  grade          String         @db.VarChar(20)      // ✅ محدث (كان gradeLabel)
  gradeAr        String?        @db.VarChar(20)      // ✅ جديد
  minScore       Decimal        @db.Decimal(5, 2)
  maxScore       Decimal        @db.Decimal(5, 2)
  gpaValue       Decimal?       @db.Decimal(3, 2)    // ✅ جديد (e.g., 4.0)
  description    String?        @db.VarChar(200)     // ✅ محدث (كان remarks)
  descriptionAr  String?        @db.VarChar(200)     // ✅ جديد
  passingGrade   Boolean        @default(true)       // ✅ جديد
  order          Int?           @default(0)          // ✅ جديد
  createdAt      DateTime?      @default(now()) @db.Timestamp(6)
  updatedAt      DateTime?      @updatedAt @db.Timestamp(6)
  gradingScales  GradingScales? @relation(fields: [gradingScaleId], references: [id], onDelete: Cascade)
  schools        Schools?       @relation(fields: [schoolId], references: [id], onDelete: Cascade)

  @@index([gradingScaleId, order], map: "idx_grading_scale_items_scale_order")
  @@map("gradingScaleItems")
}
```

---

## ✨ التحسينات:

### في `GradingScales`:

1. ✅ **`isDefault`** - علشان نعرف السلم الافتراضي لكل مدرسة
2. ✅ **`descriptionAr`** - وصف بالعربي
3. ✅ **حجم أكبر** - `name` من 50 لـ 100 characters
4. ✅ **Index** - على `schoolId` و `isDefault` للبحث السريع
5. ✅ **`grades` relation** - علاقة مع جدول الدرجات

### في `GradingScaleItems`:

1. ✅ **`grade`** - بدل `gradeLabel` (أوضح)
2. ✅ **`gradeAr`** - التقدير بالعربي (امتياز، جيد جداً، إلخ)
3. ✅ **`gpaValue`** - قيمة المعدل التراكمي (4.0, 3.0, etc)
4. ✅ **`description`** - بدل `remarks` (أوضح)
5. ✅ **`descriptionAr`** - الوصف بالعربي
6. ✅ **`passingGrade`** - هل الدرجة دي ناجحة؟
7. ✅ **`order`** - ترتيب الدرجات (للعرض)
8. ✅ **Index** - على `gradingScaleId` و `order`

---

## 📋 خطوات التطبيق:

### الطريقة الأولى: تحديث Schema + Migration (موصى بها)

```bash
# 1. حدث schema.prisma بالتعديلات أعلاه
# 2. عمل migration جديد
cd nestjs-school-api-v1
npx prisma migrate dev --name "enhance-grading-scales"
npx prisma generate
```

### الطريقة الثانية: تعديل الكود ليتوافق مع Schema الحالي

إذا ماكنتش عايز تغير الـ schema، هنعدل الكود علشان يستخدم الحقول الموجودة:

- `gradeLabel` بدل `grade`
- `remarks` بدل `description`
- نشيل `isDefault`, `gpaValue`, `passingGrade`, `order`

---

## 💡 التوصية:

**الأفضل: الطريقة الأولى** (تحديث Schema)

### الأسباب:

1. ✅ **متوافق مع الموديولات التانية** - نفس مستوى الجودة
2. ✅ **دعم كامل للمميزات** - GPA calculation, passing/failing, ordering
3. ✅ **دعم اللغة العربية** - `gradeAr`, `descriptionAr`
4. ✅ **سهل الاستخدام** - حقول واضحة ومفهومة
5. ✅ **جاهز للمستقبل** - يدعم كل احتياجات نظام التقديرات

---

## ❓ السؤال:

**عايز تعمل إيه؟**

**Option A: تحديث Schema** (موصى به ⭐)

- هعمل التعديلات المطلوبة على `schema.prisma`
- هنعمل migration جديد
- الموديول هيشتغل كامل بكل المميزات

**Option B: استخدام Schema الحالي**

- هعدل الكود علشان يستخدم الحقول الموجودة
- مش هيبقى فيه بعض المميزات (GPA, isDefault, etc)
- أسرع بس ناقص

**Option C: تأجيل الموديول**

- نكمل موديول تاني وننرجع للـ Grading Scales بعدين

---

**اختارلي Option علشان نكمل!** 🚀
