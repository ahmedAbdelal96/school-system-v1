# النسخ الاحتياطي والاستعادة — Backup & Restore

## النسخ (يوميًا على الأقل)

```bash
DATABASE_URL=postgresql://user:pass@host:5432/school \
BACKUP_DIR=/var/backups/school BACKUP_KEEP=14 \
./scripts/backup/backup.sh
```

- نسخة مضغوطة بصيغة PostgreSQL custom، تُكتب مؤقتًا ولا تُعتمد إلا بعد
  التحقق منها بـ `pg_restore --list`.
- ملف `.sha256` بجانب كل نسخة للتحقق من سلامتها.
- تدوير تلقائي: الاحتفاظ بأحدث `BACKUP_KEEP` نسخة (الافتراضي 14).
- لا أسرار في السكربتات؛ الاتصال من `DATABASE_URL` فقط.

جدولة مقترحة (cron على خادم الإنتاج — يضبطها صاحب المنصة):

```cron
15 2 * * *  cd /srv/school/nestjs-school-api-v1 && DATABASE_URL=... BACKUP_DIR=/var/backups/school ./scripts/backup/backup.sh >> /var/log/school-backup.log 2>&1
```

انسخ مجلد النسخ إلى وجهة خارجية (تخزين كائنات/خادم آخر) — نسخة على نفس
القرص لا تحمي من فقدان الخادم. صفحة حالة المنصة تعرض عمر آخر نسخة من
`BACKUP_DIR`.

## الاستعادة (إلى قاعدة جديدة)

```bash
./scripts/backup/restore.sh /var/backups/school/school-20261230T021500Z.dump \
  postgresql://user:pass@host:5432/school_restored
```

- يتحقق من الـ checksum ومن سلامة الأرشيف قبل أي شيء.
- ينشئ قاعدة الهدف إن لم توجد، ويرفض الاستعادة فوق قاعدة فيها جداول
  إلا بـ `FORCE=1` صراحة.
- بعد الاستعادة: شغّل `npx prisma migrate deploy` على القاعدة المستعادة
  لضمان وصولها لآخر ترحيل، ثم قارن عدّات الجداول الأساسية قبل التحويل.

## إثبات محلي

تم إثبات الدورة كاملة محليًا على PostgreSQL: بذر بيانات، نسخ، استعادة
لقاعدة جديدة، ومطابقة عدّات (انظر اختبار التكامل
`test/integration/platform-ops-local.integration.spec.ts` وملاحظات التسليم).
