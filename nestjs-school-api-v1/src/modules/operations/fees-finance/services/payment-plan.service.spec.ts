import { BadRequestException } from '@nestjs/common';
import { PaymentPlanService } from './payment-plan.service';

function createService(overrides: Record<string, unknown> = {}) {
  const prisma = {
    academicYears: { findFirst: jest.fn() },
    gradeLevels: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    feePaymentPolicies: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    feePaymentOptions: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
    ...overrides,
  };
  const logger = { setContext: jest.fn() };
  return { service: new PaymentPlanService(prisma as never, logger as never), prisma };
}

describe('PaymentPlanService', () => {
  it('keeps legacy generation when no active plan exists', async () => {
    const { service } = createService();
    const db = { feePaymentPolicies: { findMany: jest.fn().mockResolvedValue([]) } };

    const result = await service.resolveGenerationOptions(
      db as never,
      'school-1',
      'year-1',
      [{ id: 'student-1', gradeLevelId: 'grade-1', classId: 'class-1' }],
    );

    expect(result.legacy).toBe(true);
    expect(result.byStudentId.size).toBe(0);
  });

  it('resolves the most specific active option and snapshots its schedule', async () => {
    const { service } = createService();
    const db = {
      feePaymentPolicies: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'grade-policy',
            version: 2,
            name: 'Grade plan',
            nameAr: null,
            scope: 'Grade',
            scopeKey: 'GRADE:grade-1',
            options: [
              {
                id: 'option-1',
                code: 'TWO',
                name: 'Two payments',
                nameAr: null,
                isFullPayment: false,
                installmentCount: 2,
                installments: [
                  { sequenceNo: 1, dueDate: new Date('2026-09-01') },
                  { sequenceNo: 2, dueDate: new Date('2027-01-01') },
                ],
              },
            ],
          },
          {
            id: 'school-policy',
            version: 1,
            name: 'School plan',
            nameAr: null,
            scope: 'School',
            scopeKey: 'SCHOOL',
            options: [],
          },
        ]),
      },
    };

    const result = await service.resolveGenerationOptions(
      db as never,
      'school-1',
      'year-1',
      [{ id: 'student-1', gradeLevelId: 'grade-1', classId: null }],
    );
    const resolved = result.byStudentId.get('student-1');

    expect(resolved?.policyId).toBe('grade-policy');
    expect(resolved?.optionId).toBe('option-1');
    expect(resolved?.snapshot).toMatchObject({ installmentCount: 2, optionCode: 'TWO' });
    expect(resolved?.dueDates).toHaveLength(2);
  });

  it('requires an explicit option when a scope has multiple enabled options', async () => {
    const { service } = createService();
    const db = {
      feePaymentPolicies: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'policy-1',
            version: 1,
            name: 'School plan',
            nameAr: null,
            scope: 'School',
            scopeKey: 'SCHOOL',
            options: [
              { id: 'full', code: 'FULL', isFullPayment: true, installmentCount: 1, installments: [] },
              { id: 'two', code: 'TWO', isFullPayment: false, installmentCount: 2, installments: [{ sequenceNo: 1, dueDate: new Date('2026-09-01') }, { sequenceNo: 2, dueDate: new Date('2027-01-01') }] },
            ],
          },
        ]),
      },
    };

    await expect(
      service.resolveGenerationOptions(db as never, 'school-1', 'year-1', [{ id: 'student-1' }]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects installment dates outside the academic year', async () => {
    const { service, prisma } = createService();
    prisma.academicYears.findFirst.mockResolvedValue({
      id: 'year-1',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
    });

    await expect(
      service.createPolicy('school-1', {
        academicYearId: 'year-1',
        scope: 'School',
        name: 'Invalid plan',
        options: [
          {
            code: 'TWO',
            name: 'Two payments',
            isFullPayment: false,
            installmentCount: 2,
            installments: [
              { sequenceNo: 1, dueDate: '2026-08-01' },
              { sequenceNo: 2, dueDate: '2027-01-01' },
            ],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
