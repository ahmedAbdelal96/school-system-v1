# دليل تحديث الصور (Users & Schools)

## 📋 نظرة عامة

تم إضافة endpoints جديدة لتحديث صور المستخدمين وشعارات المدارس مع حذف الصور القديمة تلقائياً.

---

## 🎯 الميزات الرئيسية

### ✅ للمستخدمين (Users)

1. **المستخدم يقوم بتحديث صورته** (`PATCH /users/me/avatar`)
2. **المدير يقوم بتحديث صورة مستخدم في مدرسته** (`PATCH /users/:id/avatar`)

### ✅ للمدارس (Schools)

1. **مدير المدرسة أو Super Admin يقوم بتحديث شعار المدرسة** (`PATCH /schools/:id/logo`)

### 🔥 الحذف التلقائي

عند تحديث أي صورة، يتم:

1. رفع الصورة الجديدة
2. تحديث قاعدة البيانات
3. **حذف الصورة القديمة تلقائياً** (من الملفات ومن قاعدة البيانات)

---

## 🚀 كيفية الاستخدام

### 1️⃣ تحديث صورة المستخدم الحالي

**Endpoint:** `PATCH /api/v1/users/me/avatar`

**الصلاحيات:** أي مستخدم مسجل دخول

**الطريقة:**

#### ✅ باستخدام Swagger UI

1. افتح Swagger: `http://localhost:8000/api/docs`
2. اضغط على **Authorize** وأدخل التوكن
3. ابحث عن `PATCH /users/me/avatar`
4. اضغط على **Try it out**
5. اختر الصورة من جهازك
6. اضغط **Execute**

#### ✅ باستخدام cURL

```bash
curl -X PATCH "http://localhost:8000/api/v1/users/me/avatar" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: multipart/form-data" \
  -F "avatar=@/path/to/your/photo.jpg"
```

#### ✅ باستخدام JavaScript (Fetch)

```javascript
const formData = new FormData();
formData.append('avatar', fileInput.files[0]);

const response = await fetch('http://localhost:8000/api/v1/users/me/avatar', {
  method: 'PATCH',
  headers: {
    Authorization: `Bearer ${token}`,
  },
  body: formData,
});

const updatedUser = await response.json();
console.log('New avatar URL:', updatedUser.image);
```

#### ✅ باستخدام Next.js

```typescript
// في component الخاص بك
const updateAvatar = async (file: File) => {
  const formData = new FormData();
  formData.append('avatar', file);

  const response = await fetch('/api/users/me/avatar', {
    method: 'PATCH',
    body: formData,
    headers: {
      'Authorization': `Bearer ${session?.accessToken}`
    }
  });

  if (response.ok) {
    const updatedUser = await response.json();
    // تحديث الـ state أو إعادة تحميل البيانات
    console.log('Avatar updated:', updatedUser.image);
  }
};

// في الـ JSX
<input
  type="file"
  accept="image/*"
  onChange={(e) => {
    if (e.target.files?.[0]) {
      updateAvatar(e.target.files[0]);
    }
  }}
/>
```

---

### 2️⃣ المدير يقوم بتحديث صورة مستخدم في مدرسته

**Endpoint:** `PATCH /api/v1/users/:id/avatar`

**الصلاحيات:**

- `SUPER_ADMIN` (يمكنه تحديث صور جميع المستخدمين)
- `ADMIN` أو `PRINCIPAL` (يمكنه تحديث صور المستخدمين في مدرسته فقط)

**الطريقة:**

#### ✅ باستخدام cURL

```bash
curl -X PATCH "http://localhost:8000/api/v1/users/USER_ID/avatar" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: multipart/form-data" \
  -F "avatar=@/path/to/new-photo.jpg"
```

#### ✅ باستخدام JavaScript

```javascript
const updateUserAvatar = async (userId, file, adminToken) => {
  const formData = new FormData();
  formData.append('avatar', file);

  const response = await fetch(`http://localhost:8000/api/v1/users/${userId}/avatar`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }

  return await response.json();
};

// الاستخدام
try {
  const updatedUser = await updateUserAvatar('user-uuid-123', selectedFile, adminToken);
  console.log('User avatar updated:', updatedUser.image);
} catch (error) {
  if (error.message.includes('own school')) {
    console.error('You can only update users in your own school!');
  }
}
```

**⚠️ ملاحظات:**

- المدير يمكنه تحديث صور المستخدمين في **مدرسته فقط**
- Super Admin يمكنه تحديث صور **جميع المستخدمين**
- الصورة القديمة سيتم حذفها تلقائياً

---

### 3️⃣ تحديث شعار المدرسة

**Endpoint:** `PATCH /api/v1/schools/:id/logo`

**الصلاحيات:**

- `Superadmin` (يمكنه تحديث شعارات جميع المدارس)
- `Admin` (يمكنه تحديث شعار مدرسته فقط)

**الطريقة:**

#### ✅ باستخدام Swagger UI

1. افتح Swagger: `http://localhost:8000/api/docs`
2. اضغط على **Authorize** وأدخل التوكن
3. ابحث عن `PATCH /schools/{id}/logo`
4. اضغط على **Try it out**
5. أدخل `School ID`
6. اختر الشعار من جهازك
7. اضغط **Execute**

