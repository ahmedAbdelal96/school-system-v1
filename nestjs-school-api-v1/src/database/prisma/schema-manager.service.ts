import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * SchemaManagerService
 * - يدير الـ schemas المنفصلة لكل مدرسة
 * - ينشئ schema جديد عند تسجيل مدرسة
 * - يوفر Prisma Client خاص بكل مدرسة
 * - يدير الـ backups والـ migrations
 */
@Injectable()
export class SchemaManagerService {
  private readonly logger = new Logger(SchemaManagerService.name);
  private readonly clientCache = new Map<string, PrismaClient>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * إنشاء schema جديد لمدرسة
   * يتم استدعاء هذه الدالة عند تسجيل مدرسة جديدة
   */
  async createSchoolSchema(schoolId: string): Promise<void> {
    const schemaName = this.getSchemaName(schoolId);

    try {
      this.logger.log(`Creating schema: ${schemaName}`);

      // 1. إنشاء الـ schema

      await this.prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);

      this.logger.log(`✅ Schema ${schemaName} created successfully`);

      // 2. تطبيق الـ migrations على الـ schema الجديد
      await this.runMigrationsOnSchema(schemaName);

      // 3. إضافة بيانات أولية (seed)
      await this.seedSchoolData(schemaName);

      this.logger.log(`✅ Schema ${schemaName} is ready with initial data`);
    } catch (error) {
      this.logger.error(`❌ Failed to create schema ${schemaName}`, error);
      throw error;
    }
  }

  /**
   * حذف schema مدرسة (عند إلغاء الاشتراك)
   * ⚠️ خطر! يحذف كل بيانات المدرسة
   */
  async dropSchoolSchema(schoolId: string): Promise<void> {
    const schemaName = this.getSchemaName(schoolId);

    try {
      this.logger.warn(`Dropping schema: ${schemaName}`);

      // 1. عمل backup قبل الحذف
      await this.backupSchoolSchema(schoolId);

      // 2. حذف الـ schema

      await this.prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);

      // 3. إزالة من الـ cache
      this.clientCache.delete(schemaName);

      this.logger.log(`✅ Schema ${schemaName} dropped successfully`);
    } catch (error) {
      this.logger.error(`❌ Failed to drop schema ${schemaName}`, error);
      throw error;
    }
  }

  /**
   * عمل backup لـ schema مدرسة
   */
  async backupSchoolSchema(schoolId: string): Promise<string> {
    const schemaName = this.getSchemaName(schoolId);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `./backups/${schemaName}_${timestamp}.sql`;

    try {
      this.logger.log(`Creating backup for ${schemaName}...`);

      // استخدام pg_dump لعمل backup
      const dbUrl = process.env.DATABASE_URL || '';
      const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+?)\?/);

      if (!match) {
        throw new InternalServerErrorException('Invalid DATABASE_URL format');
      }

      const [, user, password, host, port, database] = match;

      const command = `pg_dump -h ${host} -p ${port} -U ${user} -n ${schemaName} ${database} > ${backupPath}`;

      await execAsync(command, {
        env: { ...process.env, PGPASSWORD: password },
      });

      this.logger.log(`✅ Backup created: ${backupPath}`);
      return backupPath;
    } catch (error) {
      this.logger.error(`❌ Failed to backup schema ${schemaName}`, error);
      throw error;
    }
  }

  /**
   * الحصول على Prisma Client خاص بمدرسة معينة
   * يستخدم cache لتحسين الأداء
   */
  getClientForSchool(schoolId: string): PrismaClient {
    const schemaName = this.getSchemaName(schoolId);

    // التحقق من الـ cache أولاً
    if (this.clientCache.has(schemaName)) {
      return this.clientCache.get(schemaName)!;
    }

    // إنشاء client جديد
    const dbUrl = process.env.DATABASE_URL || '';

    const client = new PrismaClient({
      datasources: {
        db: {
          url: dbUrl.replace('schema=public', `schema=${schemaName}`),
        },
      },
    }) as PrismaClient;

    // حفظ في الـ cache
    this.clientCache.set(schemaName, client);

    return client;
  }

  /**
   * التحقق من وجود schema لمدرسة
   */
  async schemaExists(schoolId: string): Promise<boolean> {
    const schemaName = this.getSchemaName(schoolId);

    try {
      const result = await this.prisma.$queryRawUnsafe<{ exists: boolean }[]>(
        `SELECT EXISTS(
          SELECT 1 FROM information_schema.schemata 
          WHERE schema_name = $1
        ) as exists`,
        schemaName,
      );

      return result[0]?.exists || false;
    } catch (error) {
      this.logger.error(`Failed to check if schema ${schemaName} exists`, error);
      return false;
    }
  }

  /**
   * الحصول على قائمة كل الـ schemas للمدارس
   */
  async listAllSchoolSchemas(): Promise<string[]> {
    try {
      const result = await this.prisma.$queryRawUnsafe<{ schema_name: string }[]>(
        `SELECT schema_name 
         FROM information_schema.schemata 
         WHERE schema_name LIKE 'school_%'`,
      );

      return result.map((r) => r.schema_name);
    } catch (error) {
      this.logger.error('Failed to list school schemas', error);
      return [];
    }
  }

  /**
   * تطبيق الـ migrations على schema معين
   */
  private async runMigrationsOnSchema(schemaName: string): Promise<void> {
    try {
      this.logger.log(`Running migrations on ${schemaName}...`);

      // نستخدم prisma migrate deploy مع تعديل الـ DATABASE_URL
      const dbUrl = process.env.DATABASE_URL || '';
      const modifiedUrl = dbUrl.replace('schema=public', `schema=${schemaName}`);

      await execAsync(`npx prisma migrate deploy`, {
        env: { ...process.env, DATABASE_URL: modifiedUrl },
      });

      this.logger.log(`✅ Migrations applied to ${schemaName}`);
    } catch (error) {
      this.logger.error(`Failed to run migrations on ${schemaName}`, error);
      throw error;
    }
  }

  /**
   * إضافة بيانات أولية لمدرسة جديدة
   */
  private async seedSchoolData(schemaName: string): Promise<void> {
    try {
      this.logger.log(`Seeding initial data for ${schemaName}...`);

      // Get client for seeding (uncomment when needed)
      // const client = this.getClientForSchool(schemaName.replace('school_', ''));

      // مثال: إضافة Roles أساسية
      // await client.roles.createMany({
      //   data: [
      //     { name: 'ADMIN', description: 'Administrator' },
      //     { name: 'TEACHER', description: 'Teacher' },
      //     { name: 'STUDENT', description: 'Student' },
      //     { name: 'PARENT', description: 'Parent' },
      //   ],
      //   skipDuplicates: true,
      // });

      await Promise.resolve(); // Placeholder for future seeding logic

      this.logger.log(`✅ Initial data seeded for ${schemaName}`);
    } catch (error) {
      this.logger.warn(`Failed to seed data for ${schemaName} (might be intentional)`, error);
    }
  }

  /**
   * تحويل schoolId إلى schema name
   */
  private getSchemaName(schoolId: string): string {
    // The schema name is interpolated into DDL (CREATE/DROP SCHEMA), which
    // cannot bind parameters. Only a canonical UUID may ever reach that
    // interpolation; anything else is rejected before it can break quoting.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(schoolId)) {
      throw new InternalServerErrorException('Invalid school id for schema operation');
    }
    return `school_${schoolId}`;
  }

  /**
   * تنظيف الـ cache عند الحاجة
   */
  async clearCache(): Promise<void> {
    for (const client of this.clientCache.values()) {
      await client.$disconnect();
    }
    this.clientCache.clear();
    this.logger.log('Schema cache cleared');
  }

  /**
   * إغلاق كل الـ connections عند إيقاف التطبيق
   */
  async onModuleDestroy() {
    await this.clearCache();
  }
}
