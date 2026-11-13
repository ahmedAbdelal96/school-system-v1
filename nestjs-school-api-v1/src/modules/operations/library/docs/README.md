# Library Module

## Overview

نظام شامل لإدارة مكتبة المدرسة، بدءاً من إدارة مجموعة الكتب وحتى تتبع الاستعارات والإرجاعات مع نظام الغرامات.

## Features

- إدارة شاملة لمجموعة الكتب
- نظام استعارة وإرجاع متقدم
- تتبع حالة الكتب والمواعيد
- دعم اللغتين العربية والإنجليزية
- نظام غرامات للتأخير
- تقارير وإحصائيات مفصلة
- واجهات برمجة تطبيق شاملة

## Database Tables

- `LibraryBooks` - إدارة الكتب في المكتبة
- `BorrowRecords` - سجلات الاستعارة والإرجاع

## API Endpoints

### Book Management

- `POST /library/books` - إضافة كتاب جديد
- `GET /library/books` - البحث في الكتب
- `GET /library/books/:id` - تفاصيل كتاب
- `PUT /library/books/:id` - تحديث كتاب
- `PUT /library/books/:id/status` - تحديث حالة الكتاب
- `DELETE /library/books/:id` - حذف كتاب

### Borrowing System

- `POST /library/borrow` - استعارة كتاب
- `PUT /library/return/:recordId` - إرجاع كتاب
- `PUT /library/renew/:recordId` - تجديد الاستعارة
- `GET /library/borrowings` - سجلات الاستعارة
- `GET /library/my-borrowings` - كتبي المستعارة
- `GET /library/student/:studentId/borrowings` - استعارات طالب

### Reports & Statistics

- `GET /library/stats` - إحصائيات المكتبة
- `GET /library/overdue` - الكتب المتأخرة

## Permissions

- `library:books:manage` - إدارة الكتب
- `library:books:read` - قراءة بيانات الكتب
- `library:borrow` - الاستعارة والإرجاع
- `library:borrowings:read` - قراءة سجلات الاستعارة
- `library:stats:read` - قراءة الإحصائيات

## Implementation Details

### Book Management

```typescript
// إضافة كتاب جديد
const book = await libraryService.createBook(
  {
    title: 'Harry Potter',
    titleAr: 'هاري بوتر',
    author: 'J.K. Rowling',
    isbn: '978-0-7475-3269-9',
    available: true,
  },
  schoolId,
);
```

### Borrowing Logic

```typescript
// استعارة كتاب
const borrowRecord = await libraryService.borrowBook(
  {
    bookId: 'book-uuid',
    studentId: 'student-uuid',
  },
  schoolId,
);

// إرجاع كتاب
await libraryService.returnBook(
  recordId,
  {
    returnDate: '2025-11-25',
  },
  schoolId,
);
```

### Fine Calculation

```typescript
// حساب الغرامات تلقائياً
const daysOverdue = calculateDaysOverdue(borrowDate, expectedReturnDate);
const fine = daysOverdue * dailyFineRate; // 1 جنيه يومياً
```

## Usage Examples

### إدارة المكتبة الكاملة:

```typescript
// 1. إضافة كتب
const books = await libraryService.createBook(bookData, schoolId);

// 2. البحث في الكتب
const searchResults = await libraryService.findBooks(
  {
    search: 'Harry Potter',
    available: true,
  },
  schoolId,
);

// 3. استعارة كتاب
const borrowRecord = await libraryService.borrowBook(
  {
    bookId: books[0].id,
    studentId: studentId,
  },
  schoolId,
);

// 4. إرجاع كتاب
await libraryService.returnBook(borrowRecord.id, {}, schoolId);
```

### الاستعلامات الشائعة:

```typescript
// الكتب المتاحة
const availableBooks = await libraryService.findBooks(
  {
    available: true,
  },
  schoolId,
);

// الكتب المتأخرة
const overdueBooks = await libraryService.findBorrowRecords(
  {
    status: 'overdue',
  },
  schoolId,
);

// إحصائيات المكتبة
const stats = await libraryService.getLibraryStats(schoolId);
```

## Integration with Other Modules

### Students Module

```typescript
// إضافة معلومات المكتبة لملف الطالب
student: {
  // ... باقي البيانات
  library: {
    currentBorrowings: 2,
    overdueBooks: 0,
    totalFines: 0,
    borrowingHistory: [...]
  }
}
```

