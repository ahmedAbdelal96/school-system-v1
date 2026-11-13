import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Module,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';
import { ParentsController } from '../../src/modules/people/parents/parents.controller';
import { StudentsController } from '../../src/modules/people/students/students.controller';
import { TeacherNotesController } from '../../src/modules/academics/teacher-notes/teacher-notes.controller';
import { ParentService } from '../../src/modules/people/parents/services/parent.service';
import { ParentQueryService } from '../../src/modules/people/parents/services/parent-query.service';
import { ParentLinkService } from '../../src/modules/people/parents/services/parent-link.service';
import { StudentService } from '../../src/modules/people/students/services/student.service';
import { StudentQueryService } from '../../src/modules/people/students/services/student-query.service';
import { StudentBulkService } from '../../src/modules/people/students/services/student-bulk.service';
import { StudentStatisticsService } from '../../src/modules/people/students/services/student-statistics.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { TeacherNotesService } from '../../src/modules/academics/teacher-notes/teacher-notes.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

type TestProfile = 'admin_school_1' | 'teacher_school_1' | 'parent_school_1' | 'student_school_1';
type UserWithId = AuthUserContext & { id: string };

const profileUsers: Record<TestProfile, UserWithId> = {
  admin_school_1: {
    id: 'user-admin-1',
    sub: 'user-admin-1',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['*'],
    tokenVersion: 1,
  },
  teacher_school_1: {
    id: 'user-teacher-1',
    sub: 'user-teacher-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['*'],
    tokenVersion: 1,
  },
  parent_school_1: {
    id: 'user-parent-1',
    sub: 'user-parent-1',
    schoolId: 'school-1',
    roles: ['Parent'],
    personas: ['Parent'],
    activePersona: 'Parent',
    permissions: ['*'],
    tokenVersion: 1,
  },
  student_school_1: {
    id: 'user-student-1',
    sub: 'user-student-1',
    schoolId: 'school-1',
    roles: ['Student'],
    personas: ['Student'],
    activePersona: 'Student',
    permissions: ['*'],
    tokenVersion: 1,
  },
};

class TestJwtGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const profile = req.headers['x-test-profile'] as TestProfile | undefined;

    if (!profile || !(profile in profileUsers)) {
      throw new UnauthorizedException('Missing or invalid test profile');
    }

    req.user = profileUsers[profile];
    return true;
  }
}

@Module({
  controllers: [ParentsController, StudentsController, TeacherNotesController],
  providers: [
    JwtAuthGuard,
    RoleGuard,
    PersonaGuard,
    PermissionGuard,
    SchoolScopeGuard,
    {
      provide: ParentService,
      useValue: {
        assertParentScopedToSchool: async () => undefined,
      },
    },
    {
      provide: ParentQueryService,
      useValue: {},
    },
    {
      provide: ParentLinkService,
      useValue: {},
    },
    {
      provide: StudentService,
      useValue: {},
    },
    {
      provide: StudentQueryService,
      useValue: {},
    },
    {
      provide: StudentBulkService,
      useValue: {},
    },
    {
      provide: StudentStatisticsService,
      useValue: {},
    },
    {
      provide: FeesFinanceService,
      useValue: {
        createParentPaymentIntent: async () => ({ id: 'intent-parent-1', status: 'PENDING' }),
        createStudentPaymentIntent: async () => ({ id: 'intent-student-1', status: 'PENDING' }),
      },
    },
    {
      provide: TeacherNotesService,
      useValue: {
        findAll: async () => ({ data: [], total: 0, page: 1, limit: 10 }),
        getStats: async () => ({
          totalNotes: 0,
          privateNotes: 0,
          publicNotes: 0,
          notesByTeacher: [],
          recentNotes: [],
          notesByMonth: {},
        }),
      },
    },
  ],
})
class CrossRoleJourneysTestModule {}

describe('Cross-Role Critical Journeys (UAT Hardening)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [CrossRoleJourneysTestModule],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(TestJwtGuard)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows Admin on teacher-notes stats', async () => {
    await request(app.getHttpServer())
      .get('/teacher-notes/stats')
      .set('x-test-profile', 'admin_school_1')
      .expect(200);
  });

  it('allows Teacher on teacher-notes listing', async () => {
    await request(app.getHttpServer())
      .get('/teacher-notes')
      .set('x-test-profile', 'teacher_school_1')
      .expect(200);
  });

  it('rejects Parent on teacher-notes listing (role isolation)', async () => {
    await request(app.getHttpServer())
      .get('/teacher-notes')
      .set('x-test-profile', 'parent_school_1')
      .expect(403);
  });

  it('allows Parent on parent finance payment-intent creation', async () => {
    await request(app.getHttpServer())
      .post('/parents/finance/payment-intents')
      .set('x-test-profile', 'parent_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(201);
  });

  it('allows Student on student finance payment-intent creation', async () => {
    await request(app.getHttpServer())
      .post('/students/finance/payment-intents')
      .set('x-test-profile', 'student_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(201);
  });

  it('rejects Parent on student finance intent route', async () => {
    await request(app.getHttpServer())
      .post('/students/finance/payment-intents')
      .set('x-test-profile', 'parent_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(403);
  });

  it('rejects Student on parent finance intent route', async () => {
    await request(app.getHttpServer())
      .post('/parents/finance/payment-intents')
      .set('x-test-profile', 'student_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(403);
  });

  it('rejects Parent school scope mismatch via query schoolId', async () => {
    await request(app.getHttpServer())
      .post('/parents/finance/payment-intents?schoolId=school-2')
      .set('x-test-profile', 'parent_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(403);
  });

  it('rejects Student school scope mismatch via query schoolId', async () => {
    await request(app.getHttpServer())
      .post('/students/finance/payment-intents?schoolId=school-2')
      .set('x-test-profile', 'student_school_1')
      .send({ studentId: 'student-1', amount: 100, paymentMethod: 'Cash' })
      .expect(403);
  });
});

