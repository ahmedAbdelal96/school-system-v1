# دليل دمج نظام رفع الملفات مع المستخدمين والمدارس

## نظرة عامة

تم دمج نظام رفع الملفات مع modules الخاصة بالمستخدمين (Users) والمدارس (Schools) لتمكينك من رفع الصور أثناء إنشاء السجلات.

---

## 1. رفع صورة المستخدم (Avatar) أثناء الإنشاء

### Endpoint

```
POST /api/v1/users/with-avatar
```

### المتطلبات

- **Authentication**: يجب أن تكون مسجل دخول (Bearer Token)
- **Authorization**: يحتاج صلاحيات معينة حسب نوع المستخدم
- **Content-Type**: `multipart/form-data`

### الحقول المطلوبة

#### بيانات المستخدم (Form Fields)

```javascript
{
  "fullName": "أحمد محمد علي",        // مطلوب
  "email": "ahmed@example.com",      // مطلوب
  "password": "securePassword123",   // مطلوب
  "phone": "0501234567",             // اختياري
  "address": "الرياض، السعودية",      // اختياري
  "schoolId": "uuid-here",           // اختياري
  "roleId": "uuid-here"              // اختياري
}
```

#### ملف الصورة (File Field)

```
avatar: ملف الصورة (PNG, JPG, JPEG - أقصى حجم 5MB)
```

### مثال باستخدام Swagger UI

1. **افتح Swagger**: انتقل إلى `http://localhost:8000/api/docs`

2. **سجل دخول (Authorize)**:
   - اضغط على زر "Authorize" في أعلى الصفحة
   - أدخل Bearer Token الخاص بك
   - اضغط "Authorize"

3. **انتقل إلى Endpoint**:
   - ابحث عن `POST /users/with-avatar`
   - اضغط "Try it out"

4. **املأ البيانات**:
   - **avatar**: اضغط "Choose File" واختر صورة من جهازك
   - **fullName**: أدخل الاسم الكامل
   - **email**: أدخل البريد الإلكتروني
   - **password**: أدخل كلمة المرور
   - (الحقول الأخرى اختيارية)

5. **أرسل الطلب**:
   - اضغط "Execute"
   - ستظهر لك النتيجة في الأسفل

### مثال باستخدام JavaScript (Fetch)

```javascript
// إعداد البيانات
const formData = new FormData();

// إضافة ملف الصورة
const avatarFile = document.querySelector('input[type="file"]').files[0];
formData.append('avatar', avatarFile);

// إضافة بيانات المستخدم
formData.append('fullName', 'أحمد محمد علي');
formData.append('email', 'ahmed@example.com');
formData.append('password', 'securePassword123');
formData.append('phone', '0501234567');
formData.append('address', 'الرياض، السعودية');

// إرسال الطلب
fetch('http://localhost:8000/api/v1/users/with-avatar', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer YOUR_ACCESS_TOKEN_HERE',
  },
  body: formData,
})
  .then((response) => response.json())
  .then((data) => {
    console.log('User created with avatar:', data);
    console.log('Avatar URL:', data.image);
  })
  .catch((error) => {
    console.error('Error:', error);
  });
```

### مثال باستخدام cURL

```bash
curl -X POST "http://localhost:8000/api/v1/users/with-avatar" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE" \
  -F "avatar=@/path/to/avatar.jpg" \
  -F "fullName=أحمد محمد علي" \
  -F "email=ahmed@example.com" \
  -F "password=securePassword123" \
  -F "phone=0501234567" \
  -F "address=الرياض، السعودية"
```

### النتيجة المتوقعة

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "fullName": "أحمد محمد علي",
  "email": "ahmed@example.com",
  "phone": "0501234567",
  "address": "الرياض، السعودية",
  "image": "http://localhost:8000/uploads/users/avatar/avatar-abc123-original.jpg",
  "status": "Active",
  "createdAt": "2024-01-20T10:30:00.000Z",
  "updatedAt": "2024-01-20T10:30:00.000Z"
}
```

---

## 2. رفع شعار المدرسة (Logo) أثناء الإنشاء

### Endpoint

```
POST /api/v1/schools/with-logo
```

### المتطلبات

- **Authentication**: يجب أن تكون مسجل دخول (Bearer Token)
- **Authorization**: Super Admin فقط
- **Content-Type**: `multipart/form-data`

### الحقول المطلوبة

#### بيانات المدرسة (Form Fields)

```javascript
{
  "name": "International School of Cairo",        // مطلوب
  "nameAr": "المدرسة الدولية بالقاهرة",           // مطلوب
  "type": "Private",                              // اختياري (Public, Private, International)
  "address": "123 Nile St, Cairo, Egypt",         // اختياري
  "phone": "+20212345678",                        // اختياري
  "email": "info@iscairo.edu.eg",                 // اختياري
  "website": "https://iscairo.edu.eg",            // اختياري
  "currency": "SAR",                              // اختياري (افتراضي: SAR)
  "status": "Active"                              // اختياري (Active, Inactive, Suspended)
}
```

#### ملف الشعار (File Field)

```
logo: ملف الشعار (PNG, JPG, JPEG - أقصى حجم 5MB)
```

### مثال باستخدام Swagger UI

1. **افتح Swagger**: `http://localhost:8000/api/docs`

