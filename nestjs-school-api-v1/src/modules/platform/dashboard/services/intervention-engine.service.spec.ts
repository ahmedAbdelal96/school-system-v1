import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { NotFoundException } from '@nestjs/common';
import { InterventionEngineService } from './intervention-engine.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { OutboxService } from '../../../engagement/notifications/services/outbox.service';

describe('InterventionEngineService', () => {
  let service: InterventionEngineService;
  let prisma: any;
  let outboxService: any;
  let cacheManager: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';

  beforeEach(async () => {
    prisma = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      $queryRaw: jest.fn().mockResolvedValue([
        { invoiceId: 'inv-1', studentId: 'st-1', overdue_amount: 5000, earliest_due: new Date(Date.now() - 70 * 86400000) },
      ]),
      feeInvoices: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'inv-1',
            invoiceNumber: 'INV-100',
            balanceAmount: 5000,
            students: { users: { fullName: 'Tariq Ali', nameAr: 'طارق علي' } },
          },
        ]),
      },
      complaints: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cmp-1',
            subject: 'Bus route delayed',
            status: 'SUBMITTED',
            category: { name: 'Transport', nameAr: 'المواصلات' },
            creator: { fullName: 'Mona Salem', nameAr: 'منى سالم' },
          },
        ]),
      },
      grades: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'grade-1',
            studentId: 'st-1',
            score: 52,
            students: { users: { fullName: 'Omar Nader', nameAr: 'عمر نادر' }, classes: { name: 'Grade 5-A' } },
          },
        ]),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'st-unplaced-1',
            status: 'Active',
            users: { fullName: 'Ziad Hany', nameAr: 'زياد هاني' },
          },
        ]),
      },
    };

    outboxService = {
      createEvent: jest.fn().mockResolvedValue({ id: 'outbox-evt-123' }),
    };

    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterventionEngineService,
        { provide: PrismaService, useValue: prisma },
        { provide: OutboxService, useValue: outboxService },
        { provide: CACHE_MANAGER, useValue: cacheManager },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<InterventionEngineService>(InterventionEngineService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('synthesizes multi-domain intervention tasks from live operational risks', async () => {
    const tasks = await service.getInterventionTasks(mockSchoolId);

    expect(tasks.length).toBeGreaterThanOrEqual(4);

    const finTask = tasks.find((t) => t.domain === 'FINANCE');
    expect(finTask).toBeDefined();
    expect(finTask?.actionType).toBe('FEE_RECONCILIATION');
    expect(finTask?.assignedRole).toBe('Finance Officer');

    const cmpTask = tasks.find((t) => t.domain === 'COMPLAINTS');
    expect(cmpTask).toBeDefined();
    expect(cmpTask?.actionType).toBe('ESCALATE_TO_PRINCIPAL');
    expect(cmpTask?.assignedRole).toBe('Principal');

    const acadTask = tasks.find((t) => t.domain === 'ACADEMIC');
    expect(acadTask).toBeDefined();
    expect(acadTask?.actionType).toBe('COUNSELOR_INTERVENTION');

    const opsTask = tasks.find((t) => t.domain === 'OPERATIONS');
    expect(opsTask).toBeDefined();
    expect(opsTask?.actionType).toBe('ASSIGN_CLASS_SECTION');
  });

  it('completes an intervention task with resolution notes', async () => {
    const tasks = await service.getInterventionTasks(mockSchoolId);
    cacheManager.get.mockResolvedValueOnce(tasks);

    const completed = await service.completeIntervention(tasks[0].id, mockSchoolId, 'user-admin', {
      resolutionNotes: 'Parent agreed to installment plan.',
    });

    expect(completed.status).toBe('COMPLETED');
    expect(completed.resolutionNotes).toBe('Parent agreed to installment plan.');
    expect(completed.completedByUserId).toBe('user-admin');
    expect(completed.completedAt).toBeDefined();
  });

  it('assigns an intervention task to a specific staff member', async () => {
    const tasks = await service.getInterventionTasks(mockSchoolId);
    cacheManager.get.mockResolvedValueOnce(tasks);

    const assigned = await service.assignIntervention(tasks[0].id, mockSchoolId, 'user-admin', {
      assignedToUserId: '33333333-3333-3333-3333-333333333333',
      assignedToName: 'Counselor Sarah',
      assignedRole: 'Senior Counselor',
    });

    expect(assigned.status).toBe('ASSIGNED');
    expect(assigned.assignedToUserId).toBe('33333333-3333-3333-3333-333333333333');
    expect(assigned.assignedToName).toBe('Counselor Sarah');
  });

  it('escalates an intervention task priority to Principal', async () => {
    const tasks = await service.getInterventionTasks(mockSchoolId);
    cacheManager.get.mockResolvedValueOnce(tasks);

    const escalated = await service.escalateIntervention(tasks[0].id, mockSchoolId, 'user-staff', {
      escalationReason: 'Parent unresponsive after 3 attempts',
    });

    expect(escalated.status).toBe('ESCALATED');
    expect(escalated.priority).toBe('CRITICAL');
    expect(escalated.assignedRole).toBe('Principal');
  });

  it('stages guarded outbox communication draft', async () => {
    const res = await service.stageOutboxDraft(
      'task-1',
      mockSchoolId,
      'SMS',
      '+201000000001',
      'Please contact the school office regarding invoice INV-100.',
    );

    expect(res.outboxEventId).toBe('outbox-evt-123');
    expect(outboxService.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        aggregateType: 'INTERVENTION_COMMUNICATION_DRAFT',
        eventType: 'STAGE_SMS_DRAFT',
      }),
    );
  });
});