#### ✅ باستخدام cURL

```bash
curl -X PATCH "http://localhost:8000/api/v1/schools/SCHOOL_ID/logo" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: multipart/form-data" \
  -F "logo=@/path/to/new-logo.png"
```

#### ✅ باستخدام JavaScript

```javascript
const updateSchoolLogo = async (schoolId, logoFile, token) => {
  const formData = new FormData();
  formData.append('logo', logoFile);

  const response = await fetch(`http://localhost:8000/api/v1/schools/${schoolId}/logo`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }

  return await response.json();
};

// الاستخدام
try {
  const updatedSchool = await updateSchoolLogo('school-uuid-456', logoFile, adminToken);
  console.log('School logo updated:', updatedSchool.logo);
} catch (error) {
  if (error.message.includes('own school')) {
    console.error('You can only update the logo of your own school!');
  }
}
```

#### ✅ باستخدام Next.js (School Settings Page)

```typescript
'use client';

import { useState } from 'react';
import Image from 'next/image';

export default function SchoolLogoUpdate({ schoolId, currentLogo }: { schoolId: string; currentLogo?: string }) {
  const [logo, setLogo] = useState<string | null>(currentLogo || null);
  const [uploading, setUploading] = useState(false);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('logo', file);

      const response = await fetch(`/api/schools/${schoolId}/logo`, {
        method: 'PATCH',
        body: formData,
      });

      if (response.ok) {
        const updatedSchool = await response.json();
        setLogo(updatedSchool.logo);
        alert('School logo updated successfully!');
      } else {
        const error = await response.json();
        alert(`Error: ${error.message}`);
      }
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Failed to upload logo');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        {logo && (
          <Image
            src={logo}
            alt="School Logo"
            width={100}
            height={100}
            className="rounded-lg"
          />
        )}

        <label className="btn btn-primary cursor-pointer">
          {uploading ? 'Uploading...' : 'Change Logo'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleLogoChange}
            disabled={uploading}
          />
        </label>
      </div>
    </div>
  );
}
```

**⚠️ ملاحظات:**

- مدير المدرسة يمكنه تحديث شعار **مدرسته فقط**
- Super Admin يمكنه تحديث شعارات **جميع المدارس**
- الشعار القديم سيتم حذفه تلقائياً

---

## 📊 ملخص الـ Endpoints

| Endpoint            | Method  | من يستطيع الاستخدام                | الوصف                   |
| ------------------- | ------- | ---------------------------------- | ----------------------- |
| `/users/me/avatar`  | `PATCH` | أي مستخدم مسجل                     | المستخدم يحدث صورته     |
| `/users/:id/avatar` | `PATCH` | Admin في نفس المدرسة / Super Admin | المدير يحدث صورة مستخدم |
| `/schools/:id/logo` | `PATCH` | Admin للمدرسة / Super Admin        | تحديث شعار المدرسة      |

---

## 🔒 الصلاحيات والأمان

### Users Avatars

#### `/users/me/avatar` (User updates own photo)

- ✅ **يحتاج:** JWT Token صالح فقط
- ✅ **لا يحتاج:** صلاحيات خاصة
- ✅ **القاعدة:** كل مستخدم يمكنه تحديث صورته

#### `/users/:id/avatar` (Admin updates user photo)

- ✅ **الأدوار المسموحة:** `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`
- ✅ **الصلاحية المطلوبة:** `UPDATE_USERS`
- ⚠️ **القيود:**
  - المدير يمكنه تحديث صور المستخدمين في **مدرسته فقط**
  - Super Admin يمكنه تحديث صور **جميع المستخدمين**

### School Logos

#### `/schools/:id/logo` (Update school logo)

- ✅ **الأدوار المسموحة:** `Superadmin`, `Admin`
- ⚠️ **القيود:**
  - مدير المدرسة (`Admin`) يمكنه تحديث شعار **مدرسته فقط**
  - Super Admin يمكنه تحديث شعارات **جميع المدارس**

---

## 🛡️ التحقق من الصلاحيات

### تحديث صورة مستخدم (Admin)

```javascript
// في الـ Controller
async updateUserAvatar(userId, avatar, currentUserId, adminSchoolId) {
  // 1. جلب بيانات المستخدم المستهدف
  const targetUser = await this.usersService.findOne(userId);

  // 2. التحقق من أن المدير يحدث مستخدم في مدرسته
  if (adminSchoolId && targetUser.schoolId !== adminSchoolId) {
    throw new Error('You can only update users in your own school');
  }

  // 3. رفع الصورة الجديدة
  // 4. تحديث البيانات
  // 5. حذف الصورة القديمة
}
```

### تحديث شعار مدرسة

```javascript
// في الـ Controller
async updateSchoolLogo(schoolId, logo, currentUserId, userSchoolId, roleType) {
  // 1. التحقق: Super Admin يمكنه تحديث أي مدرسة
  if (roleType !== 'Superadmin') {
    // 2. التحقق: المدير يمكنه تحديث مدرسته فقط
    if (userSchoolId !== schoolId) {
      throw new Error('You can only update the logo of your own school');
    }
  }

  // 3. رفع الشعار الجديد
  // 4. تحديث البيانات
  // 5. حذف الشعار القديم
}
```

---

## 🎨 مواصفات الصور المقبولة

### الصيغ المدعومة

- ✅ `image/jpeg` (JPG/JPEG)
- ✅ `image/png` (PNG)
- ✅ `image/jpg` (JPG)
- ✅ `image/webp` (WebP)

### الحد الأقصى للحجم

- 📸 **صور المستخدمين (Avatars):** 2MB
- 🏢 **شعارات المدارس (Logos):** 5MB
- 📄 **الصور العامة:** 5MB

### المعالجة التلقائية

- ✅ **Compression:** ضغط الصور تلقائياً
- ✅ **Thumbnail:** إنشاء صورة مصغرة
- ✅ **Validation:** التحقق من النوع والحجم
- ✅ **Unique Names:** أسماء فريدة باستخدام UUID

---

## 🔄 سير العمل الكامل

### عند تحديث صورة المستخدم

```
1. المستخدم يختار صورة جديدة
   ↓