2. **سجل دخول كـ Super Admin**:
   - اضغط "Authorize"
   - أدخل Bearer Token الخاص بحساب Super Admin
   - اضغط "Authorize"

3. **انتقل إلى Endpoint**:
   - ابحث عن `POST /schools/with-logo`
   - اضغط "Try it out"

4. **املأ البيانات**:
   - **logo**: اختر صورة الشعار
   - **name**: أدخل اسم المدرسة بالإنجليزية
   - **nameAr**: أدخل اسم المدرسة بالعربية
   - (الحقول الأخرى اختيارية)

5. **أرسل الطلب**:
   - اضغط "Execute"

### مثال باستخدام JavaScript (Fetch)

```javascript
// إعداد البيانات
const formData = new FormData();

// إضافة ملف الشعار
const logoFile = document.querySelector('input[type="file"]').files[0];
formData.append('logo', logoFile);

// إضافة بيانات المدرسة
formData.append('name', 'International School of Cairo');
formData.append('nameAr', 'المدرسة الدولية بالقاهرة');
formData.append('type', 'Private');
formData.append('address', '123 Nile St, Cairo, Egypt');
formData.append('phone', '+20212345678');
formData.append('email', 'info@iscairo.edu.eg');
formData.append('website', 'https://iscairo.edu.eg');
formData.append('currency', 'SAR');
formData.append('status', 'Active');

// إرسال الطلب
fetch('http://localhost:8000/api/v1/schools/with-logo', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer YOUR_SUPER_ADMIN_TOKEN_HERE',
  },
  body: formData,
})
  .then((response) => response.json())
  .then((data) => {
    console.log('School created with logo:', data);
    console.log('Logo URL:', data.logo);
  })
  .catch((error) => {
    console.error('Error:', error);
  });
```

### مثال باستخدام cURL

```bash
curl -X POST "http://localhost:8000/api/v1/schools/with-logo" \
  -H "Authorization: Bearer YOUR_SUPER_ADMIN_TOKEN_HERE" \
  -F "logo=@/path/to/logo.png" \
  -F "name=International School of Cairo" \
  -F "nameAr=المدرسة الدولية بالقاهرة" \
  -F "type=Private" \
  -F "address=123 Nile St, Cairo, Egypt" \
  -F "phone=+20212345678" \
  -F "email=info@iscairo.edu.eg" \
  -F "website=https://iscairo.edu.eg" \
  -F "currency=SAR" \
  -F "status=Active"
```

### النتيجة المتوقعة

```json
{
  "id": "456e7890-e89b-12d3-a456-426614174001",
  "name": "International School of Cairo",
  "nameAr": "المدرسة الدولية بالقاهرة",
  "logo": "http://localhost:8000/uploads/schools/logo/logo-xyz789-original.png",
  "type": "Private",
  "address": "123 Nile St, Cairo, Egypt",
  "phone": "+20212345678",
  "email": "info@iscairo.edu.eg",
  "website": "https://iscairo.edu.eg",
  "currency": "SAR",
  "status": "Active",
  "createdAt": "2024-01-20T10:30:00.000Z",
  "updatedAt": "2024-01-20T10:30:00.000Z"
}
```

---

## 3. كيف يعمل النظام خلف الكواليس؟

### عملية رفع الصورة

عند رفع صورة (Avatar أو Logo)، يقوم النظام بالخطوات التالية:

1. **استقبال الملف**: يستقبل الـ Controller الملف من الـ Request
2. **التحقق من الملف**:
   - التحقق من نوع الملف (PNG, JPG, JPEG فقط)
   - التحقق من الحجم (أقصى 5MB)
3. **معالجة الصورة**:
   - ضغط الصورة لتقليل الحجم
   - إنشاء صورة مصغرة (Thumbnail)
   - إنشاء اسم فريد باستخدام UUID
4. **حفظ الملف**:
   - حفظ الصورة الأصلية
   - حفظ الصورة المصغرة
5. **تسجيل البيانات في قاعدة البيانات**:
   - إنشاء سجل في جدول `uploads`
   - حفظ رابط الصورة في جدول `users` أو `schools`
6. **إرجاع الرابط**: إرجاع رابط الصورة مع البيانات

### مثال على الكود الداخلي (للفهم)

