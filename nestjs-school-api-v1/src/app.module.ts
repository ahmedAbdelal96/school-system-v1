import { Module } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './database/prisma/prisma.module';
import { LoggerModule } from './logger/logger.module';
import { AuthModule } from './modules/platform/auth/auth.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { AppLoggerService } from './logger/logger.service';
import { SchoolsModule } from './modules/platform/schools/schools.module';
import { UsersModule } from './modules/platform/users/users.module';
import { AcademicYearsModule } from './modules/academics/academic-years/academic-years.module';
import { GradeLevelsModule } from './modules/academics/grade-levels/grade-levels.module';
import { SubjectsModule } from './modules/academics/subjects/subjects.module';
import { ClassesModule } from './modules/academics/classes/classes.module';
import { TeachersModule } from './modules/people/teachers/teachers.module';
import { ParentsModule } from './modules/people/parents/parents.module';
import { ClassSubjectsModule } from './modules/academics/class-subjects/class-subjects.module';
import { CurriculumModule } from './modules/academics/curriculum/curriculum.module';
import { AssessmentModule } from './modules/academics/assessment/assessment.module';
import { TeacherSubjectsModule } from './modules/academics/teacher-subjects/teacher-subjects.module';
import { TimetablesModule } from './modules/academics/timetables/timetables.module';
import { GradingScalesModule } from './modules/academics/grading-scales/grading-scales.module';
import { ExamsModule } from './modules/academics/exams/exams.module';
import { ExamsReportsModule } from './modules/academics/exams-reports/exams-reports.module';
import { HomeworkReportsModule } from './modules/academics/homework-reports/homework-reports.module';
import { AcademicOperationsReportsModule } from './modules/academics/academic-operations-reports/academic-operations-reports.module';
// import { GradesModule } from './modules/academics/grades/grades.module';

// Configuration imports
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import appConfig from './config/app.config';
import redisConfig from './config/redis.config';
import emailConfig from './config/email.config';
import securityConfig from './config/security.config';
import { RolesModule } from './modules/platform/roles/roles.module';
import { PermissionsModule } from './modules/platform/permissions/permissions.module';
import { StorageModule } from './modules/operations/storage/storage.module';
import { UploadsModule } from './modules/operations/uploads/uploads.module';
import { StudentsModule } from './modules/people/students/students.module';
import { StudentSelfServiceModule } from './modules/people/students/self-service/student-self-service.module';
import { GradesModule } from './modules/academics/grades/grades.module';
import { HomeworkModule } from './modules/academics/homework/homework.module';
import { SubjectMaterialsModule } from './modules/academics/subject-materials/subject-materials.module';
import { TeacherNotesModule } from './modules/academics/teacher-notes/teacher-notes.module';
import { AttendanceModule } from './modules/academics/attendance/attendance.module';
import { ActivityAttendanceModule } from './modules/engagement/activity-attendance/activity-attendance.module';
import { AcademicCalendarModule } from './modules/academics/academic-calendar/academic-calendar.module';
import { AcademicTermsModule } from './modules/academics/academic-terms/academic-terms.module';
import { AttendanceReportsModule } from './modules/academics/attendance-reports/attendance-reports.module';
import { AnnouncementsEventsModule } from './modules/engagement/announcements-events/announcements-events.module';
import { MessagingModule } from './modules/engagement/messaging/messaging.module';
import { EngagementReportsModule } from './modules/engagement/engagement-reports/engagement-reports.module';
import { NotificationsModule } from './modules/engagement/notifications/notifications.module';
import { ExternalMessagingModule } from './modules/engagement/external-messaging/external-messaging.module';
import { TransportModule } from './modules/operations/transport/transport.module';
import { TransportReportsModule } from './modules/operations/transport-reports/transport-reports.module';
import { LibraryModule } from './modules/operations/library/library.module';
import { LibraryReportsModule } from './modules/operations/library-reports/library-reports.module';
import { MedicalReportsModule } from './modules/operations/medical-reports/medical-reports.module';
import { MedicalRecordsModule } from './modules/operations/medicalRecords/medical-records.module';
import { FeesFinanceModule } from './modules/operations/fees-finance/fees-finance.module';
import { FinanceReportsModule } from './modules/operations/finance-reports/finance-reports.module';
import { LedgerModule } from './modules/operations/ledger/ledger.module';
import { FinanceOperationsModule } from './modules/operations/finance-operations/finance-operations.module';
import { DevicesModule } from './modules/operations/devices/devices.module';
import { NfcModule } from './modules/operations/nfc/nfc.module';
import { WalletModule } from './modules/operations/wallet/wallet.module';
import { WalletFundingModule } from './modules/operations/wallet-funding/wallet-funding.module';
import { CafeteriaModule } from './modules/operations/cafeteria/cafeteria.module';
import { PerformanceInterceptor, BusinessLoggerInterceptor } from './interceptors';
import { ActivitiesModule } from './modules/engagement/activities/activities.module';
import { AuditLogsModule } from './modules/platform/audit-logs/audit-logs.module';
import { RateLimitsModule } from './modules/platform/rate-limits/rate-limits.module';
import { RateLimitGuard } from './modules/platform/rate-limits/rate-limits.guard';
import { SecurityModule } from './modules/platform/security/security.module';
import { SecurityComplianceReportsModule } from './modules/platform/security-compliance-reports/security-compliance-reports.module';
import { DashboardModule } from './modules/platform/dashboard/dashboard.module';
import { MessageSenderModule } from './shared/services/message-sender';
import { TenantContextInterceptor } from './common/tenant/tenant-context.interceptor';
import { CountersModule } from './modules/platform/counters/counters.module';
import { SchoolSetupModule } from './modules/platform/school-setup/school-setup.module';
import { StudentAdmissionModule } from './modules/people/students/admission/student-admission.module';
import { ComplaintsModule } from './modules/engagement/complaints/complaints.module';
import { PartnerManagementModule } from './modules/engagement/partner-management/partner-management.module';
import { OperationalRequestsModule } from './modules/operations/operational-requests/operational-requests.module';
import { EmployeeCommandModule } from './modules/platform/employee-command/employee-command.module';
import { OperationalGovernanceModule } from './modules/platform/operational-governance/operational-governance.module';
import { PrintingModule } from './modules/platform/printing/printing.module';
import { AdminOperationsModule } from './modules/operations/admin-operations/admin-operations.module';
import { PlatformOpsModule } from './modules/platform/platform-ops/platform-ops.module';
import { SubscriptionWriteGateInterceptor } from './modules/platform/platform-ops/subscription-write-gate.interceptor';
import { SensitiveAuditInterceptor } from './modules/platform/platform-ops/sensitive-audit.interceptor';

