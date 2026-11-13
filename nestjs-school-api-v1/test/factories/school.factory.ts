/**
 * School Factory
 *
 * Provides helper functions to create test schools
 */

import { PrismaClient, Schools, SchoolStatus } from '@prisma/client';

export class SchoolFactory {
  private static counter = 0;

  /**
   * Create a test school with default or custom data
   */
  static async create(prisma: PrismaClient, overrides?: Partial<Schools>): Promise<Schools> {
    this.counter++;

    const defaultData = {
      name: `Test School ${this.counter}`,
      nameAr: `مدرسة الاختبار ${this.counter}`,
      code: `TEST${String(this.counter).padStart(3, '0')}`,
      contactEmail: `school${this.counter}@test.com`,
      contactPhone: `012345678${String(this.counter).padStart(2, '0')}`,
      address: `Test Address ${this.counter}`,
      status: 'Active' as SchoolStatus,
    };

    return prisma.schools.create({
      data: {
        ...defaultData,
        ...overrides,
      },
    });
  }

  /**
   * Create multiple schools
   */
  static async createMany(
    prisma: PrismaClient,
    count: number,
    overrides?: Partial<Schools>,
  ): Promise<Schools[]> {
    const schools: Schools[] = [];
    for (let i = 0; i < count; i++) {
      schools.push(await this.create(prisma, overrides));
    }
    return schools;
  }

  /**
   * Reset counter
   */
  static resetCounter(): void {
    this.counter = 0;
  }
}