2. إرسال الصورة إلى PATCH /users/me/avatar
   ↓
3. Backend يتحقق من الصلاحيات
   ↓
4. جلب الصورة القديمة من قاعدة البيانات
   ↓
5. رفع الصورة الجديدة:
   - حفظ الملف في /uploads/users/avatar/
   - إنشاء thumbnail
   - ضغط الصورة
   - حفظ في جدول Uploads
   ↓
6. تحديث جدول Users:
   - image = "new-avatar-url.jpg"
   ↓
7. حذف الصورة القديمة:
   - حذف الملف الفيزيائي
   - Soft delete في جدول Uploads
   ↓
8. إرجاع بيانات المستخدم المحدثة
```

### عند تحديث شعار المدرسة

```
1. المدير/Super Admin يختار شعار جديد
   ↓
2. إرسال الشعار إلى PATCH /schools/:id/logo
   ↓
3. Backend يتحقق من الصلاحيات:
   - Super Admin → OK
   - Admin → يجب أن تكون نفس المدرسة
   ↓
4. جلب الشعار القديم من قاعدة البيانات
   ↓
5. رفع الشعار الجديد:
   - حفظ في /uploads/schools/logo/
   - إنشاء thumbnail
   - ضغط الصورة
   ↓
6. تحديث جدول Schools:
   - logo = "new-logo-url.png"
   ↓
7. حذف الشعار القديم تلقائياً
   ↓
8. إرجاع بيانات المدرسة المحدثة
```

---

## 🐛 معالجة الأخطاء

### أخطاء شائعة

#### 1. ملف غير مدعوم

```json
{
  "statusCode": 400,
  "message": "Invalid file type. Allowed types: image/jpeg, image/png, image/jpg, image/webp"
}
```

**الحل:** استخدم صيغة صورة مدعومة فقط

---

#### 2. حجم الملف كبير جداً

```json
{
  "statusCode": 400,
  "message": "File size exceeds maximum allowed size of 2 MB"
}
```

**الحل:** قلل حجم الصورة قبل الرفع

---

#### 3. لا يوجد ملف

```json
{
  "statusCode": 400,
  "message": "Avatar file is required"
}
```

**الحل:** تأكد من إرسال الملف في الـ `FormData`

---

#### 4. غير مسموح (Admin يحاول تحديث مستخدم في مدرسة أخرى)

```json
{
  "statusCode": 403,
  "message": "You can only update users in your own school"
}
```

**الحل:** فقط Super Admin يمكنه تحديث مستخدمين في مدارس أخرى

---

#### 5. غير مسموح (Admin يحاول تحديث شعار مدرسة أخرى)

```json
{
  "statusCode": 403,
  "message": "You can only update the logo of your own school"
}
```

**الحل:** فقط Super Admin يمكنه تحديث شعارات مدارس أخرى

---

## 📝 أمثلة كاملة

### مثال 1: User Profile Page (Next.js)

```typescript
'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import Image from 'next/image';

