import { Test, TestingModule } from '@nestjs/testing';
import { SiblingPolicyService, DEFAULT_SIBLING_POLICY } from './sibling-policy.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { SiblingRankingBasisDto } from '../dto/fees-finance.dto';
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';

describe('SiblingPolicyService', () => {
  let service: SiblingPolicyService;
  let prismaMock: any;
  let loggerMock: any;
  let placementMock: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockParentId = '22222222-2222-2222-2222-222222222222';
  const mockStudent1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const mockStudent2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const mockStudent3 = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  beforeEach(async () => {
    prismaMock = {
      schools: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
      schoolSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      parentStudents: {
        findMany: jest.fn(),
      },
      students: {
        findMany: jest.fn(),
      },
      feeStructures: {
        findFirst: jest.fn(),
      },
    };

    loggerMock = {
      setContext: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    placementMock = {
      getForStudentsInAcademicYear: jest.fn().mockResolvedValue(
        new Map([
          [mockStudent1, { gradeLevelId: 'grade-1', classId: 'class-1' }],
          [mockStudent2, { gradeLevelId: 'grade-1', classId: 'class-1' }],
        ]),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SiblingPolicyService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AppLoggerService, useValue: loggerMock },
        { provide: StudentCurrentPlacementService, useValue: placementMock },
      ],
    }).compile();

    service = module.get<SiblingPolicyService>(SiblingPolicyService);
  });

  describe('getPolicy', () => {
    it('returns default policy when no custom policy configured in schoolSettings', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);

      const policy = await service.getPolicy(mockSchoolId);
      expect(policy).toEqual(DEFAULT_SIBLING_POLICY);
      expect(policy.enabled).toBe(true);
      expect(policy.tiers.length).toBe(4);
    });

    it('returns parsed policy when configured in schoolSettings', async () => {
      const customPolicy = {
        enabled: true,
        rankingBasis: SiblingRankingBasisDto.ADMISSION_DATE,
        applicableFeeTypes: ['Tuition'],
        tiers: [
          { rank: 1, discountPercent: 0 },
          { rank: 2, discountPercent: 15 },
        ],
      };

      prismaMock.schoolSettings.findUnique.mockResolvedValue({
        siblingDiscountPolicy: customPolicy,
      });

      const policy = await service.getPolicy(mockSchoolId);
      expect(policy.rankingBasis).toBe(SiblingRankingBasisDto.ADMISSION_DATE);
      expect(policy.tiers[1].discountPercent).toBe(15);
    });
  });

  describe('updatePolicy', () => {
    it('saves updated policy configuration with sorted tiers', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);
      prismaMock.schoolSettings.upsert.mockResolvedValue({});

      const updated = await service.updatePolicy(
        mockSchoolId,
        {
          enabled: true,
          rankingBasis: SiblingRankingBasisDto.AGE,
          applicableFeeTypes: ['Tuition', 'Annual'],
          tiers: [
            { rank: 3, discountPercent: 20 },
            { rank: 1, discountPercent: 0 },
            { rank: 2, discountPercent: 10 },
          ],
        },
        { id: 'user-admin-1' },
      );

      expect(updated.enabled).toBe(true);
      expect(updated.tiers[0].rank).toBe(1);
      expect(updated.tiers[1].rank).toBe(2);
      expect(updated.tiers[2].rank).toBe(3);
      expect(prismaMock.schoolSettings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { schoolId: mockSchoolId },
        }),
      );
    });
  });

  describe('evaluateStudentSiblingDiscount', () => {
    it('returns 0% discount if student has no parent links', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);
      prismaMock.parentStudents.findMany.mockResolvedValue([]);

      const result = await service.evaluateStudentSiblingDiscount({
        schoolId: mockSchoolId,
        studentId: mockStudent1,
        feeType: 'Tuition',
        grossAmount: 10000,
      });

      expect(result.isEligible).toBe(false);
      expect(result.discountPercent).toBe(0);
      expect(result.discountAmount).toBe(0);
      expect(result.netAmount).toBe(10000);
    });

    it('returns 0% discount if feeType is not in applicableFeeTypes', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);

      const result = await service.evaluateStudentSiblingDiscount({
        schoolId: mockSchoolId,
        studentId: mockStudent1,
        feeType: 'Transport',
        grossAmount: 3000,
      });

      expect(result.isEligible).toBe(false);
      expect(result.discountPercent).toBe(0);
      expect(result.discountAmount).toBe(0);
      expect(result.netAmount).toBe(3000);
    });

    it('correctly calculates sibling discount by age ranking (1st child: 0%, 2nd: 10%, 3rd: 20%)', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);

      const mockSiblingData = [
        {
          students: {
            id: mockStudent1,
            birthDate: new Date('2012-05-10'),
            createdAt: new Date('2020-01-01'),
            users: { fullName: 'Eldest Child' },
          },
          users: { fullName: 'Parent User' },
        },
        {
          students: {
            id: mockStudent2,
            birthDate: new Date('2015-08-20'),
            createdAt: new Date('2022-01-01'),
            users: { fullName: 'Second Child' },
          },
          users: { fullName: 'Parent User' },
        },
        {
          students: {
            id: mockStudent3,
            birthDate: new Date('2018-11-15'),
            createdAt: new Date('2024-01-01'),
            users: { fullName: 'Third Child' },
          },
          users: { fullName: 'Parent User' },
        },
      ];

      // Test 2nd child evaluation
      prismaMock.parentStudents.findMany
        .mockResolvedValueOnce([{ parentId: mockParentId, isPrimary: true }])
        .mockResolvedValueOnce(mockSiblingData);

      const result2 = await service.evaluateStudentSiblingDiscount({
        schoolId: mockSchoolId,
        studentId: mockStudent2,
        feeType: 'Tuition',
        grossAmount: 10000,
      });

      expect(result2.isEligible).toBe(true);
      expect(result2.siblingCount).toBe(3);
      expect(result2.siblingRank).toBe(2);
      expect(result2.discountPercent).toBe(10);
      expect(result2.discountAmount).toBe(1000);
      expect(result2.netAmount).toBe(9000);

      // Test 3rd child evaluation
      prismaMock.parentStudents.findMany
        .mockResolvedValueOnce([{ parentId: mockParentId, isPrimary: true }])
        .mockResolvedValueOnce(mockSiblingData);

      const result3 = await service.evaluateStudentSiblingDiscount({
        schoolId: mockSchoolId,
        studentId: mockStudent3,
        feeType: 'Tuition',
        grossAmount: 10000,
      });

      expect(result3.isEligible).toBe(true);
      expect(result3.siblingCount).toBe(3);
      expect(result3.siblingRank).toBe(3);
      expect(result3.discountPercent).toBe(20);
      expect(result3.discountAmount).toBe(2000);
      expect(result3.netAmount).toBe(8000);
    });

    it('ignores inactive or deleted siblings in count', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);

      // Parent has 2 students, but only 1 active is returned by db query filtering Active status
      prismaMock.parentStudents.findMany
        .mockResolvedValueOnce([{ parentId: mockParentId, isPrimary: true }])
        .mockResolvedValueOnce([
          {
            students: {
              id: mockStudent1,
              birthDate: new Date('2012-05-10'),
              createdAt: new Date('2020-01-01'),
              users: { fullName: 'Single Active Child' },
            },
            users: { fullName: 'Parent User' },
          },
        ]);

      const result = await service.evaluateStudentSiblingDiscount({
        schoolId: mockSchoolId,
        studentId: mockStudent1,
        feeType: 'Tuition',
        grossAmount: 10000,
      });

      expect(result.isEligible).toBe(false);
      expect(result.discountPercent).toBe(0);
      expect(result.discountAmount).toBe(0);
      expect(result.ineligibilityReason).toContain('Only 1 active child found');
    });

    it('enforces multi-tenant isolation (schoolId scoping)', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);

      prismaMock.parentStudents.findMany.mockResolvedValueOnce([
        { parentId: mockParentId, isPrimary: true },
      ]);
      prismaMock.parentStudents.findMany.mockResolvedValueOnce([]);

      const result = await service.evaluateStudentSiblingDiscount({
        schoolId: 'different-school-id',
        studentId: mockStudent1,
        feeType: 'Tuition',
        grossAmount: 10000,
      });

      expect(result.isEligible).toBe(false);
      expect(prismaMock.parentStudents.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ schoolId: 'different-school-id' }),
        }),
      );
    });
  });

  describe('previewSiblingDiscounts', () => {
    it('previews discounts for student cohort grouped by family', async () => {
      prismaMock.schoolSettings.findUnique.mockResolvedValue(null);
      prismaMock.feeStructures.findFirst.mockResolvedValue({
        id: 'structure-1',
        academicYearId: 'year-1',
        scope: 'School',
        feeType: 'Tuition',
        amount: 10000,
      });
      prismaMock.students.findMany.mockResolvedValue([
        { id: mockStudent1, users: { fullName: 'Child 1' } },
        { id: mockStudent2, users: { fullName: 'Child 2' } },
      ]);

      const mockSiblings = [
        {
          students: {
            id: mockStudent1,
            birthDate: new Date('2012-01-01'),
            createdAt: new Date('2020-01-01'),
            users: { fullName: 'Child 1' },
          },
          users: { fullName: 'Family Alpha' },
        },
        {
          students: {
            id: mockStudent2,
            birthDate: new Date('2015-01-01'),
            createdAt: new Date('2022-01-01'),
            users: { fullName: 'Child 2' },
          },
          users: { fullName: 'Family Alpha' },
        },
      ];

      // Sibling evaluations for child 1 & 2
      prismaMock.parentStudents.findMany
        .mockResolvedValueOnce([{ parentId: mockParentId, isPrimary: true }])
        .mockResolvedValueOnce(mockSiblings)
        .mockResolvedValueOnce([{ parentId: mockParentId, isPrimary: true }])
        .mockResolvedValueOnce(mockSiblings);

      const preview = await service.previewSiblingDiscounts(
        mockSchoolId,
        {
          structureId: 'structure-1',
        },
        {
          id: 'structure-1',
          academicYearId: 'year-1',
          scope: 'School',
          feeType: 'Tuition',
          amount: 10000,
        },
      );

      expect(preview.totalStudents).toBe(2);
      expect(preview.eligibleFamiliesCount).toBe(1);
      expect(preview.totalGrossAmount).toBe(20000);
      expect(preview.totalDiscountAmount).toBe(1000); // 0% on 1st + 10% on 2nd = 1000
      expect(preview.totalNetAmount).toBe(19000);
      expect(preview.families.length).toBe(1);
      expect(preview.families[0].childrenCount).toBe(2);
      expect(prismaMock.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['Active', 'Inactive', 'Suspended'] },
          }),
        }),
      );
    });
  });
});