```typescript
// في users.controller.ts
@Post('with-avatar')
@UseInterceptors(FileInterceptor('avatar'))
async createWithAvatar(
  @UploadedFile() avatar: Express.Multer.File,
  @Body() createUserDto: CreateUserDto,
) {
  let avatarUrl: string | null = null;

  // إذا كان هناك ملف صورة
  if (avatar) {
    // رفع الملف ومعالجته
    const uploadResult = await this.uploadsService.uploadFile(
      avatar,
      {
        category: FileCategory.Avatar,
        accessLevel: FileAccessLevel.Public,
        relatedEntity: 'users',
        generateThumbnail: true,
        compress: true,
      },
      currentUserId,
      schoolId,
    );

    // الحصول على رابط الصورة
    avatarUrl = uploadResult.url;
  }

  // إنشاء المستخدم مع رابط الصورة
  return await this.usersService.create({
    ...createUserDto,
    image: avatarUrl ?? undefined,
  });
}
```

---

## 4. المجلدات والملفات

### هيكل التخزين

```
uploads/
├── users/
│   └── avatar/
│       ├── avatar-abc123-original.jpg      (الصورة الأصلية)
│       └── avatar-abc123-thumbnail.jpg     (الصورة المصغرة)
└── schools/
    └── logo/
        ├── logo-xyz789-original.png        (الشعار الأصلي)
        └── logo-xyz789-thumbnail.png       (الشعار المصغر)
```

### الوصول إلى الصور

يمكنك الوصول إلى الصور المرفوعة عبر:

```
http://localhost:8000/uploads/users/avatar/avatar-abc123-original.jpg
http://localhost:8000/uploads/users/avatar/avatar-abc123-thumbnail.jpg
http://localhost:8000/uploads/schools/logo/logo-xyz789-original.png
http://localhost:8000/uploads/schools/logo/logo-xyz789-thumbnail.png
```

---

## 5. الأخطاء الشائعة وحلولها

### خطأ: "File too large"

**السبب**: حجم الملف أكبر من 5MB  
**الحل**: قم بتقليل حجم الصورة قبل الرفع

### خطأ: "Invalid file type"

**السبب**: نوع الملف غير مدعوم  
**الحل**: استخدم فقط PNG, JPG, أو JPEG

### خطأ: "Unauthorized"

**السبب**: لم تقم بتسجيل الدخول أو انتهت صلاحية Token  
**الحل**: سجل دخول مرة أخرى واحصل على Token جديد

### خطأ: "Forbidden"

**السبب**: ليس لديك الصلاحيات الكافية  
**الحل**: تأكد من أن لديك الصلاحيات المطلوبة (Super Admin لـ Schools)

---

## 6. نصائح مهمة

### للحصول على أفضل النتائج:

1. **حجم الصور**:
   - Avatar: يفضل 500x500 بكسل
   - Logo: يفضل 300x300 بكسل أو أكبر

2. **نوع الملفات**:
   - PNG: للصور ذات الخلفية الشفافة (Logos)
   - JPG: للصور العادية (Avatars)

3. **الأمان**:
   - احتفظ بـ Bearer Token في مكان آمن
   - لا تشارك Token مع أي شخص
   - استخدم HTTPS في الإنتاج

4. **الأداء**:
   - النظام يقوم تلقائياً بضغط الصور
   - يتم إنشاء صور مصغرة لتسريع التحميل
   - استخدم الصور المصغرة في القوائم

---

## 7. اختبار سريع

### الخطوات:

1. **تشغيل السيرفر**:

   ```bash
   npm run start:dev
   ```

2. **افتح Swagger**:

   ```
   http://localhost:8000/api/docs
   ```

3. **سجل دخول**:
   - استخدم endpoint `/auth/login`
   - احصل على Bearer Token

4. **جرب رفع صورة مستخدم**:
   - POST `/users/with-avatar`
   - اختر صورة
   - املأ البيانات
   - اضغط Execute

5. **تحقق من النتيجة**:
   - هل تم إنشاء المستخدم؟
   - هل يوجد رابط للصورة في `image`؟
   - افتح الرابط في المتصفح للتأكد

---

## 8. الخلاصة

الآن يمكنك:

✅ رفع صورة المستخدم (Avatar) أثناء إنشاء حساب جديد  
✅ رفع شعار المدرسة (Logo) أثناء إنشاء مدرسة جديدة  
✅ الصور تُحفظ تلقائياً ويتم معالجتها (ضغط + thumbnail)  
✅ الصور متاحة عبر روابط يمكن استخدامها في Frontend

**الخطوة التالية**: يمكنك الآن استخدام هذه الروابط في تطبيق Next.js الخاص بك لعرض الصور!

---

## 9. مراجع إضافية

- [دليل نظام رفع الملفات الكامل](./12-UPLOAD_SYSTEM.md)
- [دليل استخدام Swagger](./07-SWAGGER_SETUP.md)
- [دليل المصادقة والتفويض](./06-AUTH_IMPLEMENTATION.md)

---

**تم بنجاح! 🎉**

إذا واجهت أي مشكلة، راجع قسم "الأخطاء الشائعة وحلولها" أعلاه.
