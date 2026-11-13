import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { AcademicYearValidationService } from '../services/academic-year-validation.service';
import { AcademicYearRepository } from '../repositories/academic-year.repository';

/**
 * Academic Year Validation Service Unit Tests
 *
 * **Testing Strategy**:
 * - Mock AcademicYearRepository
 * - Test each validation rule in isolation
 * - Verify correct exceptions are thrown
 * - Test business logic without database
 *
 * **Benefits**:
 * ✅ Business rules are tested independently
 * ✅ Easy to test edge cases
 * ✅ Fast tests (no database)
 * ✅ Clear documentation of business rules
 */
describe('AcademicYearValidationService', () => {
  let validator: AcademicYearValidationService;
  let repository: AcademicYearRepository;

  const mockAcademicYear = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: '2023-2024',
    nameAr: '2023-2024',
    startDate: new Date('2023-09-01'),
    endDate: new Date('2024-06-30'),
    schoolId: 'school-123',
    schools: {
      id: 'school-123',
      name: 'Test School',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearValidationService,
        {
          provide: AcademicYearRepository,
          useValue: {
            schoolExists: jest.fn(),
            findById: jest.fn(),
            findOverlappingYear: jest.fn(),
          },
        },
      ],
    }).compile();

    validator = module.get<AcademicYearValidationService>(AcademicYearValidationService);
    repository = module.get<AcademicYearRepository>(AcademicYearRepository);
  });

  describe('validateSchoolExists', () => {
    it('should pass if school exists', async () => {
      // Arrange
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(true);

      // Act & Assert
      await expect(validator.validateSchoolExists('school-123')).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if school does not exist', async () => {
      // Arrange
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(false);

      // Act & Assert
      await expect(validator.validateSchoolExists('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      await expect(validator.validateSchoolExists('non-existent')).rejects.toThrow(
        'School with ID non-existent not found',
      );
    });
  });

  describe('validateDateRange', () => {
    it('should pass for valid date range', () => {
      // Arrange
      const startDate = new Date('2023-09-01');
      const endDate = new Date('2024-06-30');

      // Act & Assert
      expect(() => validator.validateDateRange(startDate, endDate)).not.toThrow();
    });

    it('should throw if start date is after end date', () => {
      // Arrange
      const startDate = new Date('2024-06-30');
      const endDate = new Date('2023-09-01');

      // Act & Assert
      expect(() => validator.validateDateRange(startDate, endDate)).toThrow(BadRequestException);
      expect(() => validator.validateDateRange(startDate, endDate)).toThrow(
        'Start date must be before end date',
      );
    });

    it('should throw if start date equals end date', () => {
      // Arrange
      const sameDate = new Date('2023-09-01');

      // Act & Assert
      expect(() => validator.validateDateRange(sameDate, sameDate)).toThrow(BadRequestException);
    });

    it('should throw if date span exceeds 2 years', () => {
      // Arrange
      const startDate = new Date('2023-09-01');
      const endDate = new Date('2026-09-01'); // 3 years

      // Act & Assert
      expect(() => validator.validateDateRange(startDate, endDate)).toThrow(BadRequestException);
      expect(() => validator.validateDateRange(startDate, endDate)).toThrow(
        'Academic year span cannot exceed 2 years',
      );
    });

    it('should throw if dates are invalid', () => {
      // Arrange
      const invalidDate = new Date('invalid');

      // Act & Assert
      expect(() => validator.validateDateRange(invalidDate, new Date())).toThrow(
        BadRequestException,
      );
      expect(() => validator.validateDateRange(invalidDate, new Date())).toThrow(
        'Invalid date format',
      );
    });
  });

  describe('validateNoOverlap', () => {
    it('should pass if no overlapping year exists', async () => {
      // Arrange
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(null);

      // Act & Assert
      await expect(
        validator.validateNoOverlap('school-123', new Date('2024-09-01'), new Date('2025-06-30')),
      ).resolves.toBeUndefined();
    });

    it('should throw ConflictException if overlapping year exists', async () => {
      // Arrange
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(mockAcademicYear as any);

      // Act & Assert
      await expect(
        validator.validateNoOverlap('school-123', new Date('2024-01-01'), new Date('2024-12-31')),
      ).rejects.toThrow(ConflictException);

      await expect(
        validator.validateNoOverlap('school-123', new Date('2024-01-01'), new Date('2024-12-31')),
      ).rejects.toThrow(/overlaps with existing year/);
    });

    it('should call repository with correct excludeId', async () => {
      // Arrange
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(null);
      const excludeId = 'exclude-123';

      // Act
      await validator.validateNoOverlap(
        'school-123',
        new Date('2024-09-01'),
        new Date('2025-06-30'),
        excludeId,
      );

      // Assert
      expect(repository.findOverlappingYear).toHaveBeenCalledWith(
        'school-123',
        expect.any(Date),
        expect.any(Date),
        excludeId,
      );
    });
  });

  describe('validateExists', () => {
    it('should return academic year if exists', async () => {
      // Arrange
      jest.spyOn(repository, 'findById').mockResolvedValue(mockAcademicYear as any);

      // Act
      const result = await validator.validateExists('123e4567-e89b-12d3-a456-426614174000');

      // Assert
      expect(result).toEqual(mockAcademicYear);
    });

    it('should throw NotFoundException if not found', async () => {
      // Arrange
      jest.spyOn(repository, 'findById').mockResolvedValue(null);

      // Act & Assert
      await expect(validator.validateExists('non-existent')).rejects.toThrow(NotFoundException);
      await expect(validator.validateExists('non-existent')).rejects.toThrow(
        'Academic year with ID non-existent not found',
      );
    });
  });

  describe('validateCreate', () => {
    it('should validate all create rules', async () => {
      // Arrange
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(true);
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(null);

      // Act & Assert
      await expect(
        validator.validateCreate('school-123', new Date('2024-09-01'), new Date('2025-06-30')),
      ).resolves.toBeUndefined();

      // Verify all validations were called
      expect(repository.schoolExists).toHaveBeenCalledWith('school-123');
      expect(repository.findOverlappingYear).toHaveBeenCalled();
    });

    it('should fail if any validation fails', async () => {
      // Arrange
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(false);

      // Act & Assert
      await expect(
        validator.validateCreate('non-existent', new Date('2024-09-01'), new Date('2025-06-30')),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('validateUpdate', () => {
    it('should validate all update rules', async () => {
      // Arrange
      jest.spyOn(repository, 'findById').mockResolvedValue(mockAcademicYear as any);
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(true);
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(null);

      // Act & Assert
      await expect(
        validator.validateUpdate(
          '123e4567-e89b-12d3-a456-426614174000',
          'school-456',
          new Date('2024-09-01'),
          new Date('2025-06-30'),
        ),
      ).resolves.toBeUndefined();

      // Verify validations
      expect(repository.findById).toHaveBeenCalled();
      expect(repository.schoolExists).toHaveBeenCalledWith('school-456');
      expect(repository.findOverlappingYear).toHaveBeenCalled();
    });

    it('should not validate school if not changed', async () => {
      // Arrange
      jest.spyOn(repository, 'findById').mockResolvedValue(mockAcademicYear as any);
      jest.spyOn(repository, 'schoolExists').mockResolvedValue(true);
      jest.spyOn(repository, 'findOverlappingYear').mockResolvedValue(null);

      // Act
      await validator.validateUpdate(
        '123e4567-e89b-12d3-a456-426614174000',
        undefined, // No school change
        new Date('2024-09-01'),
        new Date('2025-06-30'),
      );

      // Assert - schoolExists should NOT be called
      expect(repository.schoolExists).not.toHaveBeenCalled();
    });

    it('should throw if academic year does not exist', async () => {
      // Arrange
      jest.spyOn(repository, 'findById').mockResolvedValue(null);

      // Act & Assert
      await expect(validator.validateUpdate('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