### Notifications Module

```typescript
// إشعار تأخير إرجاع
await notificationsService.notifyUser(
  studentId,
  NotificationType.Library,
  'كتاب متأخر',
  `يرجى إرجاع كتاب "${bookTitle}" في أقرب وقت`,
  { priority: 'Medium' },
);

// إشعار توفر كتاب مطلوب
await notificationsService.notifyUser(
  studentId,
  NotificationType.Library,
  'كتاب متاح',
  `أصبح كتاب "${bookTitle}" متاحاً للاستعارة`,
  { priority: 'Low' },
);
```

### Future: Wallet Module (Fines Payment)

```typescript
// دفع غرامة من محفظة الطالب
await walletService.deductFromWallet(studentId, fineAmount, `غرامة تأخير كتاب: ${bookTitle}`);
```

## Data Validation

### ISBN Validation

- التحقق من صحة رقم ISBN
- عدم تكرار ISBN في نفس المدرسة
- دعم أشكال ISBN-10 و ISBN-13

### Borrowing Rules

- فترة الاستعارة الافتراضية: 14 يوم
- حد أقصى لعدد الكتب المستعارة للطالب الواحد
- عدم السماح باستعارة كتاب غير متاح

### Fine Calculation

- غرامة يومية قابلة للتخصيص
- إمكانية إعفاء من الغرامات
- تتبع دفع الغرامات

## Performance Considerations

### Indexing Strategy

```sql
-- فهرسة للبحث السريع
CREATE INDEX idx_library_books_title ON libraryBooks(title);
CREATE INDEX idx_library_books_author ON libraryBooks(author);
CREATE INDEX idx_library_books_isbn ON libraryBooks(isbn);
CREATE INDEX idx_borrow_records_status_date ON borrowRecords(status, borrowDate);
```

### Caching Strategy

- تخزين إحصائيات المكتبة في الذاكرة المؤقتة
- تخزين قائمة الكتب الشائعة
- تخزين إعدادات الغرامات

## Future Enhancements

### Advanced Features

1. **نظام قوائم الانتظار** - طلب كتب غير متاحة
2. **تطبيقات الموبايل** - تطبيقات للسائقين والطلاب
3. **نظام التقييم** - تقييم الكتب من الطلاب
4. **التكامل مع أنظمة خارجية** - ربط مع مكتبات أخرى
5. **نظام الإشعارات الذكية** - تذكيرات الإرجاع
6. **تحليلات متقدمة** - تحليل أنماط القراءة

### Integration Points

- **Academic Calendar** - جدولة فترات الإجازات
- **Student Wallets** - دفع الغرامات إلكترونياً
- **Transport Module** - ربط مع نظام النقل
- **Notifications** - إشعارات متقدمة

## API Documentation

### Swagger Tags

- جميع endpoints مُوثقة بـ Swagger
- أمثلة للطلبات والاستجابات
- أكواد الأخطاء والرسائل

### Error Handling

- رسائل خطأ واضحة باللغتين
- أكواد HTTP مناسبة
- تسجيل الأخطاء للمراجعة

## Testing Strategy

### Unit Tests

- اختبار منطق الأعمال
- اختبار حساب الغرامات
- اختبار التحقق من صحة البيانات

### Integration Tests

- اختبار تدفق الاستعارة الكامل
- اختبار التكامل مع قاعدة البيانات
- اختبار APIs

### E2E Tests

- سيناريوهات المستخدم الكاملة
- اختبار الأداء تحت ضغط
- اختبار الأمان والصلاحيات

## Deployment Considerations

### Database Migrations

- إنشاء الجداول والفهارس
- إضافة البيانات التجريبية
- نسخ احتياطي قبل التحديث

### Environment Variables

```env
LIBRARY_DEFAULT_BORROW_DAYS=14
LIBRARY_DAILY_FINE_RATE=1.00
LIBRARY_MAX_BOOKS_PER_STUDENT=3
LIBRARY_FINE_GRACE_PERIOD=3
```

### Monitoring

- تتبع استخدام المكتبة
- مراقبة الأداء
- تقارير الأخطاء

## Conclusion

Library Module يوفر نظاماً شاملاً ومتقدماً لإدارة المكتبات المدرسية مع التركيز على سهولة الاستخدام ودقة التتبع. النظام مصمم ليكون قابلاً للتوسع والتكامل مع باقي أنظمة المدرسة.
