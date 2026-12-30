import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StudentStatus } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { FeesFinanceService } from '../../../operations/fees-finance/fees-finance.service';
import {
  QueryFinanceAudienceListDto,
  QueryStudentLedgerDto,
} from '../../../operations/fees-finance/dto';
import { ComplaintsService } from '../../../engagement/complaints/complaints.service';
import {
  CreateComplaintDto,
  QueryMyComplaintsDto,
} from '../../../engagement/complaints/dto/complaint.dto';
import { NotificationQueryService } from '../../../engagement/notifications/services/notification-query.service';
import { QueryNotificationsDto } from '../../../engagement/notifications/dto';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';
import { StudentSelfQueryDto } from './dto/student-self-service.dto';
import { AcademicContextService } from '../../../academics/academic-years/services/academic-context.service';
import { Optional } from '@nestjs/common';

type SelfIdentity = {
  id: string;
  userId: string;
  schoolId: string;
  studentCode: string;
  admissionNumber: string | null;
  status: StudentStatus;
  admissionStatus: string;
  birthDate: Date | null;
  gender: string | null;
  nationality: string | null;
  address: string | null;
  user: {
    fullName: string;
    nameAr: string | null;
    email: string | null;
    phone: string | null;
    avatar: string | null;
  };
};

@Injectable()
export class StudentSelfService {
  private readonly maxHistoryDays = 366;

  constructor(
    private readonly prisma: PrismaService,
    private readonly feesFinance: FeesFinanceService,
    private readonly complaints: ComplaintsService,
    private readonly notificationQuery: NotificationQueryService,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  async getAcademicContextForUser(userId: string, schoolId: string, academicYearId?: string) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getAcademicContext(student.id, schoolId, academicYearId);
  }

