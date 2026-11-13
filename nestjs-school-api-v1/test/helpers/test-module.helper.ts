/**
 * Test Module Helper
 *
 * Provides utilities for creating NestJS testing modules
 * with proper mocking and dependency injection
 */

import { Test, TestingModule } from '@nestjs/testing';
import { ModuleMetadata } from '@nestjs/common';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from './test-database.helper';

export class TestModuleHelper {
  /**
   * Create a testing module with PrismaService mocked
   */
  static async createTestingModule(metadata: ModuleMetadata): Promise<TestingModule> {
    const moduleRef = await Test.createTestingModule(metadata).compile();
    return moduleRef;
  }

  /**
   * Create a testing module with real PrismaService (for integration tests)
   */
  static async createIntegrationTestingModule(metadata: ModuleMetadata): Promise<TestingModule> {
    const prisma = TestDatabaseHelper.getPrismaClient();

    const moduleRef = await Test.createTestingModule({
      ...metadata,
      providers: [
        ...(metadata.providers || []),
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    return moduleRef;
  }

  /**
   * Create a mock for PrismaService
   */
  static createPrismaMock() {
    return {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      school: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      role: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      academicYear: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      student: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      teacher: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      grade: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      exam: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(),
      $connect: jest.fn(),
      $disconnect: jest.fn(),
      $executeRaw: jest.fn(),
      $executeRawUnsafe: jest.fn(),
      $queryRaw: jest.fn(),
      $queryRawUnsafe: jest.fn(),
    };
  }
}
