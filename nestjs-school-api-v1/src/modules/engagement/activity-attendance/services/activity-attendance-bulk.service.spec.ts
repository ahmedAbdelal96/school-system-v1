import { Test, TestingModule } from '@nestjs/testing';
import { ActivityAttendanceBulkService } from './activity-attendance-bulk.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ActivityAttendanceRepository } from '../repositories/activity-attendance.repository';
import { ActivityAttendanceValidationService } from './activity-attendance-validation.service';
import { ActivityAttendanceService } from './activity-attendance.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';
import { CountersService } from '../../../platform/counters/counters.service';

// Mock Dependencies
const mockPrismaService = {
  activityAttendance: {
    findMany: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
  },
  activityRegistrations: {
    findMany: jest.fn().mockResolvedValue([]),
  },
  $transaction: jest.fn((callback) => callback(mockPrismaService)),
};

const mockValidationService = {
  validateBulkLimit: jest.fn(),
  validateActivity: jest.fn(),
};

const mockLogger = {
  setContext: jest.fn(),
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

describe('ActivityAttendanceBulkService', () => {
  let service: ActivityAttendanceBulkService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityAttendanceBulkService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ActivityAttendanceRepository, useValue: {} }, // Not used directly in bulk mark anymore
        { provide: ActivityAttendanceValidationService, useValue: mockValidationService },
        { provide: ActivityAttendanceService, useValue: {} },
        { provide: AppLoggerService, useValue: mockLogger },
        { provide: CountersService, useValue: { incrementCounters: jest.fn() } },
      ],
    }).compile();

    service = module.get<ActivityAttendanceBulkService>(ActivityAttendanceBulkService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  beforeEach(() => {
    mockPrismaService.$transaction.mockImplementation((callback) => callback(mockPrismaService));
    mockPrismaService.activityRegistrations.findMany.mockResolvedValue([
      { studentId: 'student-new', status: 'registered' },
      { studentId: 'student-existing', status: 'registered' },
      { studentId: 's1', status: 'registered' },
    ]);
  });

  describe('markActivityAttendance', () => {
    it('should split students into create and update operations correctly', async () => {
      // Arrange
      const activityId = 'activity-123';
      const date = new Date().toISOString().slice(0, 10);
      const newStudentId = 'student-new';
      const existingStudentId = 'student-existing';
      const existingRecordId = 'record-456';

      const dto = {
        activityId,
        date,
        studentStatuses: {
          [newStudentId]: AttendanceStatus.Present,
          [existingStudentId]: AttendanceStatus.Absent,
        } as Record<string, AttendanceStatus>,
      };

      const currentUser = { schoolId: 'school-1', sub: 'user-1' };

      // Mock FindMany to return only the existing student
      prisma.activityAttendance.findMany.mockResolvedValue([
        { id: existingRecordId, studentId: existingStudentId },
      ]);

      // Act
      const result = await service.markActivityAttendance(dto, currentUser);

      // Assert
      // 1. Validation called
      expect(mockValidationService.validateBulkLimit).toHaveBeenCalledWith(2, 500);

      // 2. FindMany called correctly
      expect(prisma.activityAttendance.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            activityId,
            date: expect.any(Date),
            studentId: { in: [newStudentId, existingStudentId] },
          }),
          select: { id: true, studentId: true, status: true },
        }),
      );

      // 3. Transaction Logic
      // CreateMany called for new student
      expect(prisma.activityAttendance.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            studentId: newStudentId,
            status: AttendanceStatus.Present,
          }),
        ],
      });

      // Update called for existing student
      expect(prisma.activityAttendance.update).toHaveBeenCalledWith({
        where: { id: existingRecordId },
        data: expect.objectContaining({
          status: AttendanceStatus.Absent,
        }),
      });

      // 4. Result
      expect(result.created).toBe(1);
      expect(result.updated).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should handle transaction failure gracefully', async () => {
      // Arrange
      const dto = {
        activityId: 'act-1',
        date: new Date().toISOString().slice(0, 10),
        studentStatuses: { s1: 'Present' },
      };

      prisma.activityAttendance.findMany.mockRejectedValue(new Error('DB Connection Failed'));

      // Act
      const result = await service.markActivityAttendance(dto as any, {
        schoolId: 's1',
        sub: 'u1',
      });

      // Assert
      expect(result.failed).toBe(1);
      expect(result.errors[0]).toContain('Critical Bulk Failure');
    });
  });
});