export default function UserProfile() {
  const { data: session, update } = useSession();
  const [avatar, setAvatar] = useState(session?.user?.image);
  const [uploading, setUploading] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('File size must be less than 2MB');
      return;
    }

    // Validate file type
    if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
      alert('Only JPEG, PNG, JPG, and WebP images are allowed');
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await fetch('/api/users/me/avatar', {
        method: 'PATCH',
        body: formData,
      });

      if (response.ok) {
        const updatedUser = await response.json();
        setAvatar(updatedUser.image);

        // Update session
        await update({
          ...session,
          user: {
            ...session?.user,
            image: updatedUser.image,
          },
        });

        alert('Avatar updated successfully!');
      } else {
        const error = await response.json();
        alert(`Error: ${error.message}`);
      }
    } catch (error) {
      console.error('Error uploading avatar:', error);
      alert('Failed to upload avatar');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">My Profile</h1>

      <div className="flex items-center gap-4 mb-6">
        {avatar ? (
          <Image
            src={avatar}
            alt="User Avatar"
            width={100}
            height={100}
            className="rounded-full"
          />
        ) : (
          <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center">
            <span className="text-gray-500">No photo</span>
          </div>
        )}

        <label className="btn btn-primary cursor-pointer">
          {uploading ? 'Uploading...' : 'Change Photo'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
            disabled={uploading}
          />
        </label>
      </div>

      <div>
        <p><strong>Name:</strong> {session?.user?.name}</p>
        <p><strong>Email:</strong> {session?.user?.email}</p>
      </div>
    </div>
  );
}
```

---

### مثال 2: Admin User Management (Next.js)

```typescript
'use client';

import { useState } from 'react';
import Image from 'next/image';

interface User {
  id: string;
  fullName: string;
  email: string;
  image?: string;
  schoolId: string;
}

export default function UserManagement({ users: initialUsers }: { users: User[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [uploading, setUploading] = useState<string | null>(null);

  const handleUserAvatarChange = async (userId: string, file: File) => {
    setUploading(userId);

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await fetch(`/api/users/${userId}/avatar`, {
        method: 'PATCH',
        body: formData,
      });

      if (response.ok) {
        const updatedUser = await response.json();

        // Update local state
        setUsers(users.map(u =>
          u.id === userId ? { ...u, image: updatedUser.image } : u
        ));

        alert(`Avatar updated for ${updatedUser.fullName}`);
      } else {
        const error = await response.json();
        alert(`Error: ${error.message}`);
      }
    } catch (error) {
      console.error('Error updating user avatar:', error);
      alert('Failed to update avatar');
    } finally {
      setUploading(null);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">User Management</h1>

      <div className="grid gap-4">
        {users.map(user => (
          <div key={user.id} className="flex items-center gap-4 p-4 border rounded">
            {user.image ? (
              <Image
                src={user.image}
                alt={user.fullName}
                width={50}
                height={50}
                className="rounded-full"
              />
            ) : (
              <div className="w-12 h-12 bg-gray-200 rounded-full" />
            )}

            <div className="flex-1">
              <p className="font-semibold">{user.fullName}</p>
              <p className="text-sm text-gray-500">{user.email}</p>
            </div>

            <label className="btn btn-sm cursor-pointer">
              {uploading === user.id ? 'Uploading...' : 'Change Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUserAvatarChange(user.id, file);
                }}
                disabled={uploading === user.id}
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## ✅ الملخص

### تم إضافة:

1. ✅ `PATCH /users/me/avatar` - المستخدم يحدث صورته
2. ✅ `PATCH /users/:id/avatar` - المدير يحدث صورة مستخدم في مدرسته
3. ✅ `PATCH /schools/:id/logo` - تحديث شعار المدرسة
4. ✅ حذف تلقائي للصور القديمة عند التحديث
5. ✅ التحقق من الصلاحيات حسب الدور والمدرسة
6. ✅ معالجة شاملة للأخطاء

### الميزات:

- 🔒 أمان كامل مع التحقق من الصلاحيات
- 🗑️ حذف تلقائي للصور القديمة
- 📸 ضغط وإنشاء thumbnails
- ✅ Validation للنوع والحجم
- 📝 توثيق كامل في Swagger

---

## 📚 روابط مفيدة

- [دليل رفع الملفات الأساسي](./12-UPLOAD_SYSTEM.md)
- [Swagger Documentation](http://localhost:8000/api/docs)
- [Prisma Schema](../prisma/schema.prisma)

---

**تم التحديث:** 19 أكتوبر 2025
