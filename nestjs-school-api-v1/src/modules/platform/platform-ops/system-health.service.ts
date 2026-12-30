import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Redis from 'ioredis';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { WhatsAppProvider } from '../../../shared/services/message-sender/providers/whatsapp.provider';
import { SmsProvider } from '../../../shared/services/message-sender/providers/sms.provider';
import { EmailProvider } from '../../../shared/services/message-sender/providers/email.provider';

type CheckState = 'ok' | 'degraded' | 'down' | 'not_configured';

export interface Check {
  key: string;
  labelAr: string;
  state: CheckState;
  detailAr: string;
  latencyMs?: number;
}

/**
 * Deep health + honest capability status for the platform owner.
 *
 * Every line says what actually works today and what still needs an
 * account/configuration — no fabricated "operational" claims, and only
 * env key NAMES are ever reported, never values.
 */
@Injectable()
export class SystemHealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly config: ConfigService,
    private readonly whatsapp: WhatsAppProvider,
    private readonly sms: SmsProvider,
    private readonly email: EmailProvider,
  ) {}

  /** Public shallow probe: database reachable or not, nothing else leaks. */
  async shallow() {
    const db = await this.checkDatabase();
    return {
      status: db.state === 'ok' ? 'ok' : 'down',
      time: new Date().toISOString(),
    };
  }

  async deep() {
    const checks: Check[] = [];
    checks.push(await this.checkDatabase());
    checks.push(await this.checkRedisAndQueue());
    checks.push(await this.checkOutbox());
    checks.push(await this.checkMigrations());
    checks.push(this.checkBackup());
    const overall = checks.some((c) => c.state === 'down')
      ? 'down'
      : checks.some((c) => c.state === 'degraded' || c.state === 'not_configured')
        ? 'degraded'
        : 'ok';
    return { status: overall, generatedAt: new Date().toISOString(), checks };
  }

  async capabilities() {
    const wa = this.whatsapp.describe();
    const sms = this.sms.describe();
    const email = this.email.describe();
    const paymobKeys = [
      'PAYMOB_SECRET_KEY',
      'PAYMOB_PUBLIC_KEY',
      'PAYMOB_INTEGRATION_ID',
      'PAYMOB_BASE_URL',
      'PAYMOB_HMAC_SECRET',
    ];
    const moyasarKeys = ['MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY'];
    const missing = (keys: string[]) => keys.filter((k) => !this.config.get<string>(k)?.trim());
    const paymobMissing = missing(paymobKeys);
    const moyasarMissing = missing(moyasarKeys);
    const paymentReady = paymobMissing.length === 0 || moyasarMissing.length === 0;

    const taxCounts = await this.tenantContext.runAsSystem(async () => {
      const [sa, eg] = await Promise.all([
        this.prisma.schoolTaxSettings.count({
          where: { country: 'SA', vatNumber: { not: null } },
        }),
        this.prisma.schoolTaxSettings.count({
          where: { country: 'EG', etaEnabled: true },
        }),
      ]);
      return { sa, eg };
    }, 'capability status tax counts');

    return {
      generatedAt: new Date().toISOString(),
      noteAr:
        'هذه الحالة الحقيقية الآن: ما يعمل فعلًا، وما يحتاج تفعيل حساب أو إعداد قبل أن يعمل. لا شيء هنا ادعاء تسويقي.',
      capabilities: [
        {
          key: 'whatsapp',
          labelAr: 'واتساب لأولياء الأمور',
          state: wa.configured ? 'ready' : 'needs_activation',
          detailAr: wa.configured
            ? `مفعّل عبر ${wa.provider} — القوالب العربية جاهزة والإرسال يخرج من صندوق الصادر.`
            : 'القوالب وصندوق الصادر جاهزان، والإرسال متوقف بأمان حتى تفعيل حساب واتساب أعمال واعتماد القوالب.',
          missingEnvKeys: wa.missingEnvKeys,
        },
        {
          key: 'sms',
          labelAr: 'رسائل SMS',
          state: sms.configured ? 'ready' : 'needs_activation',
          detailAr: sms.configured
            ? `مفعّلة عبر ${sms.provider}.`
            : 'جاهزة برمجيًا ومتوقفة بأمان حتى تفعيل حساب مزوّد SMS.',
          missingEnvKeys: sms.missingEnvKeys,
        },
        {
          key: 'email',
          labelAr: 'البريد الإلكتروني',
          state: email.configured ? 'ready' : 'needs_activation',
          detailAr: email.configured
            ? `مفعّل عبر ${email.provider}.`
            : 'جاهز برمجيًا ومتوقف بأمان حتى إعداد حساب بريد الإرسال.',
          missingEnvKeys: email.missingEnvKeys,
        },
        {
          key: 'online_payment',
          labelAr: 'دفع الرسوم إلكترونيًا',
          state: paymentReady ? 'ready' : 'needs_activation',
          detailAr: paymentReady
            ? 'بوابة دفع مهيأة؛ التحصيل اليدوي عند الكاشير يعمل دائمًا بالتوازي.'
            : 'التحصيل اليدوي عند الكاشير يعمل. الدفع الإلكتروني (Paymob لمصر / Moyasar للخليج) جاهز برمجيًا ويفشل بأمان برسالة عربية حتى تفعيل حساب البوابة.',
          missingEnvKeys: paymentReady
            ? []
            : [
                ...paymobMissing.map((k) => `${k} (Paymob)`),
                ...moyasarMissing.map((k) => `${k} (Moyasar)`),
              ],
        },
        {
          key: 'server_pdf',
          labelAr: 'PDF من الخادم',
          state: this.config.get<string>('PDF_RENDERER_URL') ? 'ready' : 'needs_activation',
          detailAr: this.config.get<string>('PDF_RENDERER_URL')
            ? 'محوّل PDF خادمي مهيأ.'
            : 'الطباعة وPDF من المتصفح يعملان بهوية المدرسة. توليد PDF على الخادم (للإرسال التلقائي كمرفق) غير مهيأ بعد — لا ندّعيه.',
          missingEnvKeys: this.config.get<string>('PDF_RENDERER_URL') ? [] : ['PDF_RENDERER_URL'],
        },
        {
          key: 'zatca',
          labelAr: 'فوترة ZATCA (السعودية)',
          state: 'partial',
          detailAr: `المرحلة الأولى تعمل: فاتورة ضريبية مبسطة برمز QR متوافق، مع معاملة السعودي/غير السعودي إعدادًا لكل مدرسة (${taxCounts.sa} مدرسة سعودية برقم ضريبي مضبوط). الربط المباشر بمنصة فاتورة (المرحلة الثانية: توقيع وإرسال واعتماد) غير منفذ بعد.`,
          missingEnvKeys: [],
        },
        {
          key: 'eta',
          labelAr: 'فوترة ETA (مصر)',
          state: 'partial',
          detailAr: `جاهزية فقط: مستند JSON داخلي بهوية البائع للمراجعة (${taxCounts.eg} مدرسة مفعّلة الإعداد). لا يتم إرسال أي مستند إلى مصلحة الضرائب تلقائيًا، والتكامل الرسمي يحتاج حساب ETA وشهادة توقيع.`,
          missingEnvKeys: [],
        },
        {
          key: 'backup',
          labelAr: 'النسخ الاحتياطي والاستعادة',
          state: this.latestBackup() ? 'ready' : 'needs_activation',
          detailAr: this.latestBackup()
            ? `آخر نسخة موجودة: ${this.latestBackup()!.name} (${this.latestBackup()!.at}).`
            : 'سكربتات النسخ والاستعادة موجودة ومختبَرة محليًا (scripts/backup). لم تُجدول بعد على خادم إنتاج ولم تُضبط وجهة خارجية.',
          missingEnvKeys: [],
        },
      ],
    };
  }

  // ------------------------------------------------------------------ checks
  private async checkDatabase(): Promise<Check> {
    const started = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        key: 'database',
        labelAr: 'قاعدة البيانات',
        state: 'ok',
        detailAr: 'تستجيب.',
        latencyMs: Date.now() - started,
      };
    } catch (error) {
      return {
        key: 'database',
        labelAr: 'قاعدة البيانات',
        state: 'down',
        detailAr: `لا تستجيب: ${error instanceof Error ? error.message.slice(0, 200) : 'خطأ غير معروف'}`,
        latencyMs: Date.now() - started,
      };
    }
  }

  private async checkRedisAndQueue(): Promise<Check> {
    const host = this.config.get<string>('redis.host', 'localhost');
    const port = this.config.get<number>('redis.port', 6379);
    const password = this.config.get<string>('redis.password');
    const redis = new Redis({
      host,
      port,
      password: password || undefined,
      lazyConnect: true,
      connectTimeout: 2000,
      commandTimeout: 2000,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    const started = Date.now();
    try {
      await redis.connect();
      await redis.ping();
      // Bull queue depth for the notifications queue (waiting + delayed + failed).
      const [waiting, delayed, failed] = await Promise.all([
        redis.llen('bull:notifications:wait'),
        redis.zcard('bull:notifications:delayed'),
        redis.zcard('bull:notifications:failed'),
      ]);
      const stuck = failed > 0;
      return {
        key: 'redis_queue',
        labelAr: 'Redis وطابور الإشعارات',
        state: stuck ? 'degraded' : 'ok',
        detailAr: `متصل. الطابور: بانتظار التنفيذ ${waiting}، مؤجلة ${delayed}، فاشلة ${failed}.`,
        latencyMs: Date.now() - started,
      };
    } catch {
      return {
        key: 'redis_queue',
        labelAr: 'Redis وطابور الإشعارات',
        state: 'not_configured',
        detailAr: `غير متاح على ${host}:${port} — الإشعارات المجدولة والطوابير لن تعمل حتى تشغيل Redis. بقية النظام يعمل.`,
        latencyMs: Date.now() - started,
      };
    } finally {
      redis.disconnect();
    }
  }

  private async checkOutbox(): Promise<Check> {
    try {
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const counts = await this.tenantContext.runAsSystem(async () => {
        const [pending, stuckPending, failed, notConfigured] = await Promise.all([
          this.prisma.outboxEvents.count({ where: { status: 'Pending' } }),
          this.prisma.outboxEvents.count({
            where: { status: 'Pending', createdAt: { lt: hourAgo } },
          }),
          this.prisma.outboxEvents.count({
            where: { status: { in: ['Failed', 'DeadLetter'] } },
          }),
          this.prisma.outboxEvents.count({ where: { status: 'NotConfigured' } }),
        ]);
        return { pending, stuckPending, failed, notConfigured };
      }, 'health outbox counts');
      const degraded = counts.stuckPending > 0 || counts.failed > 0;
      return {
        key: 'outbox',
        labelAr: 'صندوق الصادر (رسائل وإشعارات)',
        state: degraded ? 'degraded' : 'ok',
        detailAr: `قيد الانتظار ${counts.pending} (منها ${counts.stuckPending} عالقة منذ أكثر من ساعة)، فاشلة ${counts.failed}، بانتظار تفعيل قناة ${counts.notConfigured}.`,
      };
    } catch (error) {
      return {
        key: 'outbox',
        labelAr: 'صندوق الصادر (رسائل وإشعارات)',
        state: 'down',
        detailAr: `تعذر الفحص: ${error instanceof Error ? error.message.slice(0, 200) : 'خطأ غير معروف'}`,
      };
    }
  }

  private async checkMigrations(): Promise<Check> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ count: bigint; failed: bigint }>>`
        SELECT COUNT(*)::bigint AS count,
               COUNT(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::bigint AS failed
        FROM "_prisma_migrations"`;
      const applied = Number(rows[0]?.count ?? 0);
      const failed = Number(rows[0]?.failed ?? 0);
      let folders = 0;
      try {
        folders = readdirSync(join(process.cwd(), 'prisma', 'migrations'), {
          withFileTypes: true,
        }).filter((e) => e.isDirectory()).length;
      } catch {
        folders = 0;
      }
      if (failed > 0) {
        return {
          key: 'migrations',
          labelAr: 'ترحيلات قاعدة البيانات',
          state: 'down',
          detailAr: `يوجد ${failed} ترحيل غير مكتمل — أصلحه قبل أي نشر.`,
        };
      }
      if (folders > 0 && applied < folders) {
        return {
          key: 'migrations',
          labelAr: 'ترحيلات قاعدة البيانات',
          state: 'degraded',
          detailAr: `مطبق ${applied} من ${folders} ترحيل — شغّل prisma migrate deploy.`,
        };
      }
      return {
        key: 'migrations',
        labelAr: 'ترحيلات قاعدة البيانات',
        state: 'ok',
        detailAr: `مطبق ${applied} ترحيل، لا ترحيلات عالقة.`,
      };
    } catch {
      return {
        key: 'migrations',
        labelAr: 'ترحيلات قاعدة البيانات',
        state: 'not_configured',
        detailAr: 'جدول الترحيلات غير موجود — القاعدة لم تُهيأ بـ prisma migrate deploy بعد.',
      };
    }
  }

  private latestBackup(): { name: string; at: string } | null {
    const dir = this.config.get<string>('BACKUP_DIR') || process.env.BACKUP_DIR;
    if (!dir) return null;
    try {
      const files = readdirSync(dir)
        .filter((f) => f.endsWith('.dump') || f.endsWith('.sql.gz'))
        .map((f) => ({ name: f, mtime: statSync(join(dir, f)).mtime }))
        .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
      if (!files.length) return null;
      return {
        name: files[0].name,
        at: files[0].mtime.toISOString().slice(0, 16).replace('T', ' '),
      };
    } catch {
      return null;
    }
  }

  private checkBackup(): Check {
    const latest = this.latestBackup();
    if (!latest) {
      return {
        key: 'backup',
        labelAr: 'النسخ الاحتياطي',
        state: 'not_configured',
        detailAr:
          'لا نسخة في مجلد BACKUP_DIR (أو غير مضبوط). السكربتات جاهزة في scripts/backup — جدوِلها واضبط وجهة خارجية قبل الإنتاج.',
      };
    }
    const ageHours = (Date.now() - new Date(latest.at).getTime()) / 3_600_000;
    return {
      key: 'backup',
      labelAr: 'النسخ الاحتياطي',
      state: ageHours > 48 ? 'degraded' : 'ok',
      detailAr: `آخر نسخة ${latest.name} بتاريخ ${latest.at}.`,
    };
  }
}
