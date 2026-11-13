import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  Module,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { Auth } from '../../src/modules/platform/auth/decorators/auth.decorator';
import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

type TestProfile =
  | 'school_admin'
  | 'school_teacher'
  | 'school_teacher_no_perm'
  | 'company_superadmin';

const profileUsers: Record<TestProfile, AuthUserContext> = {
  school_admin: {
    sub: 'user-admin-1',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_STUDENTS'],
    tokenVersion: 1,
  },
  school_teacher: {
    sub: 'user-teacher-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['CREATE_HOMEWORK', 'VIEW_STUDENTS'],
    tokenVersion: 1,
  },
  school_teacher_no_perm: {
    sub: 'user-teacher-2',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['VIEW_STUDENTS'],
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

@Controller('authz-matrix')
class AuthzMatrixController {
  @Get('school-admin')
  @Auth({
    roles: ['Admin'],
    personas: ['Staff'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  schoolAdmin(@Req() req: any) {
    return { ok: true, effectiveSchoolId: req.effectiveSchoolId ?? null };
  }

  @Get('teacher-homework')
  @Auth({
    roles: ['Teacher'],
    personas: ['Teacher'],
    permissions: ['CREATE_HOMEWORK'],
    schoolScoped: true,
  })
  teacherHomework(@Req() req: any) {
    return { ok: true, effectiveSchoolId: req.effectiveSchoolId ?? null };
  }

  @Get('platform')
  @Auth({
    roles: ['Superadmin'],
    schoolScoped: false,
  })
  platformRoute(@Req() req: any) {
    return { ok: true, effectiveSchoolId: req.effectiveSchoolId ?? null };
  }

  @Get('non-scoped-open')
  @Auth({
    schoolScoped: false,
  })
  nonScopedOpen(@Req() req: any) {
    return { ok: true, effectiveSchoolId: req.effectiveSchoolId ?? null };
  }
}

@Module({
  controllers: [AuthzMatrixController],
  providers: [RoleGuard, PersonaGuard, PermissionGuard, SchoolScopeGuard, JwtAuthGuard],
})
class AuthzMatrixTestModule {}

describe('Authorization Matrix Integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AuthzMatrixTestModule],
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

  it('allows school user when role/persona/permission/scope all match', async () => {
    const res = await request(app.getHttpServer())
      .get('/authz-matrix/school-admin')
      .set('x-test-profile', 'school_admin')
      .expect(200);

    expect(res.body.ok).toBe(true);
    expect(res.body.effectiveSchoolId).toBe('school-1');
  });

  it('rejects permission mismatch', async () => {
    await request(app.getHttpServer())
      .get('/authz-matrix/teacher-homework')
      .set('x-test-profile', 'school_teacher_no_perm')
      .expect(403);
  });

  it('rejects school scope mismatch from query schoolId', async () => {
    await request(app.getHttpServer())
      .get('/authz-matrix/teacher-homework?schoolId=school-2')
      .set('x-test-profile', 'school_teacher')
      .expect(403);
  });

  it('rejects company token on school-scoped endpoint', async () => {
    await request(app.getHttpServer())
      .get('/authz-matrix/teacher-homework')
      .set('x-test-profile', 'company_superadmin')
      .expect(403);
  });

  it('allows company token on company-scoped endpoint', async () => {
    const res = await request(app.getHttpServer())
      .get('/authz-matrix/platform')
      .set('x-test-profile', 'company_superadmin')
      .expect(200);

    expect(res.body.ok).toBe(true);
    expect(res.body.effectiveSchoolId).toBeNull();
  });

  it('allows school token on non-scoped endpoint and keeps effective school context', async () => {
    const res = await request(app.getHttpServer())
      .get('/authz-matrix/non-scoped-open')
      .set('x-test-profile', 'school_admin')
      .expect(200);

    expect(res.body.ok).toBe(true);
    expect(res.body.effectiveSchoolId).toBe('school-1');
  });
});
