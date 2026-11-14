import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Module,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

// Avoid loading ESM uuid package from unrelated storage providers while testing auth matrix.
jest.mock('uuid', () => ({
  v4: () => 'test-uuid',
}));

import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';
import { SchoolsController } from '../../src/modules/platform/schools/schools.controller';
import { UsersController } from '../../src/modules/platform/users/users.controller';
import { GradesController } from '../../src/modules/academics/grades/grades.controller';
import { SchoolsService } from '../../src/modules/platform/schools/schools.service';
import { UploadsService } from '../../src/modules/operations/uploads/uploads.service';
import { UserService } from '../../src/modules/platform/users/services/user.service';
import { UserQueryService } from '../../src/modules/platform/users/services/user-query.service';
import { UserManagementAuthorizationService } from '../../src/modules/platform/users/services/user-management-authorization.service';
import { AppLoggerService } from '../../src/logger/logger.service';
import { GradeService } from '../../src/modules/academics/grades/services/grade.service';
import { GradeQueryService } from '../../src/modules/academics/grades/services/grade-query.service';
import { GradeStatisticsService } from '../../src/modules/academics/grades/services/grade-statistics.service';
import { GradeBulkService } from '../../src/modules/academics/grades/services/grade-bulk.service';
import { GradeValidationService } from '../../src/modules/academics/grades/services/grade-validation.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

type TestProfile = 'school_admin_1' | 'school_teacher_1' | 'company_superadmin' | 'school_admin_2';

const profileUsers: Record<TestProfile, AuthUserContext> = {
  school_admin_1: {
    sub: 'user-admin-1',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_SCHOOLS', 'VIEW_USERS', 'VIEW_GRADES'],
    tokenVersion: 1,
  },
  school_teacher_1: {
    sub: 'user-teacher-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['VIEW_GRADES'],
    tokenVersion: 1,
  },
  company_superadmin: {
    sub: 'user-superadmin-1',
    schoolId: null,
    roles: ['Superadmin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['*'],
    tokenVersion: 1,
  },
  school_admin_2: {
    sub: 'user-admin-2',
    schoolId: 'school-2',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_SCHOOLS', 'VIEW_USERS', 'VIEW_GRADES'],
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
  controllers: [SchoolsController, UsersController, GradesController],
  providers: [
    JwtAuthGuard,
    RoleGuard,
    PersonaGuard,
    PermissionGuard,
    SchoolScopeGuard,
    {
      provide: SchoolsService,
      useValue: {
        findAll: () => ({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0, hasNextPage: false },
        }),
        create: (dto: any) => ({
          id: 'school-created-1',
          ...dto,
        }),
      },
    },
    {
      provide: UploadsService,
      useValue: {
        uploadFile: jest.fn(),
        deleteFileByUrl: jest.fn(),
      },
    },
    {
      provide: UserService,
      useValue: {
        create: jest.fn(),
      },
    },
    {
      provide: UserQueryService,
      useValue: {
        findAll: () => ({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        }),
      },
    },
    {
      provide: UserManagementAuthorizationService,
      useValue: {
        assertCanManageTarget: jest.fn(),
      },
    },
    {
      provide: AppLoggerService,
      useValue: {
        setContext: jest.fn(),
        log: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
      },
    },
    {
      provide: GradeService,
      useValue: {},
    },
    {
      provide: GradeQueryService,
      useValue: {
        findAll: () => ({
          data: [],
          total: 0,
          page: 1,
          limit: 10,
          totalPages: 0,
        }),
      },
    },
    {
      provide: GradeStatisticsService,
      useValue: {},
    },
    {
      provide: GradeBulkService,
      useValue: {},
    },
    {
      provide: GradeValidationService,
      useValue: {},
    },
  ],
})
class RealEndpointsAuthzTestModule {}

describe('Real Endpoints Authorization Matrix', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [RealEndpointsAuthzTestModule],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(TestJwtGuard)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('Schools endpoints', () => {
    it('allows school admin on GET /schools', async () => {
      await request(app.getHttpServer())
        .get('/schools')
        .set('x-test-profile', 'school_admin_1')
        .expect(200);
    });

    it('rejects teacher on GET /schools (role mismatch)', async () => {
      await request(app.getHttpServer())
        .get('/schools')
        .set('x-test-profile', 'school_teacher_1')
        .expect(403);
    });

    it('rejects company superadmin on GET /schools (school-scoped route)', async () => {
      await request(app.getHttpServer())
        .get('/schools')
        .set('x-test-profile', 'company_superadmin')
        .expect(403);
    });

    it('allows company superadmin on POST /schools (company-scoped route)', async () => {
      await request(app.getHttpServer())
        .post('/schools')
        .set('x-test-profile', 'company_superadmin')
        .send({ name: 'New School', nameAr: 'مدرسة جديدة' })
        .expect(201);
    });
  });

  describe('Users endpoints', () => {
    it('allows school admin on GET /users', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .set('x-test-profile', 'school_admin_1')
        .expect(200);
    });

    it('rejects school scope mismatch on GET /users?schoolId=...', async () => {
      await request(app.getHttpServer())
        .get('/users?schoolId=school-2')
        .set('x-test-profile', 'school_admin_1')
        .expect(403);
    });

    it('rejects teacher on GET /users (role mismatch)', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .set('x-test-profile', 'school_teacher_1')
        .expect(403);
    });
  });

  describe('Grades endpoints', () => {
    it('allows school admin on GET /grades', async () => {
      await request(app.getHttpServer())
        .get('/grades')
        .set('x-test-profile', 'school_admin_1')
        .expect(200);
    });

    it('rejects teacher on GET /grades (role mismatch)', async () => {
      await request(app.getHttpServer())
        .get('/grades')
        .set('x-test-profile', 'school_teacher_1')
        .expect(403);
    });

    it('rejects company superadmin on GET /grades (school-scoped route)', async () => {
      await request(app.getHttpServer())
        .get('/grades')
        .set('x-test-profile', 'company_superadmin')
        .expect(403);
    });

    it('rejects school scope mismatch on GET /grades?schoolId=...', async () => {
      await request(app.getHttpServer())
        .get('/grades?schoolId=school-2')
        .set('x-test-profile', 'school_admin_1')
        .expect(403);
    });
  });
});
