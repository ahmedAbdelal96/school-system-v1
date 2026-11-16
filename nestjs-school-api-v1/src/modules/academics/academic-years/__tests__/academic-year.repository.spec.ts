import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearRepository } from '../repositories/academic-year.repository';
import { PrismaService } from '../../../../database/prisma/prisma.service';

/**
 * Academic Year Repository Unit Tests
 *
 * **Testing Strategy**:
 * - Mock PrismaService (don't hit real database)
 * - Test each repository method in isolation
 * - Verify correct Prisma methods are called with correct arguments
 *
 * **Benefits of Repository Pattern for Testing**:
 * ✅ Service tests can mock repository (don't need to mock Prisma)
 * ✅ Repository tests focus on query logic only
 * ✅ Easy to test edge cases (null handling, include patterns)
 */
describe('AcademicYearRepository', () => {
  let repository: AcademicYearRepository;
  let prisma: PrismaService;

  // Mock data
  const mockAcademicYear = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: '2023-2024',
    nameAr: '2023-2024',
    startDate: new Date('2023-09-01'),
    endDate: new Date('2024-06-30'),
    schoolId: 'school-123',
    createdAt: new Date(),
    updatedAt: new Date(),
    schools: {
      id: 'school-123',
      name: 'Test School',
      nameAr: 'مدرسة اختبار',
    },
  };

  beforeEach(async () => {
    // Create testing module with mocked PrismaService
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearRepository,
        {
          provide: PrismaService,
          useValue: {
            academicYears: {
              create: jest.fn(),
              findUnique: jest.fn(),
              findMany: jest.fn(),
              findFirst: jest.fn(),
              count: jest.fn(),
              update: jest.fn(),
              delete: jest.fn(),
            },
            schools: {
              count: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    repository = module.get<AcademicYearRepository>(AcademicYearRepository);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('create', () => {
    it('should create academic year with correct include pattern', async () => {
      // Arrange
      const createData = {
        name: '2023-2024',
        nameAr: '2023-2024',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2024-06-30'),
        schools: { connect: { id: 'school-123' } },
      };

      jest.spyOn(prisma.academicYears, 'create').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.create(createData);

      // Assert
      expect(prisma.academicYears.create).toHaveBeenCalledWith({
        data: createData,
        include: {
          schools: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      });
      expect(result).toEqual(mockAcademicYear);
    });
  });

  describe('findById', () => {
    it('should find academic year by ID with include', async () => {
      // Arrange
      const id = '123e4567-e89b-12d3-a456-426614174000';
      jest.spyOn(prisma.academicYears, 'findUnique').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.findById(id);

      // Assert
      expect(prisma.academicYears.findUnique).toHaveBeenCalledWith({
        where: { id },
        include: {
          schools: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      });
      expect(result).toEqual(mockAcademicYear);
    });

    it('should return null if not found', async () => {
      // Arrange
      jest.spyOn(prisma.academicYears, 'findUnique').mockResolvedValue(null);

      // Act
      const result = await repository.findById('non-existent-id');

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('findCurrentYear', () => {
    it('should find current academic year correctly', async () => {
      // Arrange
      const schoolId = 'school-123';
      jest.spyOn(prisma.academicYears, 'findFirst').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.findCurrentYear(schoolId);

      // Assert
      const callArgs = (prisma.academicYears.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArgs.where.schoolId).toBe(schoolId);
      expect(callArgs.where.startDate).toHaveProperty('lte');
      expect(callArgs.where.endDate).toHaveProperty('gte');
      expect(result).toEqual(mockAcademicYear);
    });
  });

  describe('findOverlappingYear', () => {
    it('should find an enclosing overlap with inclusive endpoint predicates', async () => {
      // Arrange
      const schoolId = 'school-123';
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      jest.spyOn(prisma.academicYears, 'findFirst').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.findOverlappingYear(schoolId, startDate, endDate);

      // Assert
      const callArgs = (prisma.academicYears.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArgs.where.schoolId).toBe(schoolId);
      expect(callArgs.where.AND).toEqual(
        expect.arrayContaining([{ startDate: { lte: endDate } }, { endDate: { gte: startDate } }]),
      );
      expect(result).toEqual(mockAcademicYear);
    });

    it('should exclude specific ID when provided', async () => {
      // Arrange
      const schoolId = 'school-123';
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      const excludeId = 'exclude-123';
      jest.spyOn(prisma.academicYears, 'findFirst').mockResolvedValue(null);

      // Act
      await repository.findOverlappingYear(schoolId, startDate, endDate, excludeId);

      // Assert
      const callArgs = (prisma.academicYears.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArgs.where.id).toEqual({ not: excludeId });
    });
  });

  describe('schoolExists', () => {
    it('should return true if school exists', async () => {
      // Arrange
      jest.spyOn(prisma.schools, 'count').mockResolvedValue(1);

      // Act
      const result = await repository.schoolExists('school-123');

      // Assert
      expect(result).toBe(true);
      expect(prisma.schools.count).toHaveBeenCalledWith({
        where: { id: 'school-123' },
      });
    });

    it('should return false if school does not exist', async () => {
      // Arrange
      jest.spyOn(prisma.schools, 'count').mockResolvedValue(0);

      // Act
      const result = await repository.schoolExists('non-existent');

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('count', () => {
    it('should count academic years with filter', async () => {
      // Arrange
      const where = { schoolId: 'school-123' };
      jest.spyOn(prisma.academicYears, 'count').mockResolvedValue(5);

      // Act
      const result = await repository.count(where);

      // Assert
      expect(prisma.academicYears.count).toHaveBeenCalledWith({
        where: { ...where, deletedAt: null },
      });
      expect(result).toBe(5);
    });
  });

  describe('update', () => {
    it('should update academic year with include', async () => {
      // Arrange
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const updateData = { name: 'Updated Name' };
      jest.spyOn(prisma.academicYears, 'update').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.update(id, updateData);

      // Assert
      expect(prisma.academicYears.update).toHaveBeenCalledWith({
        where: { id },
        data: updateData,
        include: {
          schools: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      });
      expect(result).toEqual(mockAcademicYear);
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete academic year', async () => {
      // Arrange
      const id = '123e4567-e89b-12d3-a456-426614174000';
      jest.spyOn(prisma.academicYears, 'delete').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await repository.hardDelete(id);

      // Assert
      expect(prisma.academicYears.delete).toHaveBeenCalledWith({
        where: { id },
      });
      expect(result).toEqual(mockAcademicYear);
    });
  });
});
