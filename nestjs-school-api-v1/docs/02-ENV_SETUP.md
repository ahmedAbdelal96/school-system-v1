# 🔧 Environment Variables Setup

## إنشاء ملف .env

أنشئ ملف `.env` في الروت وضع فيه المتغيرات التالية:

```env
# ===============================================
# SERVER CONFIG
# ===============================================
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

# ===============================================
# DATABASE CONFIG
# ===============================================
# Main Database URL - استبدل username و password و database_name بالقيم الصحيحة
DATABASE_URL="postgresql://postgres:password@localhost:5432/school_system_db?schema=public"

# Shadow Database for Prisma Migrations (Optional)
SHADOW_DATABASE_URL="postgresql://postgres:password@localhost:5432/school_system_shadow"

# ===============================================
# JWT CONFIG
# ===============================================
# غيّر هذه القيم في Production بقيم عشوائية قوية
JWT_ACCESS_SECRET=your-super-secret-jwt-access-key-change-this-in-production
JWT_REFRESH_SECRET=your-super-secret-jwt-refresh-key-change-this-in-production
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# ===============================================
# REDIS CONFIG (for caching & queues)
# ===============================================
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# ===============================================
# EMAIL CONFIG (SMTP)
# ===============================================
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>

# ===============================================
# SECURITY & RATE LIMITING
# ===============================================
THROTTLE_TTL=60
THROTTLE_LIMIT=10

# ===============================================
# LOGGING
# ===============================================
LOG_LEVEL=debug
LOG_DIR=logs

# ===============================================
# CORS
# ===============================================
CORS_ORIGIN=http://localhost:3001,http://localhost:3000
CORS_CREDENTIALS=true

# ===============================================
# FILE UPLOAD
# ===============================================
MAX_FILE_SIZE=5242880
UPLOAD_DIR=uploads

# ===============================================
# FRONTEND URLS
# ===============================================
DASHBOARD_URL=http://localhost:3001
MOBILE_APP_URL=myschoolapp://
```

## 📝 ملاحظات مهمة

1. **DATABASE_URL**:
   - استبدل `postgres` بـ username قاعدة البيانات
   - استبدل `password` بكلمة المرور
   - استبدل `school_system_db` باسم قاعدة البيانات

2. **JWT Secrets**:
   - غيّر القيم في Production باستخدام secrets قوية
   - يمكنك توليدها باستخدام: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

3. **SMTP (Email)**:
   - إذا كنت تستخدم Gmail، فعّل "App Passwords" من إعدادات الحساب
   - [كيفية إنشاء App Password](https://support.google.com/accounts/answer/185833)

4. **Redis**:
   - تأكد من تشغيل Redis على جهازك أو استخدم Redis Cloud

## ⚡ Quick Setup Command

```bash
# نسخ الملف
cp ENV_SETUP.md .env

# ثم عدّل القيم حسب إعداداتك
```