  async getAttendanceForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getAttendance(student.id, schoolId, query);
  }

  async getGradesForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getGrades(student.id, schoolId, query);
  }

  async getPerformanceForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getPerformance(student.id, schoolId, query);
  }

  async getExamsForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getExams(student.id, schoolId, query);
  }

  async getHomeworkForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getHomework(student.id, schoolId, query);
  }

  async getTimetableForUser(userId: string, schoolId: string) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getTimetable(student.id, schoolId);
  }

  async getMaterialsForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getMaterials(student.id, schoolId, query);
  }

  async getActivitiesForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getActivities(student.id, schoolId, query);
  }

  async getEventsForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getEvents(student.id, schoolId, query);
  }

  async getFinanceSummaryForUser(userId: string, schoolId: string) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinanceSummary(student.id, schoolId);
  }

  async getFinanceInvoicesForUser(
    userId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinanceInvoices(student.id, schoolId, query);
  }

  async getFinanceInvoiceDetailsForUser(userId: string, schoolId: string, invoiceId: string) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinanceInvoiceDetails(student.id, schoolId, invoiceId);
  }

  async getFinanceInstallmentsForUser(
    userId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinanceInstallments(student.id, schoolId, query);
  }

  async getFinancePaymentsForUser(
    userId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinancePayments(student.id, schoolId, query);
  }

  async getFinanceLedgerForUser(userId: string, schoolId: string, query: QueryStudentLedgerDto) {
    const student = await this.resolveStudent(userId, schoolId);
    return this.getFinanceLedger(student.id, schoolId, query);
  }

  async createPaymentIntentForUser(
    userId: string,
    schoolId: string,
    dto: import('../../../operations/fees-finance/dto').CreateAudiencePaymentIntentDto,
  ) {
    await this.resolveStudent(userId, schoolId);
    return this.feesFinance.createStudentPaymentIntent(userId, schoolId, dto);
  }

  async getPaymentIntentForUser(userId: string, schoolId: string, intentId: string) {
    await this.resolveStudent(userId, schoolId);
    return this.feesFinance.getStudentPaymentIntent(userId, schoolId, intentId);
  }

  async confirmPaymentIntentForUser(
    userId: string,
    schoolId: string,
    intentId: string,
    dto: import('../../../operations/fees-finance/dto').ConfirmAudiencePaymentIntentDto,
  ) {
    await this.resolveStudent(userId, schoolId);
    return this.feesFinance.confirmStudentPaymentIntent(userId, schoolId, intentId, dto);
  }

  async getWalletForUser(userId: string, schoolId: string, query: StudentSelfQueryDto) {
    const student = await this.resolveStudent(userId, schoolId);
    const wallet = await this.prisma.studentWallets.findFirst({
      where: { studentId: student.id, schoolId },
      select: {
        id: true,
        balance: true,
        isFrozen: true,
        frozenAt: true,
        frozenReason: true,
        updatedAt: true,
      },
    });
    if (!wallet)
      return {
        wallet: null,
        transactions: {
          data: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        },
      };
    const where = { schoolId, walletId: wallet.id };
    const [total, transactions] = await this.paginate(
      () => this.prisma.walletTransactions.count({ where }),
      () =>
        this.prisma.walletTransactions.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          select: {
            id: true,
            amount: true,
            transactionType: true,
            paymentMethod: true,
            note: true,
            balanceBefore: true,
            balanceAfter: true,
            currency: true,
            createdAt: true,
          },
        }),
    );
    return {
      wallet: {
        id: wallet.id,
        balance: wallet.balance === null ? 0 : Number(wallet.balance),
        isFrozen: wallet.isFrozen,
        frozenAt: wallet.frozenAt,
        frozenReason: wallet.frozenReason,
        updatedAt: wallet.updatedAt,
      },
      transactions: this.listResponse(
        transactions.map((item) => ({
          ...item,
          amount: Number(item.amount),
          balanceBefore: item.balanceBefore === null ? null : Number(item.balanceBefore),
          balanceAfter: item.balanceAfter === null ? null : Number(item.balanceAfter),
        })),
        query,
        total,
      ),
    };
  }

  async createComplaintForUser(
    userId: string,
    schoolId: string,
    user: AuthUserContext,
    dto: { categoryId: string; subject: string; description: string; attachmentIds?: string[] },
  ) {
    const student = await this.resolveStudent(userId, schoolId);
    const complaintDto: CreateComplaintDto = { ...dto, relatedStudentId: student.id };
    return this.complaints.create(complaintDto, user, schoolId);
  }

  async resolveStudent(userId: string, schoolId: string): Promise<SelfIdentity> {
    if (!userId || !schoolId) {
      throw new ForbiddenException('Authenticated student school context is required');
    }

    const students = await this.prisma.students.findMany({
      where: { userId, schoolId, isDeleted: false },
      select: {
        id: true,
        userId: true,
        schoolId: true,
        studentCode: true,
        admissionNumber: true,
        status: true,
        admissionStatus: true,
        birthDate: true,
        gender: true,
        nationality: true,
        address: true,
        users: {
          select: { fullName: true, nameAr: true, email: true, phone: true, avatar: true },
        },
      },
    });

    if (students.length !== 1) {
      throw new ForbiddenException('Student account is not linked to exactly one active profile');
    }

    const student = students[0];
    if (student.status !== StudentStatus.Active) {
      throw new ForbiddenException(
        'Student self-service is available only while the student profile is Active',
      );
    }
    return {
      id: student.id,
      userId: student.userId,
      schoolId: student.schoolId,
      studentCode: student.studentCode,
      admissionNumber: student.admissionNumber,
      status: student.status,
      admissionStatus: student.admissionStatus,
      birthDate: student.birthDate,
      gender: student.gender,
      nationality: student.nationality,
      address: student.address,
      user: student.users ?? {
        fullName: '',
        nameAr: null,
        email: null,
        phone: null,
        avatar: null,
      },
    };
  }

  async getProfile(userId: string, schoolId: string) {
    const identity = await this.resolveStudent(userId, schoolId);
    const context = await this.getAcademicContext(identity.id, schoolId);

    return {
      id: identity.id,
      studentCode: identity.studentCode,
      admissionNumber: identity.admissionNumber,
      status: identity.status,
      admissionStatus: identity.admissionStatus,
      birthDate: identity.birthDate,
      gender: identity.gender,
      nationality: identity.nationality,
      address: identity.address,
      displayName: identity.user.fullName,
      displayNameAr: identity.user.nameAr,
      contact: { email: identity.user.email, phone: identity.user.phone },
      avatar: identity.user.avatar,
      academicContext: context,
    };
  }

  async getAcademicContext(studentId: string, schoolId: string, academicYearId?: string) {
    const academicYear = await this.resolveAcademicYear(schoolId, academicYearId);
    const enrollments = academicYear
      ? await this.prisma.studentAcademicYears.findMany({
          where: { studentId, schoolId, academicYearId: academicYear.id },
          include: {
            academicYears: {
              select: {
                id: true,
                name: true,
                nameAr: true,
                startDate: true,
                endDate: true,
                status: true,
              },
            },
            gradeLevels: { select: { id: true, name: true, nameAr: true, code: true } },
            classes: { select: { id: true, name: true, nameAr: true } },
          },
          orderBy: { enrolledAt: 'desc' },
        })
      : [];

    const enrollment = enrollments[0] ?? null;
    const term = academicYear ? await this.resolveCurrentTerm(schoolId, academicYear.id) : null;

    return {
      currentAcademicYear: academicYear,
      currentTerm: term,
      enrollment: enrollment
        ? {
            id: enrollment.id,
            status: enrollment.status,
            placementStatus: enrollment.placementStatus,
            academicYear: enrollment.academicYears,
            gradeLevel: enrollment.gradeLevels,
            class: enrollment.classes,
          }
        : null,
      enrollments: enrollments.map((item) => ({
        id: item.id,
        status: item.status,
        placementStatus: item.placementStatus,
        academicYear: item.academicYears,
        gradeLevel: item.gradeLevels,
        class: item.classes,
      })),
    };
  }

  async getAttendance(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const { dateFrom, dateTo } = this.resolveDateRange(query, 30);
    const where: Prisma.AttendanceWhereInput = {
      studentId,
      schoolId,
      isDeleted: false,
      timestamp: { gte: dateFrom, lte: dateTo },
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.attendance.count({ where }),
      () =>
        this.prisma.attendance.findMany({
          where,
          orderBy: { timestamp: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          select: {
            id: true,
            attendanceDate: true,
            eventType: true,
            timestamp: true,
            status: true,
            locationType: true,
            locationName: true,
            contextType: true,
          },
        }),
    );

    return this.listResponse(rows, query, total);
  }

  async getGrades(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    await this.assertAcademicFilter(studentId, schoolId, query);
    const where: Prisma.GradesWhereInput = {
      studentId,
      schoolId,
      isDeleted: false,
      // Students only ever see published grades.
      status: 'published',
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.grades.count({ where }),
      () =>
        this.prisma.grades.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            subjects: { select: { id: true, name: true, nameAr: true, code: true } },
            academicYears: { select: { id: true, name: true, nameAr: true } },
            classes: { select: { id: true, name: true, nameAr: true } },
            exams: { select: { id: true, name: true, nameAr: true, examDate: true } },
          },
        }),
    );

    return this.listResponse(
      rows.map((row) => ({
        id: row.id,
        subject: row.subjects,
        academicYear: row.academicYears,
        class: row.classes,
        exam: row.exams,
        examType: row.examType,
        score: row.score === null ? null : Number(row.score),
        maxScore: row.maxScore === null ? null : Number(row.maxScore),
        gradeLabel: row.gradeLabel,
        gradeLabelAr: row.gradeLabelAr,
        gpaValue: row.gpaValue === null ? null : Number(row.gpaValue),
        remarks: row.remarks,
        remarksAr: row.remarksAr,
      })),
      query,
      total,
    );
  }

  async getPerformance(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    await this.assertAcademicFilter(studentId, schoolId, query);
    const where: Prisma.GradesWhereInput = {
      studentId,
      schoolId,
      isDeleted: false,
      // Students only ever see published grades.
      status: 'published',
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
    };
    const rows = await this.prisma.grades.findMany({
      where,
      select: {
        subjectId: true,
        score: true,
        maxScore: true,
        gpaValue: true,
        gradeLabel: true,
        subjects: { select: { id: true, name: true, nameAr: true } },
      },
    });
    if (!rows.length)
      return { totalGrades: 0, overallAverage: null, overallGpa: null, subjects: [] };

    const groups = new Map<string, typeof rows>();
    for (const row of rows) {
      if (!row.subjectId) continue;
      const group = groups.get(row.subjectId) ?? [];
      group.push(row);
      groups.set(row.subjectId, group);
    }
    const subjects = [...groups.values()].map((items) => {
      const first = items[0];
      const scoreValues = items
        .filter((item) => item.score !== null)
        .map((item) => Number(item.score));
      const gpaValues = items
        .filter((item) => item.gpaValue !== null)
        .map((item) => Number(item.gpaValue));
      return {
        subject: first.subjects,
        averageScore: scoreValues.length
          ? this.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length)
          : null,
        averageGpa: gpaValues.length
          ? this.round(gpaValues.reduce((a, b) => a + b, 0) / gpaValues.length)
          : null,
        latestGrade: items[0].gradeLabel,
        totalGrades: items.length,
      };
    });
    const scores = rows.filter((row) => row.score !== null).map((row) => Number(row.score));
    const gpas = rows.filter((row) => row.gpaValue !== null).map((row) => Number(row.gpaValue));
    return {
      totalGrades: rows.length,
      overallAverage: scores.length
        ? this.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null,
      overallGpa: gpas.length ? this.round(gpas.reduce((a, b) => a + b, 0) / gpas.length) : null,
      subjects,
    };
  }

  async getExams(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const context = await this.getEnrollmentContext(studentId, schoolId, query.academicYearId);
    if (!context.academicYear || !context.classIds.length) return this.listResponse([], query, 0);
    const where: Prisma.ExamsWhereInput = {
      schoolId,
      academicYearId: context.academicYear.id,
      classId: { in: context.classIds },
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            examDate: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : query.upcoming
          ? { examDate: { gte: this.startOfDay(new Date()) } }
          : {}),
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.exams.count({ where }),
      () =>
        this.prisma.exams.findMany({
          where,
          orderBy: { examDate: 'asc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            subject: { select: { id: true, name: true, nameAr: true } },
            class: { select: { id: true, name: true, nameAr: true } },
            academicYear: { select: { id: true, name: true, nameAr: true } },
          },
        }),
    );
    return this.listResponse(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        nameAr: row.nameAr,
        type: row.type,
        examDate: row.examDate,
        startTime: row.startTime,
        endTime: row.endTime,
        duration: row.duration,
        totalMarks: Number(row.totalMarks),
        passingMarks: Number(row.passingMarks),
        subject: row.subject,
        class: row.class,
        academicYear: row.academicYear,
      })),
      query,
      total,
    );
  }

  async getHomework(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const context = await this.getEnrollmentContext(studentId, schoolId, query.academicYearId);
    if (!context.classIds.length) return this.listResponse([], query, 0);
    const now = new Date();
    const where: Prisma.HomeworkWhereInput = {
      schoolId,
      classId: { in: context.classIds },
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.upcoming === true ? { dueDate: { gte: now } } : {}),
      ...(query.upcoming === false ? { dueDate: { lt: now } } : {}),
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.homework.count({ where }),
      () =>
        this.prisma.homework.findMany({
          where,
          orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            subject: { select: { id: true, name: true, nameAr: true } },
            class: { select: { id: true, name: true, nameAr: true } },
            submissions: {
              where: { studentId, schoolId },
              take: 1,
              orderBy: { submittedAt: 'desc' },
            },
          },
        }),
    );
    return this.listResponse(
      rows.map((row) => ({
        id: row.id,
        title: row.title,
        titleAr: row.titleAr,
        description: row.description,
        attachmentUrl: row.attachmentUrl,
        dueDate: row.dueDate,
        totalMarks: row.totalMarks === null ? null : Number(row.totalMarks),
        subject: row.subject,
        class: row.class,
        submission: row.submissions[0]
          ? {
              id: row.submissions[0].id,
              submittedAt: row.submissions[0].submittedAt,
              submittedText: row.submissions[0].submittedText,
              submissionUrl: row.submissions[0].submissionUrl,
              marksObtained:
                row.submissions[0].marksObtained === null
                  ? null
                  : Number(row.submissions[0].marksObtained),
              feedback: row.submissions[0].feedback,
              isLate: row.submissions[0].isLate,
            }
          : null,
      })),
      query,
      total,
    );
  }

  async getHomeworkDetailsForUser(userId: string, schoolId: string, homeworkId: string) {
    const student = await this.resolveStudent(userId, schoolId);
    const context = await this.getEnrollmentContext(student.id, schoolId);
    if (!context.classIds.length) throw new NotFoundException('Homework not found');
    const row = await this.prisma.homework.findFirst({
      where: { id: homeworkId, schoolId, classId: { in: context.classIds } },
      include: {
        subject: { select: { id: true, name: true, nameAr: true } },
        class: { select: { id: true, name: true, nameAr: true } },
        submissions: { where: { studentId: student.id, schoolId }, take: 1 },
      },
    });
    if (!row) throw new NotFoundException('Homework not found');
    const submission = row.submissions[0];
    return {
      id: row.id, title: row.title, titleAr: row.titleAr, description: row.description,
      attachmentUrl: row.attachmentUrl, dueDate: row.dueDate,
      totalMarks: row.totalMarks === null ? null : Number(row.totalMarks),
      subject: row.subject, class: row.class,
      submission: submission ? {
        id: submission.id, submittedAt: submission.submittedAt,
        submittedText: submission.submittedText, submissionUrl: submission.submissionUrl,
        marksObtained: submission.marksObtained === null ? null : Number(submission.marksObtained),
        feedback: submission.feedback, gradedAt: submission.gradedAt, isLate: submission.isLate,
      } : null,
    };
  }

  /**
   * Weekly timetable for the student's own current enrollment only.
   * Scoped to the authenticated school, the current academic year and the
   * current term; entries without a term are year-wide and stay visible.
   * The caller (student self or a validated parent) never supplies a class.
   */
  async getTimetable(studentId: string, schoolId: string) {
    const academicYear = await this.resolveAcademicYear(schoolId);
    const emptyDays = () =>
      StudentSelfService.TIMETABLE_DAYS.map((dayOfWeek) => ({ dayOfWeek, entries: [] as any[] }));
    if (!academicYear) {
      return { class: null, academicYear: null, term: null, days: emptyDays() };
    }

    const term = await this.resolveCurrentTerm(schoolId, academicYear.id);
    const enrollment = await this.prisma.studentAcademicYears.findFirst({
      where: {
        studentId,
        schoolId,
        academicYearId: academicYear.id,
        placementStatus: 'assigned',
        classId: { not: null },
      },
      orderBy: { enrolledAt: 'desc' },
      select: {
        classId: true,
        classes: { select: { id: true, name: true, nameAr: true } },
      },
    });

    const yearView = {
      id: academicYear.id,
      name: academicYear.name,
      nameAr: academicYear.nameAr ?? null,
    };
    const termView = term ? { id: term.id, name: term.name, nameAr: term.nameAr ?? null } : null;
    if (!enrollment?.classId || !enrollment.classes) {
      return { class: null, academicYear: yearView, term: termView, days: emptyDays() };
    }

    const rows = await this.prisma.timetables.findMany({
      where: {
        schoolId,
        classId: enrollment.classId,
        academicYearId: academicYear.id,
        status: 'active',
        ...(term ? { OR: [{ termId: term.id }, { termId: null }] } : { termId: null }),
      },
      orderBy: [{ periodNumber: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        dayOfWeek: true,
        periodNumber: true,
        startTime: true,
        endTime: true,
        location: true,
        subjects: { select: { id: true, name: true, nameAr: true } },
        users: { select: { fullName: true, nameAr: true } },
      },
    });

    const days = emptyDays();
    const byDay = new Map<string, any[]>(days.map((day) => [day.dayOfWeek, day.entries]));
    for (const row of rows) {
      const entries = row.dayOfWeek ? byDay.get(row.dayOfWeek) : undefined;
      if (!entries) continue;
      entries.push({
        id: row.id,
        periodNumber: row.periodNumber,
        startTime: this.formatTime(row.startTime),
        endTime: this.formatTime(row.endTime),
        subject: row.subjects
          ? { id: row.subjects.id, name: row.subjects.name, nameAr: row.subjects.nameAr ?? null }
          : null,
        teacherName: row.users?.fullName ?? row.users?.nameAr ?? null,
        location: row.location ?? null,
      });
    }
    for (const day of days) {
      day.entries.sort(
        (a, b) =>
          (a.periodNumber ?? Number.MAX_SAFE_INTEGER) - (b.periodNumber ?? Number.MAX_SAFE_INTEGER) ||
          a.startTime.localeCompare(b.startTime),
      );
    }

    return {
      class: {
        id: enrollment.classes.id,
        name: enrollment.classes.name,
        nameAr: enrollment.classes.nameAr ?? null,
      },
      academicYear: yearView,
      term: termView,
      days,
    };
  }

  private static readonly TIMETABLE_DAYS = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ] as const;

  private formatTime(value: Date): string {
    return value.toISOString().slice(11, 16);
  }

  async getMaterials(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const context = await this.getEnrollmentContext(studentId, schoolId, query.academicYearId);
    if (!context.classIds.length) return this.listResponse([], query, 0);
    const classSubjects = await this.prisma.classSubjects.findMany({
      where: { schoolId, classId: { in: context.classIds } },
      select: { subjectId: true },
    });
    const subjectIds = [...new Set(classSubjects.map((item) => item.subjectId))];
    if (!subjectIds.length) return this.listResponse([], query, 0);
    const where: Prisma.SubjectMaterialsWhereInput = {
      schoolId,
      subjectId: { in: subjectIds },
      isVisible: true,
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.subjectMaterials.count({ where }),
      () =>
        this.prisma.subjectMaterials.findMany({
          where,
          orderBy: { uploadedAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            subject: { select: { id: true, name: true, nameAr: true } },
            teacher: { select: { id: true, users: { select: { fullName: true, nameAr: true } } } },
          },
        }),
    );
    return this.listResponse(
      rows.map((row) => ({
        id: row.id,
        title: row.title,
        titleAr: row.titleAr,
        description: row.description,
        materialType: row.materialType,
        fileUrl: row.fileUrl,
        externalUrl: row.externalUrl,
        uploadedAt: row.uploadedAt,
        subject: row.subject,
        teacher: row.teacher
          ? {
              id: row.teacher.id,
              name: row.teacher.users?.fullName,
              nameAr: row.teacher.users?.nameAr,
            }
          : null,
      })),
      query,
      total,
    );
  }

  async getActivities(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const where: Prisma.ActivityRegistrationsWhereInput = {
      schoolId,
      studentId,
      ...(query.dateFrom || query.dateTo
        ? {
            registeredAt: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
    };
    const [total, rows] = await this.paginate(
      () => this.prisma.activityRegistrations.count({ where }),
      () =>
        this.prisma.activityRegistrations.findMany({
          where,
          orderBy: { registeredAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: { activities: true },
        }),
    );
    return this.listResponse(
      rows.map((row) => ({
        id: row.id,
        status: row.status,
        registeredAt: row.registeredAt,
        activity: row.activities
          ? {
              id: row.activities.id,
              name: row.activities.name,
              nameAr: row.activities.nameAr,
              description: row.activities.description,
              startDate: row.activities.startDate,
              endDate: row.activities.endDate,
              location: row.activities.location,
              status: row.activities.status,
            }
          : null,
      })),
      query,
      total,
    );
  }

  async getEvents(studentId: string, schoolId: string, query: StudentSelfQueryDto) {
    const context = await this.getEnrollmentContext(studentId, schoolId, query.academicYearId);
    const from = query.dateFrom ? new Date(query.dateFrom) : this.startOfDay(new Date());
    const to = query.dateTo
      ? new Date(query.dateTo)
      : new Date(from.getTime() + 90 * 24 * 60 * 60 * 1000);
    const rows = await this.prisma.events.findMany({
      where: {
        schoolId,
        eventStatus: 'Confirmed',
        isDeleted: false,
        startTime: { gte: from, lte: to },
      },
      orderBy: { startTime: 'asc' },
      take: query.limit,
    });
    const visible = rows.filter((row) =>
      this.eventVisible(row.audience, studentId, context.gradeLevelId, context.classId),
    );
    return this.listResponse(
      visible.map((row) => ({
        id: row.id,
        title: row.title,
        titleAr: row.titleAr,
        description: row.description,
        descriptionAr: row.descriptionAr,
        startTime: row.startTime,
        endTime: row.endTime,
        venue: row.venue,
        venueAr: row.venueAr,
        isAllDay: row.isAllDay,
        requireRsvp: row.requireRsvp,
      })),
      query,
      visible.length,
    );
  }

  async getFinanceSummary(studentId: string, schoolId: string) {
    return this.feesFinance.getAudienceFinanceSummary(studentId, schoolId);
  }

  async getFinanceInvoices(
    studentId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const result = await this.feesFinance.listAudienceInvoices(studentId, query, schoolId);
    return this.financeListResponse(result);
  }

  async getFinanceInvoiceDetails(studentId: string, schoolId: string, invoiceId: string) {
    return this.feesFinance.getAudienceInvoiceDetails(studentId, invoiceId, schoolId);
  }

  async getFinanceInstallments(
    studentId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const result = await this.feesFinance.listAudienceInstallments(studentId, query, schoolId);
    return this.financeListResponse(result);
  }

  async getFinancePayments(
    studentId: string,
    schoolId: string,
    query: QueryFinanceAudienceListDto,
  ) {
    const result = await this.feesFinance.listAudiencePayments(studentId, query, schoolId);
    return this.financeListResponse(result);
  }

  async getFinanceLedger(studentId: string, schoolId: string, query: QueryStudentLedgerDto) {
    const result = await this.feesFinance.getAudienceLedger(studentId, query, schoolId);
    return {
      data: result.data,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
      balance: result.balance,
    };
  }

  async getNotifications(userId: string, query: QueryNotificationsDto) {
    const result = await this.notificationQuery.findUserNotifications(userId, query);
    return {
      data: result.data,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.totalItems,
        totalPages: result.totalPages,
      },
      unreadCount: result.unreadCount,
    };
  }

  async markNotificationRead(userId: string, schoolId: string, notificationId: string) {
    const result = await this.prisma.userNotifications.updateMany({
      where: { id: notificationId, userId, schoolId, isRead: false, isSent: true, inAppVisible: true },
      data: { isRead: true, readAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Notification not found');
    await this.notificationQuery.invalidateUnreadCountCache(userId);
    return { success: true };
  }

  async markAllNotificationsRead(userId: string, schoolId: string) {
    const result = await this.prisma.userNotifications.updateMany({
      where: { userId, schoolId, isRead: false, isSent: true, inAppVisible: true },
      data: { isRead: true, readAt: new Date() },
    });
    await this.notificationQuery.invalidateUnreadCountCache(userId);
    return { count: result.count };
  }

  async getComplaintCategories(schoolId: string) {
    return this.complaints.categories(schoolId);
  }

  async createComplaint(
    studentId: string,
    user: AuthUserContext,
    schoolId: string,
    dto: CreateComplaintDto,
  ) {
    return this.complaints.create({ ...dto, relatedStudentId: studentId }, user, schoolId);
  }

  async listComplaints(userId: string, schoolId: string, query: QueryMyComplaintsDto) {
    return this.complaints.listMine(query, userId, schoolId);
  }

  async getComplaint(id: string, userId: string, schoolId: string) {
    return this.complaints.getMine(id, userId, schoolId);
  }

  private async getEnrollmentContext(studentId: string, schoolId: string, academicYearId?: string) {
    const academicYear = await this.resolveAcademicYear(schoolId, academicYearId);
    if (!academicYear)
      return { academicYear: null, classIds: [], classId: null, gradeLevelId: null };
    const rows = await this.prisma.studentAcademicYears.findMany({
      where: { studentId, schoolId, academicYearId: academicYear.id },
      select: { classId: true, gradeLevelId: true, placementStatus: true },
    });
    const assigned = rows.filter((row) => row.placementStatus === 'assigned' && row.classId);
    return {
      academicYear,
      classIds: assigned.map((row) => row.classId as string),
      classId: assigned[0]?.classId ?? null,
      gradeLevelId: rows[0]?.gradeLevelId ?? null,
    };
  }

  private async assertAcademicFilter(
    studentId: string,
    schoolId: string,
    query: StudentSelfQueryDto,
  ) {
    if (query.termId) {
      const term = await this.prisma.academicTerms.findFirst({
        where: { id: query.termId, schoolId, isDeleted: false },
        select: { academicYearId: true },
      });
      if (!term) throw new BadRequestException('Term does not belong to this school');
      if (query.academicYearId && query.academicYearId !== term.academicYearId)
        throw new BadRequestException('Term does not belong to the selected academic year');
      query.academicYearId = term.academicYearId;
    }
    if (query.academicYearId) {
      const enrollment = await this.prisma.studentAcademicYears.findFirst({
        where: { studentId, schoolId, academicYearId: query.academicYearId },
      });
      if (!enrollment)
        throw new ForbiddenException('Student is not enrolled in the selected academic year');
    }
  }

  private async resolveAcademicYear(schoolId: string, academicYearId?: string) {
    if (academicYearId) {
      const year = await this.prisma.academicYears.findFirst({
        where: { id: academicYearId, schoolId, deletedAt: null },
      });
      if (!year) throw new BadRequestException('Academic year does not belong to this school');
      return year;
    }
    if (this.academicContext) return this.academicContext.getCurrentYear(schoolId);
    return this.prisma.academicYears.findFirst({
      where: { schoolId, status: 'active', deletedAt: null },
      orderBy: { startDate: 'desc' },
    });
  }

  private async resolveCurrentTerm(schoolId: string, academicYearId: string) {
    if (this.academicContext) {
      const term = await this.academicContext.getCurrentTerm(schoolId, academicYearId);
      return term
        ? {
            id: term.id,
            name: term.name,
            nameAr: term.nameAr,
            startDate: term.startDate,
            endDate: term.endDate,
            status: term.status,
          }
        : null;
    }
    const today = this.startOfDay(new Date());
    return this.prisma.academicTerms.findFirst({
      where: {
        schoolId,
        academicYearId,
        isDeleted: false,
        status: 'active',
        startDate: { lte: today },
        endDate: { gte: today },
      },
      select: { id: true, name: true, nameAr: true, startDate: true, endDate: true, status: true },
    });
  }

  private resolveDateRange(query: StudentSelfQueryDto, defaultDays: number) {
    const to = query.dateTo ? new Date(query.dateTo) : new Date();
    const from = query.dateFrom
      ? new Date(query.dateFrom)
      : new Date(to.getTime() - defaultDays * 24 * 60 * 60 * 1000);
    if (from > to) throw new BadRequestException('dateFrom must be before dateTo');
    if ((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000) > this.maxHistoryDays)
      throw new BadRequestException(`Date range cannot exceed ${this.maxHistoryDays} days`);
    return { dateFrom: from, dateTo: to };
  }

  private eventVisible(
    audience: Prisma.JsonValue | null,
    studentId: string,
    gradeLevelId: string | null,
    classId: string | null,
  ) {
    if (!audience || typeof audience !== 'object' || Array.isArray(audience)) return true;
    const target = audience as Record<string, unknown>;
    const roles = this.toStringArray(target.roles);
    const students = this.toStringArray(target.students ?? target.studentIds);
    const classes = this.toStringArray(target.classes ?? target.classIds);
    const grades = this.toStringArray(target.gradeLevels ?? target.gradeIds);
    const constrained = roles.length || students.length || classes.length || grades.length;
    if (!constrained) return true;
    return (
      (roles.length > 0 && roles.some((role) => role.toLowerCase() === 'student')) ||
      students.includes(studentId) ||
      (!!classId && classes.includes(classId)) ||
      (!!gradeLevelId && grades.includes(gradeLevelId))
    );
  }

  private toStringArray(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }

  private startOfDay(value: Date) {
    const result = new Date(value);
    result.setHours(0, 0, 0, 0);
    return result;
  }
  private round(value: number) {
    return Math.round(value * 100) / 100;
  }

  private listResponse<T>(data: T[], query: StudentSelfQueryDto, total: number) {
    return {
      data,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  private financeListResponse<
    T extends { data: unknown[]; page: number; limit: number; total: number; totalPages: number },
  >(result: T) {
    return {
      data: result.data,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  }

  private async paginate<T>(
    count: () => Promise<number>,
    fetch: () => Promise<T[]>,
  ): Promise<[number, T[]]> {
    return Promise.all([count(), fetch()]);
  }
}
