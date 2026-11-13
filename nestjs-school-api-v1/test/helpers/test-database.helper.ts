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
  private static prisma: PrismaClient;
  private static isInitialized = false;

  /**
   * Get Prisma client instance for tests
   */
  static getPrismaClient(): PrismaClient {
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
    const prisma = this.getPrismaClient();

    try {
      // Disable foreign key checks temporarily
      await prisma.$executeRawUnsafe('SET session_replication_role = replica;');

      // Get all table names
      const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public';`,
      );

      // Truncate all tables except migrations
      for (const { tablename } of tables) {
        if (tablename !== '_prisma_migrations') {
          await prisma.$executeRawUnsafe(`TRUNCATE TABLE "public"."${tablename}" CASCADE;`);
        }
      }

      // Re-enable foreign key checks
      await prisma.$executeRawUnsafe('SET session_replication_role = DEFAULT;');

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
