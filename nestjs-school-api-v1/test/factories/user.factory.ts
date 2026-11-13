/**
 * User Factory
 *
 * Provides helper functions to create test users with realistic data
 */

import { PrismaClient, Users, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

export class UserFactory {
  private static counter = 0;

  /**
   * Create a test user with default or custom data
   */
  static async create(prisma: PrismaClient, overrides?: Partial<Users>): Promise<Users> {
    this.counter++;

    const defaultData = {
      email: `user${this.counter}@test.com`,
      passwordHash: await bcrypt.hash('password123', 10),
      fullName: `Test User ${this.counter}`,
      phone: `12345678${String(this.counter).padStart(2, '0')}`,
      status: 'Active' as UserStatus,
      emailVerified: true,
    };

    return prisma.users.create({
      data: {
        ...defaultData,
        ...overrides,
      },
    });
  }

  /**
   * Create an admin user
   */
  static async createAdmin(
    prisma: PrismaClient,
    schoolId: string | null,
    roleId: string | null,
    overrides?: Partial<Users>,
  ): Promise<Users> {
    return this.create(prisma, {
      fullName: 'Admin User',
      email: `admin${this.counter}@test.com`,
      ...(schoolId && { schoolId }),
      ...(roleId && { roleId }),
      ...overrides,
    });
  }

  /**
   * Create a teacher user
   */
  static async createTeacher(
    prisma: PrismaClient,
    schoolId: string | null,
    roleId: string | null,
    overrides?: Partial<Users>,
  ): Promise<Users> {
    return this.create(prisma, {
      fullName: 'Teacher User',
      email: `teacher${this.counter}@test.com`,
      ...(schoolId && { schoolId }),
      ...(roleId && { roleId }),
      ...overrides,
    });
  }

  /**
   * Create a student user
   */
  static async createStudent(
    prisma: PrismaClient,
    schoolId: string | null,
    roleId: string | null,
    overrides?: Partial<Users>,
  ): Promise<Users> {
    return this.create(prisma, {
      fullName: 'Student User',
      email: `student${this.counter}@test.com`,
      ...(schoolId && { schoolId }),
      ...(roleId && { roleId }),
      ...overrides,
    });
  }

  /**
   * Create a parent user
   */
  static async createParent(
    prisma: PrismaClient,
    schoolId: string | null,
    roleId: string | null,
    overrides?: Partial<Users>,
  ): Promise<Users> {
    return this.create(prisma, {
      fullName: 'Parent User',
      email: `parent${this.counter}@test.com`,
      ...(schoolId && { schoolId }),
      ...(roleId && { roleId }),
      ...overrides,
    });
  }

  /**
   * Create multiple users
   */
  static async createMany(
    prisma: PrismaClient,
    count: number,
    overrides?: Partial<Users>,
  ): Promise<Users[]> {
    const users: Users[] = [];
    for (let i = 0; i < count; i++) {
      users.push(await this.create(prisma, overrides));
    }
    return users;
  }

  /**
   * Reset counter (useful between test files)
   */
  static resetCounter(): void {
    this.counter = 0;
  }
}
