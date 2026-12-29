import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { StudentsController } from '../../src/modules/people/students/students.controller';
import { StudentQueryService } from '../../src/modules/people/students/services/student-query.service';
import { StudentService } from '../../src/modules/people/students/services/student.service';
import { StudentBulkService } from '../../src/modules/people/students/services/student-bulk.service';
import { StudentStatisticsService } from '../../src/modules/people/students/services/student-statistics.service';
import { StudentIntelligenceService } from '../../src/modules/people/students/services/student-intelligence.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';

type Profile = 'admin' | 'viewer' | 'other-school';
const profiles = {
  admin: {
    sub: 'admin-1',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_STUDENTS', 'UPDATE_STUDENTS', 'DELETE_STUDENTS'],
    tokenVersion: 1,
  },
  viewer: {
    sub: 'viewer-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['VIEW_STUDENTS'],
    tokenVersion: 1,
  },
  'other-school': {
    sub: 'admin-2',
    schoolId: 'school-2',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_STUDENTS', 'UPDATE_STUDENTS', 'DELETE_STUDENTS'],
    tokenVersion: 1,
  },
};

class TestJwtGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const profile = context.switchToHttp().getRequest().headers['x-test-profile'] as Profile;
    if (!profile || !profiles[profile]) throw new UnauthorizedException('Missing test profile');
    context.switchToHttp().getRequest().user = profiles[profile];
    return true;
  }
}

describe('Students authorization HTTP contract', () => {
  let app: INestApplication;
  const student = { id: '00000000-0000-4000-8000-000000000001', schoolId: 'school-1' };

  beforeAll(async () => {
    const queryMock = {
      findAll: () => ({
        data: [student],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      }),
      findOne: () => student,
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [StudentsController],
      providers: [
        JwtAuthGuard,
        RoleGuard,
        PersonaGuard,
        PermissionGuard,
        SchoolScopeGuard,
        { provide: StudentQueryService, useValue: queryMock },
        { provide: 'StudentQueryService', useValue: queryMock },
        {
          provide: StudentService,
          useValue: {
            update: () => student,
            remove: jest.fn(),
            restore: jest.fn(),
          },
        },
        {
          provide: StudentBulkService,
          useValue: { bulkDelete: jest.fn(), bulkUpdateStatus: jest.fn(), bulkPromote: jest.fn() },
        },
        {
          provide: StudentStatisticsService,
          useValue: {
            getDashboardStatistics: async () => ({ financial: { totalFeesPending: 500 }, pendingActions: { pendingFees: 4, pendingAdmissions: 1, pendingDocuments: 0 } }),
            getStudentStatistics: async () => ({ studentId: student.id, financial: { pendingFees: 500 } }),
          },
        },
        {
          provide: StudentIntelligenceService,
          useValue: { getIntelligence: jest.fn(), getTimeline: jest.fn() },
        },
        { provide: FeesFinanceService, useValue: {} },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(TestJwtGuard)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => app?.close());

  it('allows a same-school viewer to read but not update', async () => {
    await request(app.getHttpServer()).get('/students').set('x-test-profile', 'viewer').expect(200);
    await request(app.getHttpServer())
      .patch(`/students/${student.id}`)
      .set('x-test-profile', 'viewer')
      .send({ address: 'x' })
      .expect(403);
  });

  it('rejects a foreign-school actor before the student mutation service', async () => {
    await request(app.getHttpServer())
      .patch(`/students/${student.id}`)
      .set('x-test-profile', 'other-school')
      .send({ address: 'x' })
      .expect(403);
  });

  it('masks school and student financial statistics from teachers', async () => {
    const studentResponse = await request(app.getHttpServer()).get(`/students/${student.id}/stats`).set('x-test-profile', 'viewer').expect(200);
    expect(studentResponse.body.data.financial).toBeNull();
    const dashboardResponse = await request(app.getHttpServer()).get('/students/stats/dashboard').set('x-test-profile', 'viewer').expect(200);
    expect(dashboardResponse.body.data.financial).toBeNull();
    expect(dashboardResponse.body.data.pendingActions.pendingFees).toBeNull();
    const adminResponse = await request(app.getHttpServer()).get(`/students/${student.id}/stats`).set('x-test-profile', 'admin').expect(200);
    expect(adminResponse.body.data.financial.pendingFees).toBe(500);
  });
});