@Module({
  imports: [
    // Configuration Module - يحمل الـ environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [databaseConfig, jwtConfig, appConfig, redisConfig, emailConfig, securityConfig],
      envFilePath: ['.env.local', '.env'],
    }),

    // Logger Module - Winston logging
    LoggerModule,

    // Database Module - Prisma + Schema Manager
    PrismaModule,

    // Security Module - Encryption, 2FA, Email Verification
    SecurityModule,
    SecurityComplianceReportsModule,

    // Message Sender Module - SMS, Email, WhatsApp
    MessageSenderModule,

    // Global rate limiting
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),

    // Bull Queue Module - Redis-based job queue
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get('redis.host', 'localhost'),
          port: configService.get('redis.port', 6379),
          password: configService.get('redis.password'),
          db: configService.get('redis.db', 0),
          // Connection options to prevent hanging if Redis is not available
          connectTimeout: 5000,
        },
      }),
      inject: [ConfigService],
    }),

    // Auth Module - Authentication & Authorization
    AuthModule,

    SchoolsModule,

    UsersModule,

    RolesModule,
    PermissionsModule,

    AcademicYearsModule,

    GradeLevelsModule,

    SubjectsModule,

    ClassesModule,

    TeachersModule,

    ParentsModule,

    ClassSubjectsModule,

    CurriculumModule,
    AssessmentModule,

    TeacherSubjectsModule,

    StudentSelfServiceModule,
    StudentsModule,

    TimetablesModule,

    GradingScalesModule,

    ExamsModule,
    ExamsReportsModule,
    HomeworkReportsModule,
    AcademicOperationsReportsModule,

    // GradesModule,
    GradesModule,

    HomeworkModule,

    SubjectMaterialsModule,

    TeacherNotesModule,

    AttendanceModule,

    ActivityAttendanceModule,

    AcademicCalendarModule,
    AcademicTermsModule,

    AttendanceReportsModule,
    AnnouncementsEventsModule,
    MessagingModule,
    EngagementReportsModule,
    ExternalMessagingModule,
    NotificationsModule,

    // File Upload Modules
    StorageModule, // Storage providers (local, S3, Azure)
    UploadsModule,
    NotificationsModule,
    TransportModule,
    TransportReportsModule,
    LibraryModule,
    LibraryReportsModule,
    MedicalReportsModule,
    MedicalRecordsModule,
    FeesFinanceModule,
    FinanceReportsModule,
    LedgerModule,
    FinanceOperationsModule,
    DevicesModule,
    NfcModule,
    WalletModule,
    WalletFundingModule,
    CafeteriaModule,
    ActivitiesModule,
    AuditLogsModule,
    RateLimitsModule,
    DashboardModule,
    CountersModule,
    SchoolSetupModule,
    StudentAdmissionModule,
    ComplaintsModule,
    PartnerManagementModule,
    OperationalRequestsModule,
    EmployeeCommandModule,
    OperationalGovernanceModule,
    PrintingModule,
    AdminOperationsModule,
    PlatformOpsModule,

    // 🗄️ Archive Module - SUPERADMIN ONLY - Separate database for archived schools
    //ArchiveModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Global Exception Filter
    {
      provide: APP_FILTER,
      useFactory: (logger: AppLoggerService) => {
        return new AllExceptionsFilter(logger);
      },
      inject: [AppLoggerService],
    },
    // Global rate limit guard (NestJS built-in)
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Custom Rate Limit Guard (database-driven)
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    // Global Performance Interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
    // Subscription expiry gate: reads/exports always work; writes pause
    // only after the grace period, with a clear Arabic message.
    {
      provide: APP_INTERCEPTOR,
      useClass: SubscriptionWriteGateInterceptor,
    },
    // School-level audit trail for sensitive operations.
    {
      provide: APP_INTERCEPTOR,
      useClass: SensitiveAuditInterceptor,
    },
    // Global Performance Interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: PerformanceInterceptor,
    },
    // Global Business Logger Interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: BusinessLoggerInterceptor,
    },
  ],
})
export class AppModule {}
