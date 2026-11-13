import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Module,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

// Prevent ESM uuid parsing issues from transitive service imports.
jest.mock('uuid', () => ({
  v4: () => 'test-uuid',
}));

import { JwtAuthGuard } from '../../src/modules/auth/guards/jwt-auth.guard';
import { RoleGuard } from '../../src/modules/auth/guards/role.guard';
import { PersonaGuard } from '../../src/modules/auth/guards/persona.guard';
import { PermissionGuard } from '../../src/modules/auth/guards/permissions.guard';
import { SchoolScopeGuard } from '../../src/modules/auth/guards/school-scope.guard';
import { AttendanceController } from '../../src/modules/attendance/attendance.controller';
import { AttendanceService } from '../../src/modules/attendance/services/attendance.service';
import { AttendanceQueryService } from '../../src/modules/attendance/services/attendance-query.service';
import { TransportController } from '../../src/modules/transport/transport.controller';
import {
  BusService,
  RouteService,
  TransportQueryService,
  BusAttendanceService,
  TripService,
} from '../../src/modules/transport/services';
import { NotificationsController } from '../../src/modules/notifications/notifications.controller';
import { NotificationService } from '../../src/modules/notifications/services/notification.service';
import { NotificationQueryService } from '../../src/modules/notifications/services/notification-query.service';
import { NotificationSenderService } from '../../src/modules/notifications/services/notification-sender.service';
import { NotificationTemplateService } from '../../src/modules/notifications/services/notification-template.service';
import { MedicalRecordsController } from '../../src/modules/medicalRecords/medical-records.controller';
import { MedicalRecordsService } from '../../src/modules/medicalRecords/medical-records.service';
import { AuthUserContext } from '../../src/modules/auth/interface/auth-user-context.interface';

type UserWithId = AuthUserContext & { id: string };
type TestProfile =
  | 'teacher_school_1'
  | 'admin_school_1'
  | 'admin_school_1_no_transport_perm'
  | 'company_superadmin'
  | 'parent_school_1';

const profileUsers: Record<TestProfile, UserWithId> = {
  teacher_school_1: {
    id: 'user-teacher-1',
    sub: 'user-teacher-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Teacher'],
    activePersona: 'Teacher',
    permissions: ['VIEW_GRADES', 'transport:buses:manage'],
    tokenVersion: 1,
  },
  admin_school_1: {
    id: 'user-admin-1',
    sub: 'user-admin-1',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['transport:buses:manage', 'notifications:send'],
    tokenVersion: 1,
  },
  admin_school_1_no_transport_perm: {
    id: 'user-admin-2',
    sub: 'user-admin-2',
    schoolId: 'school-1',
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['notifications:send'],
    tokenVersion: 1,
  },
  company_superadmin: {
    id: 'user-superadmin-1',
    sub: 'user-superadmin-1',
    schoolId: null,
    roles: ['Superadmin'],
    personas: ['Staff'],
    activePersona: 'Staff',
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
    permissions: ['medical:records:read'],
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
  controllers: [
    AttendanceController,
    TransportController,
    NotificationsController,
    MedicalRecordsController,
  ],
  providers: [
    JwtAuthGuard,
    RoleGuard,
    PersonaGuard,
    PermissionGuard,
    SchoolScopeGuard,
    {
      provide: AttendanceService,
      useValue: {},
    },
    {
      provide: AttendanceQueryService,
      useValue: {
        findAll: async () => ({ data: [], total: 0, page: 1, limit: 10, totalPages: 0 }),
      },
    },
    {
      provide: BusService,
      useValue: {},
    },
    {
      provide: RouteService,
      useValue: {},
    },
    {
      provide: TransportQueryService,
      useValue: {
        findBuses: async () => ({ data: [], total: 0, page: 1, limit: 10, totalPages: 0 }),
      },
    },
    {
      provide: BusAttendanceService,
      useValue: {},
    },
    {
      provide: TripService,
      useValue: {},
    },
    {
      provide: NotificationService,
      useValue: {},
    },
    {
      provide: NotificationQueryService,
      useValue: {
        getUnreadCount: async () => 0,
      },
    },
    {
      provide: NotificationSenderService,
      useValue: {},
    },
    {
      provide: NotificationTemplateService,
      useValue: {},
    },
    {
      provide: MedicalRecordsService,
      useValue: {
        assertParentCanAccessChild: async (
          parentId: string,
          childId: string,
          schoolId: string,
        ) => {
          if (
            parentId === 'user-parent-1' &&
            schoolId === 'school-1' &&
            childId === '11111111-1111-1111-1111-111111111111'
          ) {
            return childId;
          }
          throw new ForbiddenException('No access to this child');
        },
        getStudentMedicalRecords: async () => [],
        getStudentMedicalSummary: async (studentId: string) => ({
          studentId,
          studentName: 'Child',
          totalRecords: 0,
          chronicConditions: [],
          currentMedications: [],
          emergencyInfo: {},
        }),
      },
    },
  ],
})
class HighRiskAuthzTestModule {}

