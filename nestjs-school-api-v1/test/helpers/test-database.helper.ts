/**
 * Test Database Helper
 *
 * Provides utilities for managing test database:
 * - Database setup and teardown
 * - Data seeding
 * - Data cleanup
 * - Transaction management
 */

import { PrismaClient } from '@prisma/client';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class TestDatabaseHelper {
  private static prisma: PrismaClient | undefined;
  private static isInitialized = false;

  /**
   * Destructive integration tests are only allowed against the dedicated,
   * local disposable database. A missing opt-in must fail closed.
   */
  static assertDisposableEnvironment(): void {
    if (process.env.RUN_DB_INTEGRATION !== 'true') {
      throw new Error('RUN_DB_INTEGRATION=true is required for database integration tests');
    }
    if (process.env.ALLOW_DESTRUCTIVE_TEST_DB !== 'true') {
      throw new Error(
        'ALLOW_DESTRUCTIVE_TEST_DB=true is required for destructive test database operations',
      );
    }

    const rawUrl = process.env.DATABASE_URL;
    if (!rawUrl) throw new Error('DATABASE_URL is required for database integration tests');

    let databaseUrl: URL;
    try {
      databaseUrl = new URL(rawUrl);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
    }

    const allowedHosts = new Set(['localhost', '127.0.0.1', '::1']);
    const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\//, ''));
    if (
      databaseUrl.protocol !== 'postgresql:' ||
      !allowedHosts.has(databaseUrl.hostname) ||
      (databaseUrl.port && databaseUrl.port !== '5432') ||
      databaseName !== 'smart_school_system_test'
    ) {
      throw new Error(
        'Destructive integration tests require local PostgreSQL database smart_school_system_test on port 5432',
      );
    }
  }

  static isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Get Prisma client instance for tests
   */
  static getPrismaClient(): PrismaClient {
    this.assertDisposableEnvironment();
    if (!this.prisma) {
      this.prisma = new PrismaClient({
        datasources: {
          db: {
            url: process.env.DATABASE_URL,
          },
        },
        log: process.env.LOG_LEVEL === 'debug' ? ['query', 'error', 'warn'] : ['error'],
      });
    }
    return this.prisma;
  }

  /**
   * Initialize test database
   * - Runs migrations
   * - Sets up initial schema
   */
  static async initialize(): Promise<void> {
    this.assertDisposableEnvironment();
    if (this.isInitialized) {
      return;
    }

    try {
      console.log('🔧 Initializing test database...');

      // Run migrations
      await execAsync('npx prisma migrate deploy', {
        env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
      });

      this.prisma = this.getPrismaClient();
      await this.prisma.$connect();

      this.isInitialized = true;
      console.log('✅ Test database initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize test database:', error);
      throw error;
    }
  }

  /**
   * Clean all data from database
   * Useful for resetting state between tests
   */
  static async cleanup(): Promise<void> {
    this.assertDisposableEnvironment();
    if (!this.isInitialized) return;
    const prisma = this.getPrismaClient();

    try {
      // Get all table names
      const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public';`,
      );

      // Truncate all tables except migrations
      for (const { tablename } of tables) {
        if (tablename !== '_prisma_migrations') {
          const safeTableName = tablename.replace(/"/g, '""');
          await prisma.$executeRawUnsafe(`TRUNCATE TABLE "public"."${safeTableName}" CASCADE;`);
        }
      }

      console.log('🧹 Database cleaned successfully');
    } catch (error) {
      console.error('❌ Failed to cleanup database:', error);
      throw error;
    }
  }

  /**
   * Seed minimal test data
   */
  static async seed(): Promise<any> {
    const prisma = this.getPrismaClient();

    try {
      console.log('🌱 Seeding test data...');

      // Create test school
      const school = await prisma.schools.create({
        data: {
          name: 'Test School',
          nameAr: 'مدرسة الاختبار',
          email: 'test@school.com',
          phone: '1234567890',
          address: 'Test Address',
          status: 'Active',
        },
      });

      // Create Superadmin role
      const superadminRole = await prisma.roles.create({
        data: {
          name: 'Superadmin',
          description: 'Super Administrator with full access',
          isSystem: true,
        },
      });

      // Create Admin role
      const adminRole = await prisma.roles.create({
        data: {
          name: 'Admin',
          description: 'School Administrator',
          isSystem: true,
        },
      });

      // Create Teacher role
      const teacherRole = await prisma.roles.create({
        data: {
          name: 'Teacher',
          description: 'School Teacher',
          isSystem: true,
        },
      });

      // Create Student role
      const studentRole = await prisma.roles.create({
        data: {
          name: 'Student',
          description: 'Student',
          isSystem: true,
        },
      });

      // Create Parent role
      const parentRole = await prisma.roles.create({
        data: {
          name: 'Parent',
          description: 'Parent/Guardian',
          isSystem: true,
        },
      });

      // Create test admin user
      const adminUser = await prisma.users.create({
        data: {
          email: 'admin@test.com',
          passwordHash: '$2b$10$YourHashedPasswordHere', // bcrypt hash of 'password123'
          fullName: 'Test Admin',
          phone: '1234567890',
          roleId: adminRole.id,
          schoolId: school.id,
          emailVerified: true,
        },
      });

      // Create academic year
      const academicYear = await prisma.academicYears.create({
        data: {
          name: 'Academic Year 2024-2025',
          nameAr: 'السنة الدراسية 2024-2025',
          startDate: new Date('2024-09-01'),
          endDate: new Date('2025-06-30'),
          schoolId: school.id,
        },
      });

      console.log('✅ Test data seeded successfully', {
        schoolId: school.id,
        adminUserId: adminUser.id,
        academicYearId: academicYear.id,
      });

      return {
        school,
        roles: {
          superadmin: superadminRole,
          admin: adminRole,
          teacher: teacherRole,
          student: studentRole,
          parent: parentRole,
        },
        adminUser,
        academicYear,
      };
    } catch (error) {
      console.error('❌ Failed to seed test data:', error);
      throw error;
    }
  }

  /**
   * Close database connection
   */
  static async disconnect(): Promise<void> {
    if (this.prisma) {
      await this.prisma.$disconnect();
      this.prisma = undefined;
      this.isInitialized = false;
      console.log('🔌 Database disconnected');
    }
  }

  /**
   * Reset database (cleanup + seed)
   */
  static async reset(): Promise<void> {
    await this.cleanup();
    await this.seed();
  }
}