describe('High-Risk Modules Authorization Matrix', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [HighRiskAuthzTestModule],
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

  describe('Attendance endpoint authz', () => {
    it('allows Teacher on GET /attendance', async () => {
      await request(app.getHttpServer())
        .get('/attendance')
        .set('x-test-profile', 'teacher_school_1')
        .expect(200);
    });

    it('rejects company superadmin on school-scoped attendance endpoint', async () => {
      await request(app.getHttpServer())
        .get('/attendance')
        .set('x-test-profile', 'company_superadmin')
        .expect(403);
    });

    it('rejects scope mismatch on GET /attendance?schoolId=...', async () => {
      await request(app.getHttpServer())
        .get('/attendance?schoolId=school-2')
        .set('x-test-profile', 'teacher_school_1')
        .expect(403);
    });
  });

  describe('Transport endpoint authz', () => {
    it('allows Admin with transport permission on GET /transport/buses', async () => {
      await request(app.getHttpServer())
        .get('/transport/buses')
        .set('x-test-profile', 'admin_school_1')
        .expect(200);
    });

    it('rejects Admin missing transport permission', async () => {
      await request(app.getHttpServer())
        .get('/transport/buses')
        .set('x-test-profile', 'admin_school_1_no_transport_perm')
        .expect(403);
    });

    it('rejects company superadmin on school-scoped transport endpoint', async () => {
      await request(app.getHttpServer())
        .get('/transport/buses')
        .set('x-test-profile', 'company_superadmin')
        .expect(403);
    });
  });

  describe('Notifications endpoint authz', () => {
    it('allows Teacher on GET /notifications/unread-count', async () => {
      await request(app.getHttpServer())
        .get('/notifications/unread-count')
        .set('x-test-profile', 'teacher_school_1')
        .expect(200);
    });

    it('rejects company superadmin on school-scoped notifications endpoint', async () => {
      await request(app.getHttpServer())
        .get('/notifications/unread-count')
        .set('x-test-profile', 'company_superadmin')
        .expect(403);
    });

    it('rejects scope mismatch on notifications endpoint', async () => {
      await request(app.getHttpServer())
        .get('/notifications/unread-count?schoolId=school-2')
        .set('x-test-profile', 'teacher_school_1')
        .expect(403);
    });
  });

  describe('Medical parent-child endpoint authz', () => {
    it('allows Parent on linked child endpoint', async () => {
      await request(app.getHttpServer())
        .get('/medical/my-children/11111111-1111-1111-1111-111111111111/records')
        .set('x-test-profile', 'parent_school_1')
        .expect(200);
    });

    it('rejects non-parent role on parent-only endpoint', async () => {
      await request(app.getHttpServer())
        .get('/medical/my-children/11111111-1111-1111-1111-111111111111/records')
        .set('x-test-profile', 'teacher_school_1')
        .expect(403);
    });

    it('rejects parent on unlinked child endpoint', async () => {
      await request(app.getHttpServer())
        .get('/medical/my-children/22222222-2222-2222-2222-222222222222/summary')
        .set('x-test-profile', 'parent_school_1')
        .expect(403);
    });
  });
});
