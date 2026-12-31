import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import { ExternalMessageOutboxService } from '../../engagement/external-messaging/external-message-outbox.service';
import { StudentAdmissionService } from '../../people/students/admission/student-admission.service';
import { FeesFinanceService } from '../fees-finance/fees-finance.service';
import {
  allocateCapacity,
  isLateArrival,
  normalizePhone,
  stocktakeDiff,
} from './admin-operations.calc';

const dayOnly = (v: string | Date) =>
  new Date(`${new Date(v).toISOString().slice(0, 10)}T00:00:00.000Z`);
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/**
 * Admin-operations completion layer: builds ON existing activities /
 * medical / library / transport / payroll / admission tables, adding only
 * the missing workflows (templates, bulk register + waitlist + consent +
 * fee invoice, follow-ups, scan borrow + overdue reminder + stocktake,
 * bulk bus assign + stops, employee attendance + leave policy, online
 * admission, gate QR, basic HR vacancies). Every query is school-scoped;
 * public admission/gate resolve the school from an unguessable code/token
 * and fail closed. No history row is hard-deleted.
 */
@Injectable()
export class AdminOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContextService,
    private readonly outbox: ExternalMessageOutboxService,
    private readonly admission: StudentAdmissionService,
    @Optional() private readonly feesFinance?: FeesFinanceService,
  ) {}

  // ---------------- Activities ----------------
  async activityOverview(schoolId: string) {
    const now = dayOnly(new Date());
    const rows = await this.prisma.activities.findMany({
      where: { schoolId, isTemplate: false },
      orderBy: [{ startDate: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
    const regs = await this.prisma.activityRegistrations.groupBy({
      by: ['activityId', 'status'],
      where: { schoolId, activityId: { in: rows.map((r) => r.id) } },
      _count: { _all: true },
    });
    const counts = new Map<string, { registered: number; waitlisted: number }>();
    for (const r of regs) {
      if (!r.activityId) continue;
      const c = counts.get(r.activityId) ?? { registered: 0, waitlisted: 0 };
      if (r.status === 'registered') c.registered = r._count._all;
      if (r.status === 'waitlisted') c.waitlisted = r._count._all;
      counts.set(r.activityId, c);
    }
    const items = rows.map((a) => {
      const c = counts.get(a.id) ?? { registered: 0, waitlisted: 0 };
      return {
        ...a,
        feeAmount: Number(a.feeAmount),
        ...c,
        seatsLeft: a.maxParticipants == null ? null : Math.max(0, a.maxParticipants - c.registered),
        isFull: a.maxParticipants != null && c.registered >= a.maxParticipants,
        isUpcoming: !a.startDate || a.startDate >= now,
      };
    });
    return {
      upcoming: items.filter((i) => i.isUpcoming),
      full: items.filter((i) => i.isFull),
      templates: await this.prisma.activities.findMany({
        where: { schoolId, isTemplate: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      totals: {
        activities: items.length,
        upcoming: items.filter((i) => i.isUpcoming).length,
        full: items.filter((i) => i.isFull).length,
        waitlisted: items.reduce((s, i) => s + i.waitlisted, 0),
      },
    };
  }

  async createActivity(schoolId: string, dto: any) {
    let base: any = {};
    if (dto?.fromActivityId) {
      const src = await this.prisma.activities.findFirst({
        where: { id: dto.fromActivityId, schoolId },
      });
      if (!src) throw new NotFoundException('القالب/النشاط المصدر غير موجود في مدرستك');
      base = {
        name: src.name,
        nameAr: src.nameAr,
        description: src.description,
        category: src.category,
        location: src.location,
        maxParticipants: src.maxParticipants,
        kind: src.kind,
        feeAmount: src.feeAmount,
        requiresParentConsent: src.requiresParentConsent,
        sourceActivityId: src.id,
      };
    }
    const name = String(dto?.nameAr || dto?.name || base.nameAr || base.name || '').trim();
    if (!name) throw new BadRequestException('اسم النشاط مطلوب');
    const fee = dto?.feeAmount !== undefined ? Number(dto.feeAmount) : Number(base.feeAmount ?? 0);
    if (!(fee >= 0)) throw new BadRequestException('رسوم النشاط لا تكون سالبة');
    return this.prisma.activities.create({
      data: {
        schoolId,
        name: String(dto?.name || base.name || name),
        nameAr: String(dto?.nameAr || base.nameAr || name),
        description: dto?.description ?? base.description ?? null,
        category: dto?.category ?? base.category ?? null,
        location: dto?.location ?? base.location ?? null,
        kind: ['activity', 'game', 'trip', 'event'].includes(dto?.kind)
          ? dto.kind
          : (base.kind ?? 'activity'),
        startDate: dto?.startDate ? dayOnly(dto.startDate) : null,
        endDate: dto?.endDate ? dayOnly(dto.endDate) : null,
        maxParticipants:
          dto?.maxParticipants !== undefined ? dto.maxParticipants : (base.maxParticipants ?? 30),
        feeAmount: new Prisma.Decimal(fee),
        requiresParentConsent: dto?.requiresParentConsent ?? base.requiresParentConsent ?? false,
        isTemplate: Boolean(dto?.isTemplate),
        sourceActivityId: base.sourceActivityId ?? null,
      },
    });
  }

  private async ensureActivityInvoice(tx: any, schoolId: string, activity: any, studentId: string) {
    if (!this.feesFinance) {
      throw new BadRequestException('خدمة المالية غير متاحة لإصدار فاتورة النشاط');
    }
    return this.feesFinance.ensureActivityFeeInvoice(tx, schoolId, activity, studentId);
  }

  private async voidActivityInvoice(
    tx: any,
    schoolId: string,
    feeInvoiceId: string | null,
    reason: string,
    sourceType: string,
  ) {
    if (!feeInvoiceId) return null;
    if (!this.feesFinance) {
      throw new BadRequestException('خدمة المالية غير متاحة لإلغاء فاتورة النشاط');
    }
    const result = await this.feesFinance.voidInvoiceWithStudentCredit(tx, {
      invoiceId: feeInvoiceId,
      schoolId,
      reason,
      sourceType,
    });
    return result.studentCredit
      ? {
          studentCreditId: result.studentCredit.id,
          studentCreditAmount: Number(result.studentCredit.amount),
          studentCreditLabelAr: 'رصيد الطالب الدائن لدى المدرسة',
        }
      : null;
  }

  /** Bulk register by class and/or explicit student ids (combobox picks). */
  async bulkRegister(schoolId: string, activityId: string, dto: any) {
    const activity = await this.prisma.activities.findFirst({
      where: { id: activityId, schoolId },
    });
    if (!activity) throw new NotFoundException('النشاط غير موجود في مدرستك');
    if (activity.isTemplate)
      throw new BadRequestException('القالب لا يقبل تسجيلًا، انسخه لنشاط أولًا');
    let studentIds: string[] = Array.isArray(dto?.studentIds) ? dto.studentIds : [];
    if (dto?.classId) {
      const cls = await this.prisma.classes.findFirst({
        where: { id: dto.classId, schoolId, isDeleted: false },
      });
      if (!cls) throw new NotFoundException('الفصل غير موجود في مدرستك');
      const inClass = await this.prisma.students.findMany({
        where: { schoolId, classId: dto.classId, isDeleted: false },
        select: { id: true },
      });
      studentIds = [...studentIds, ...inClass.map((s) => s.id)];
    }
    studentIds = [...new Set(studentIds)];
    if (!studentIds.length) throw new BadRequestException('اختر فصلًا أو طالبًا واحدًا على الأقل');
    const valid = await this.prisma.students.findMany({
      where: { schoolId, id: { in: studentIds }, isDeleted: false },
      select: { id: true },
    });
    if (valid.length !== studentIds.length) {
      throw new ForbiddenException('بعض الطلاب لا ينتمون لمدرستك — لم يُسجَّل أحد');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "activities" WHERE "_id" = ${activityId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.activityRegistrations.findMany({
        where: { schoolId, activityId, studentId: { in: studentIds } },
      });
      const activeIds = new Set(
        existing.filter((e) => e.status !== 'cancelled').map((e) => e.studentId),
      );
      const candidates = studentIds.filter((id) => !activeIds.has(id));
      const registeredCount = await tx.activityRegistrations.count({
        where: { schoolId, activityId, status: 'registered' },
      });
      const { registered } = allocateCapacity(
        activity.maxParticipants,
        registeredCount,
        candidates.length,
      );
      const consent = activity.requiresParentConsent ? 'pending' : 'not_required';
      const results: any[] = [];
      for (const [i, studentId] of candidates.entries()) {
        const status = i < registered ? 'registered' : 'waitlisted';
        const prior = existing.find((e) => e.studentId === studentId);
        let feeInvoiceId: string | null = null;
        if (status === 'registered' && consent === 'not_required') {
          feeInvoiceId = await this.ensureActivityInvoice(tx, schoolId, activity, studentId);
        }
        const row = prior
          ? await tx.activityRegistrations.update({
              where: { id: prior.id },
              data: { status, consentStatus: consent, feeInvoiceId, registeredAt: new Date() },
            })
          : await tx.activityRegistrations.create({
              data: {
                schoolId,
                activityId,
                studentId,
                status,
                consentStatus: consent,
                feeInvoiceId,
              },
            });
        results.push({
          studentId,
          status,
          consentStatus: consent,
          feeInvoiceId,
          registrationId: row.id,
        });
      }
      const total = await tx.activityRegistrations.count({
        where: { schoolId, activityId, status: 'registered' },
      });
      await tx.activities.updateMany({
        where: { id: activityId, schoolId },
        data: { currentParticipants: total },
      });
      return {
        registered: results.filter((r) => r.status === 'registered').length,
        waitlisted: results.filter((r) => r.status === 'waitlisted').length,
        alreadyRegistered: activeIds.size,
        invoiced: results.filter((r) => r.feeInvoiceId).length,
        results,
      };
    });
  }

  async setConsent(schoolId: string, activityId: string, studentId: string, approved: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const activity = await tx.activities.findFirst({ where: { id: activityId, schoolId } });
      const reg = await tx.activityRegistrations.findFirst({
        where: { schoolId, activityId, studentId },
      });
      if (!activity || !reg) throw new NotFoundException('التسجيل غير موجود في مدرستك');
      let feeInvoiceId: string | null = reg.feeInvoiceId;
      let studentCredit: any = null;
      if (approved && reg.status === 'registered') {
        feeInvoiceId = await this.ensureActivityInvoice(tx, schoolId, activity, studentId);
      }
      if (!approved) {
        studentCredit = await this.voidActivityInvoice(
          tx,
          schoolId,
          reg.feeInvoiceId,
          'رفض ولي الأمر الموافقة على النشاط فأُلغيت فاتورة الرسوم',
          'ACTIVITY_CONSENT_REJECTED',
        );
        feeInvoiceId = null;
      }
      const updated = await tx.activityRegistrations.update({
        where: { id: reg.id },
        data: { consentStatus: approved ? 'approved' : 'rejected', feeInvoiceId },
      });
      return { ...updated, studentCredit };
    });
  }

  /** Cancel + promote first waitlisted (fee invoice follows promotion). */
  async cancelRegistration(schoolId: string, activityId: string, studentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const activity = await tx.activities.findFirst({ where: { id: activityId, schoolId } });
      const reg = await tx.activityRegistrations.findFirst({
        where: { schoolId, activityId, studentId },
      });
      if (!activity || !reg) throw new NotFoundException('التسجيل غير موجود في مدرستك');
      const wasRegistered = reg.status === 'registered';
      const studentCredit = await this.voidActivityInvoice(
        tx,
        schoolId,
        reg.feeInvoiceId,
        'إلغاء تسجيل الطالب في النشاط فأُلغيت فاتورة الرسوم',
        'ACTIVITY_CANCELLATION',
      );
      await tx.activityRegistrations.update({
        where: { id: reg.id },
        data: { status: 'cancelled', feeInvoiceId: null },
      });
      let promoted: string | null = null;
      if (wasRegistered) {
        const next = await tx.activityRegistrations.findFirst({
          where: { schoolId, activityId, status: 'waitlisted' },
          orderBy: [{ registeredAt: 'asc' }, { createdAt: 'asc' }],
        });
        if (next?.studentId) {
          const feeInvoiceId =
            next.consentStatus === 'approved' || next.consentStatus === 'not_required'
              ? await this.ensureActivityInvoice(tx, schoolId, activity, next.studentId)
              : next.feeInvoiceId;
          await tx.activityRegistrations.update({
            where: { id: next.id },
            data: { status: 'registered', feeInvoiceId },
          });
          promoted = next.studentId;
        }
      }
      const total = await tx.activityRegistrations.count({
        where: { schoolId, activityId, status: 'registered' },
      });
      await tx.activities.updateMany({
        where: { id: activityId, schoolId },
        data: { currentParticipants: total },
      });
      return { cancelled: studentId, promoted, studentCredit };
    });
  }

  async participants(schoolId: string, activityId: string) {
    const activity = await this.prisma.activities.findFirst({
      where: { id: activityId, schoolId },
    });
    if (!activity) throw new NotFoundException('النشاط غير موجود في مدرستك');
    const regs = await this.prisma.activityRegistrations.findMany({
      where: { schoolId, activityId, status: { in: ['registered', 'waitlisted'] } },
      orderBy: [{ status: 'asc' }, { registeredAt: 'asc' }],
    });
    const students = await this.prisma.students.findMany({
      where: { schoolId, id: { in: regs.map((r) => r.studentId).filter(Boolean) as string[] } },
      include: {
        users: { select: { fullName: true, nameAr: true } },
        classes: { select: { name: true, nameAr: true } },
      },
    });
    const byId = new Map(students.map((s) => [s.id, s]));
    return {
      activity: { ...activity, feeAmount: Number(activity.feeAmount) },
      rows: regs.map((r, i) => ({
        n: i + 1,
        studentId: r.studentId,
        status: r.status,
        consentStatus: r.consentStatus,
        feeInvoiceId: r.feeInvoiceId,
        name:
          byId.get(r.studentId ?? '')?.users?.nameAr ||
          byId.get(r.studentId ?? '')?.users?.fullName ||
          '',
        studentCode: byId.get(r.studentId ?? '')?.studentCode ?? '',
        className:
          byId.get(r.studentId ?? '')?.classes?.nameAr ||
          byId.get(r.studentId ?? '')?.classes?.name ||
          '',
      })),
    };
  }

  async bulkActivityAttendance(schoolId: string, activityId: string, dto: any) {
    const activity = await this.prisma.activities.findFirst({
      where: { id: activityId, schoolId },
    });
    if (!activity) throw new NotFoundException('النشاط غير موجود في مدرستك');
    const date = dayOnly(dto?.date ?? new Date());
    const absent = new Set<string>(
      Array.isArray(dto?.absentStudentIds) ? dto.absentStudentIds : [],
    );
    const regs = await this.prisma.activityRegistrations.findMany({
      where: { schoolId, activityId, status: 'registered' },
      select: { studentId: true },
    });
    let present = 0;
    for (const r of regs) {
      if (!r.studentId) continue;
      const status = absent.has(r.studentId) ? 'Absent' : 'Present';
      if (status === 'Present') present++;
      const existing = await this.prisma.activityAttendance.findFirst({
        where: { schoolId, activityId, studentId: r.studentId, date },
      });
      if (existing) {
        await this.prisma.activityAttendance.update({
          where: { id: existing.id },
          data: { status: status as any },
        });
      } else {
        await this.prisma.activityAttendance.create({
          data: { schoolId, activityId, studentId: r.studentId, date, status: status as any },
        });
      }
    }
    return {
      date: date.toISOString().slice(0, 10),
      present,
      absent: regs.length - present,
      total: regs.length,
    };
  }

  // ---------------- Clinic follow-ups ----------------
  async createFollowUp(schoolId: string, userId: string, dto: any) {
    const student = await this.prisma.students.findFirst({
      where: { id: dto?.studentId, schoolId, isDeleted: false },
    });
    if (!student) throw new NotFoundException('الطالب غير موجود في مدرستك');
    if (!String(dto?.reason || '').trim()) throw new BadRequestException('سبب المتابعة مطلوب');
    return this.prisma.medicalFollowUps.create({
      data: {
        schoolId,
        studentId: student.id,
        medicalRecordId: dto?.medicalRecordId ?? null,
        reason: String(dto.reason).trim(),
        dueDate: dayOnly(dto?.dueDate ?? new Date()),
        createdBy: userId,
      },
    });
  }

  async listFollowUps(schoolId: string, status = 'open') {
    const rows = await this.prisma.medicalFollowUps.findMany({
      where: { schoolId, ...(status === 'all' ? {} : { status }) },
      orderBy: { dueDate: 'asc' },
      take: 200,
    });
    const students = await this.prisma.students.findMany({
      where: { schoolId, id: { in: rows.map((r) => r.studentId) } },
      include: {
        users: { select: { fullName: true, nameAr: true } },
        classes: { select: { name: true, nameAr: true } },
      },
    });
    const byId = new Map(students.map((s) => [s.id, s]));
    const today = dayOnly(new Date());
    return rows.map((r) => ({
      ...r,
      studentName:
        byId.get(r.studentId)?.users?.nameAr || byId.get(r.studentId)?.users?.fullName || '',
      className:
        byId.get(r.studentId)?.classes?.nameAr || byId.get(r.studentId)?.classes?.name || '',
      overdue: r.status === 'open' && r.dueDate < today,
      dueToday: r.status === 'open' && r.dueDate.getTime() === today.getTime(),
    }));
  }

  async closeFollowUp(schoolId: string, userId: string, id: string, note?: string) {
    const row = await this.prisma.medicalFollowUps.findFirst({ where: { id, schoolId } });
    if (!row) throw new NotFoundException('المتابعة غير موجودة في مدرستك');
    if (row.status === 'closed') return row;
    return this.prisma.medicalFollowUps.update({
      where: { id },
      data: { status: 'closed', closedAt: new Date(), closedBy: userId, closeNote: note ?? null },
    });
  }

  // ---------------- Library: scan borrow, overdue reminder, stocktake ----------------
  async borrowByScan(schoolId: string, dto: any) {
    const code = String(dto?.bookCode || '').trim();
    if (!code) throw new BadRequestException('امسح باركود الكتاب أو اختره من البحث');
    const book = await this.prisma.libraryBooks.findFirst({
      where: { schoolId, OR: [{ isbn: code }, { id: code.length === 36 ? code : undefined }] },
    });
    if (!book) throw new NotFoundException('الكتاب غير موجود في مكتبة مدرستك');
    let studentId: string | undefined = dto?.studentId;
    if (!studentId && dto?.studentCode) {
      const s = await this.prisma.students.findFirst({
        where: { schoolId, studentCode: String(dto.studentCode).trim(), isDeleted: false },
      });
      studentId = s?.id;
    }
    if (!studentId) throw new BadRequestException('اختر الطالب من البحث أو امسح بطاقته');
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
    });
    if (!student) throw new ForbiddenException('الطالب لا ينتمي لمدرستك');
    const days = Number(dto?.days) > 0 ? Number(dto.days) : 14;
    return this.prisma.$transaction(async (tx) => {
      const fresh = await tx.libraryBooks.findFirst({ where: { id: book.id, schoolId } });
      const active = await tx.borrowRecords.findFirst({
        where: { schoolId, bookId: book.id, returnDate: null, status: { not: 'returned' } },
      });
      if (!fresh?.available || active)
        throw new ConflictException('الكتاب مُعار حاليًا ولا يمكن إعارته مرتين');
      const borrowDate = new Date();
      const record = await tx.borrowRecords.create({
        data: {
          schoolId,
          bookId: book.id,
          studentId,
          borrowDate,
          expectedReturnDate: new Date(borrowDate.getTime() + days * 864e5),
          status: 'borrowed',
        },
      });
      await tx.libraryBooks.updateMany({
        where: { id: book.id, schoolId },
        data: { available: false },
      });
      return { ...record, bookTitle: book.titleAr || book.title };
    });
  }

  async overdueLoans(schoolId: string) {
    const now = new Date();
    const rows = await this.prisma.borrowRecords.findMany({
      where: {
        schoolId,
        returnDate: null,
        expectedReturnDate: { lt: now },
        status: { not: 'returned' },
      },
      orderBy: { expectedReturnDate: 'asc' },
      take: 200,
    });
    const [students, books] = await Promise.all([
      this.prisma.students.findMany({
        where: { schoolId, id: { in: rows.map((r) => r.studentId).filter(Boolean) as string[] } },
        include: { users: { select: { fullName: true, nameAr: true } } },
      }),
      this.prisma.libraryBooks.findMany({
        where: { schoolId, id: { in: rows.map((r) => r.bookId).filter(Boolean) as string[] } },
      }),
    ]);
    const sBy = new Map(students.map((s) => [s.id, s]));
    const bBy = new Map(books.map((b) => [b.id, b]));
    return rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      bookId: r.bookId,
      studentName:
        sBy.get(r.studentId ?? '')?.users?.nameAr ||
        sBy.get(r.studentId ?? '')?.users?.fullName ||
        '',
      bookTitle: bBy.get(r.bookId ?? '')?.titleAr || bBy.get(r.bookId ?? '')?.title || '',
      expectedReturnDate: r.expectedReturnDate,
      daysOverdue: r.expectedReturnDate
        ? Math.floor((now.getTime() - r.expectedReturnDate.getTime()) / 864e5)
        : 0,
    }));
  }

  /** Enqueue one parent reminder per overdue loan via the existing outbox (dedupe per loan+day). */
  async remindOverdue(schoolId: string) {
    const overdue = await this.overdueLoans(schoolId);
    let enqueued = 0;
    let skippedNoParent = 0;
    const today = new Date().toISOString().slice(0, 10);
    for (const loan of overdue) {
      if (!loan.studentId) continue;
      const links = await this.prisma.parentStudents.findMany({
        where: { schoolId, studentId: loan.studentId },
        orderBy: { isPrimary: 'desc' },
      });
      let sent = false;
      for (const link of links) {
        if (!link.parentId) continue;
        const parent = await this.prisma.users.findFirst({
          where: { id: link.parentId, schoolId },
        });
        const phone = parent?.phone ? normalizePhone(parent.phone) : '';
        if (!phone) continue;
        await this.outbox.enqueue({
          schoolId,
          channel: 'whatsapp',
          recipient: phone,
          recipientUserId: parent!.id,
          recipientName: parent!.nameAr || parent!.fullName,
          kind: 'library_overdue',
          dedupeKey: `library-overdue:${loan.id}:${parent!.id}:${today}`,
          body: `تنبيه مكتبة: كتاب «${loan.bookTitle}» مع ${loan.studentName} متأخر ${loan.daysOverdue} يوم عن موعد الإرجاع. برجاء إرجاعه للمكتبة.`,
        });
        sent = true;
        enqueued++;
        break;
      }
      if (!sent) skippedNoParent++;
    }
    return { overdue: overdue.length, enqueued, skippedNoParent };
  }

  async startStocktake(schoolId: string, userId: string, note?: string) {
    const open = await this.prisma.libraryStocktakes.findFirst({
      where: { schoolId, status: 'open' },
    });
    if (open) return open;
    return this.prisma.libraryStocktakes.create({
      data: { schoolId, startedBy: userId, note: note ?? null },
    });
  }

  async countInStocktake(schoolId: string, stocktakeId: string, dto: any) {
    const session = await this.prisma.libraryStocktakes.findFirst({
      where: { id: stocktakeId, schoolId },
    });
    if (!session) throw new NotFoundException('جلسة الجرد غير موجودة في مدرستك');
    if (session.status !== 'open') throw new ConflictException('جلسة الجرد مغلقة');
    const code = String(dto?.bookCode || dto?.bookId || '').trim();
    const book = await this.prisma.libraryBooks.findFirst({
      where: { schoolId, OR: [{ isbn: code }, { id: code.length === 36 ? code : undefined }] },
    });
    if (!book) throw new NotFoundException('الكتاب غير موجود في مكتبة مدرستك');
    const existing = await this.prisma.libraryStocktakeCounts.findFirst({
      where: { schoolId, stocktakeId, bookId: book.id },
    });
    if (!existing) {
      await this.prisma.libraryStocktakeCounts.create({
        data: { schoolId, stocktakeId, bookId: book.id, scannedCode: code },
      });
    }
    const counted = await this.prisma.libraryStocktakeCounts.count({
      where: { schoolId, stocktakeId },
    });
    return {
      bookId: book.id,
      title: book.titleAr || book.title,
      alreadyCounted: Boolean(existing),
      counted,
    };
  }

  async closeStocktake(schoolId: string, userId: string, stocktakeId: string) {
    const session = await this.prisma.libraryStocktakes.findFirst({
      where: { id: stocktakeId, schoolId },
    });
    if (!session) throw new NotFoundException('جلسة الجرد غير موجودة في مدرستك');
    if (session.status === 'closed') return { ...session, summary: session.summary };
    const [available, counts] = await Promise.all([
      this.prisma.libraryBooks.findMany({
        where: { schoolId, available: true },
        select: { id: true, title: true, titleAr: true, isbn: true },
      }),
      this.prisma.libraryStocktakeCounts.findMany({ where: { schoolId, stocktakeId } }),
    ]);
    const diff = stocktakeDiff(
      available.map((b) => b.id),
      counts.map((c) => c.bookId),
    );
    const byId = new Map(available.map((b) => [b.id, b]));
    const unexpectedBooks = await this.prisma.libraryBooks.findMany({
      where: { schoolId, id: { in: diff.unexpected } },
      select: { id: true, title: true, titleAr: true, isbn: true },
    });
    const summary = {
      expectedAvailable: available.length,
      counted: diff.counted,
      missing: diff.missing.map((id) => byId.get(id)).filter(Boolean),
      unexpected: unexpectedBooks,
    };
    const closed = await this.prisma.libraryStocktakes.update({
      where: { id: stocktakeId },
      data: { status: 'closed', closedBy: userId, closedAt: new Date(), summary: summary as any },
    });
    return { ...closed, summary };
  }

  // ---------------- Transport: stops, bulk assign with capacity, manifest ----------------
  async addStop(schoolId: string, routeId: string, dto: any) {
    const route = await this.prisma.busRoutes.findFirst({
      where: { id: routeId, schoolId, isDeleted: false },
    });
    if (!route) throw new NotFoundException('المسار غير موجود في مدرستك');
    if (!String(dto?.name || '').trim()) throw new BadRequestException('اسم المحطة مطلوب');
    const last = await this.prisma.busRouteStops.findFirst({
      where: { schoolId, routeId },
      orderBy: { sequence: 'desc' },
    });
    return this.prisma.busRouteStops.create({
      data: {
        schoolId,
        routeId,
        name: String(dto.name).trim(),
        sequence: dto?.sequence ?? (last ? last.sequence + 1 : 1),
        pickupTime: dto?.pickupTime ?? null,
      },
    });
  }

  async routeManifest(schoolId: string, routeId: string) {
    const route = await this.prisma.busRoutes.findFirst({
      where: { id: routeId, schoolId, isDeleted: false },
      include: {
        buses: { select: { id: true, busNumber: true, capacity: true, plateNumber: true } },
      },
    });
    if (!route) throw new NotFoundException('المسار غير موجود في مدرستك');
    const [stops, assignments] = await Promise.all([
      this.prisma.busRouteStops.findMany({
        where: { schoolId, routeId, isActive: true },
        orderBy: { sequence: 'asc' },
      }),
      this.prisma.studentBusRoutes.findMany({
        where: { schoolId, busRouteId: routeId, isDeleted: false },
      }),
    ]);
    const students = await this.prisma.students.findMany({
      where: {
        schoolId,
        id: { in: assignments.map((a) => a.studentId).filter(Boolean) as string[] },
      },
      include: {
        users: { select: { fullName: true, nameAr: true, phone: true } },
        classes: { select: { name: true, nameAr: true } },
      },
    });
    const byId = new Map(students.map((s) => [s.id, s]));
    const capacity = route.buses?.capacity ?? null;
    return {
      route: { id: route.id, name: route.nameAr || route.name, bus: route.buses },
      capacity,
      assigned: assignments.length,
      seatsLeft: capacity == null ? null : Math.max(0, capacity - assignments.length),
      stops,
      rows: assignments.map((a, i) => ({
        n: i + 1,
        studentId: a.studentId,
        name:
          byId.get(a.studentId ?? '')?.users?.nameAr ||
          byId.get(a.studentId ?? '')?.users?.fullName ||
          '',
        studentCode: byId.get(a.studentId ?? '')?.studentCode ?? '',
        className:
          byId.get(a.studentId ?? '')?.classes?.nameAr ||
          byId.get(a.studentId ?? '')?.classes?.name ||
          '',
        stop: a.pickupPointAr || a.pickupPoint || '',
        pickupTime: a.pickupTime ?? '',
      })),
      note: 'قائمة ركاب من بيانات الإسناد فقط — لا يوجد تتبع GPS حي في هذه الشاشة.',
    };
  }

  /** Bulk assign students (combobox/class) to a route+stop, capacity-checked atomically. */
  async bulkAssignTransport(schoolId: string, routeId: string, dto: any) {
    const route = await this.prisma.busRoutes.findFirst({
      where: { id: routeId, schoolId, isDeleted: false },
      include: { buses: { select: { capacity: true } } },
    });
    if (!route) throw new NotFoundException('المسار غير موجود في مدرستك');
    let studentIds: string[] = Array.isArray(dto?.studentIds) ? dto.studentIds : [];
    if (dto?.classId) {
      const inClass = await this.prisma.students.findMany({
        where: { schoolId, classId: dto.classId, isDeleted: false },
        select: { id: true },
      });
      studentIds = [...studentIds, ...inClass.map((s) => s.id)];
    }
    studentIds = [...new Set(studentIds)];
    if (!studentIds.length) throw new BadRequestException('اختر طالبًا أو فصلًا على الأقل');
    const valid = await this.prisma.students.count({
      where: { schoolId, id: { in: studentIds }, isDeleted: false },
    });
    if (valid !== studentIds.length)
      throw new ForbiddenException('بعض الطلاب لا ينتمون لمدرستك — لم يُسند أحد');
    let stopName: string | null = dto?.stopName ?? null;
    if (dto?.stopId) {
      const stop = await this.prisma.busRouteStops.findFirst({
        where: { id: dto.stopId, schoolId, routeId },
      });
      if (!stop) throw new NotFoundException('المحطة لا تنتمي لهذا المسار');
      stopName = stop.name;
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "busRoutes" WHERE "_id" = ${routeId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.studentBusRoutes.findMany({
        where: { schoolId, busRouteId: routeId, studentId: { in: studentIds } },
      });
      const activeIds = new Set(existing.filter((e) => !e.isDeleted).map((e) => e.studentId));
      const candidates = studentIds.filter((id) => !activeIds.has(id));
      const assignedCount = await tx.studentBusRoutes.count({
        where: { schoolId, busRouteId: routeId, isDeleted: false },
      });
      const capacity = route.buses?.capacity ?? null;
      if (capacity != null && assignedCount + candidates.length > capacity) {
        throw new ConflictException(
          `سعة الحافلة ${capacity} والمُسند ${assignedCount} — لا تتسع لـ${candidates.length} طالب إضافي. لم يُسند أحد.`,
        );
      }
      for (const studentId of candidates) {
        const prior = existing.find((e) => e.studentId === studentId);
        if (prior) {
          await tx.studentBusRoutes.update({
            where: { id: prior.id },
            data: {
              isDeleted: false,
              deletedAt: null,
              pickupPoint: stopName,
              pickupPointAr: stopName,
              pickupTime: dto?.pickupTime ?? prior.pickupTime,
            },
          });
        } else {
          await tx.studentBusRoutes.create({
            data: {
              schoolId,
              busRouteId: routeId,
              studentId,
              pickupPoint: stopName,
              pickupPointAr: stopName,
              pickupTime: dto?.pickupTime ?? null,
            },
          });
        }
      }
      return {
        assigned: candidates.length,
        alreadyAssigned: activeIds.size,
        capacity,
        totalOnRoute: assignedCount + candidates.length,
      };
    });
  }

  // ---------------- HR: leave policy, employee attendance, vacancies ----------------
  async getLeavePolicy(schoolId: string) {
    const row = await this.prisma.leavePolicies.findFirst({ where: { schoolId } });
    return (
      row ?? {
        schoolId,
        workDaysPerMonth: 30,
        absenceDeductionRate: 1,
        lateDeductionRate: 0,
        leaveTypes: [
          { code: 'annual', labelAr: 'إجازة سنوية', daysPerYear: 21, paid: true },
          { code: 'sick', labelAr: 'إجازة مرضية', daysPerYear: 15, paid: true },
          { code: 'unpaid', labelAr: 'إجازة بدون راتب', daysPerYear: 0, paid: false },
        ],
        isDefault: true,
      }
    );
  }

  async upsertLeavePolicy(schoolId: string, userId: string, dto: any) {
    const workDays = Number(dto?.workDaysPerMonth ?? 30);
    if (!(workDays >= 1 && workDays <= 31))
      throw new BadRequestException('أيام العمل الشهرية بين 1 و31');
    const data = {
      workDaysPerMonth: workDays,
      absenceDeductionRate: new Prisma.Decimal(dto?.absenceDeductionRate ?? 1),
      lateDeductionRate: new Prisma.Decimal(dto?.lateDeductionRate ?? 0),
      leaveTypes: Array.isArray(dto?.leaveTypes) ? dto.leaveTypes : [],
      updatedBy: userId,
    };
    const existingPolicy = await this.prisma.leavePolicies.findFirst({ where: { schoolId } });
    return existingPolicy
      ? this.prisma.leavePolicies.update({ where: { id: existingPolicy.id }, data })
      : this.prisma.leavePolicies.create({ data: { schoolId, ...data } });
  }

  /** Employees = salary-structure holders + teachers + staff of this school. */
  async employees(schoolId: string) {
    const [structures, teachers, staff] = await Promise.all([
      this.prisma.salaryStructure.findMany({
        where: { schoolId, isActive: true },
        select: { employeeUserId: true },
      }),
      this.prisma.teachers.findMany({
        where: { schoolId, isDeleted: false },
        select: { userId: true },
      }),
      this.prisma.staff.findMany({
        where: { schoolId, isDeleted: false },
        select: { userId: true },
      }),
    ]);
    const ids = [
      ...new Set([
        ...structures.map((s) => s.employeeUserId),
        ...teachers.map((t) => t.userId),
        ...staff.map((s) => s.userId),
      ]),
    ];
    const users = await this.prisma.users.findMany({
      where: { schoolId, id: { in: ids }, isDeleted: false },
      select: { id: true, fullName: true, nameAr: true, phone: true },
      orderBy: { fullName: 'asc' },
    });
    return users.map((u) => ({ id: u.id, name: u.nameAr || u.fullName, phone: u.phone }));
  }

  /** One save for the whole day: everyone present by default, exceptions listed. */
  async bulkEmployeeAttendance(schoolId: string, userId: string, dto: any) {
    const date = dayOnly(dto?.date ?? new Date());
    const employees = await this.employees(schoolId);
    if (!employees.length) throw new BadRequestException('لا يوجد موظفون مسجلون في مدرستك بعد');
    const exceptions = new Map<string, string>();
    for (const e of Array.isArray(dto?.exceptions) ? dto.exceptions : []) {
      if (!['absent', 'late', 'permission', 'leave', 'present'].includes(e?.status)) {
        throw new BadRequestException('حالة حضور غير معروفة');
      }
      exceptions.set(e.employeeUserId, e.status);
    }
    const known = new Set(employees.map((e) => e.id));
    for (const id of exceptions.keys()) {
      if (!known.has(id)) throw new ForbiddenException('موظف لا ينتمي لمدرستك — لم يُحفظ شيء');
    }
    // Approved leave covering the day wins over the present default.
    const leaves = await this.prisma.leaves.findMany({
      where: {
        schoolId,
        status: 'Approved' as any,
        startDate: { lte: date },
        endDate: { gte: date },
        userId: { in: employees.map((e) => e.id) },
      },
      select: { userId: true },
    });
    const onLeave = new Set(leaves.map((l) => l.userId));
    const summary: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      permission: 0,
      leave: 0,
    };
    await this.prisma.$transaction(async (tx) => {
      for (const emp of employees) {
        const status = exceptions.get(emp.id) ?? (onLeave.has(emp.id) ? 'leave' : 'present');
        summary[status]++;
        const prior = await tx.employeeAttendance.findFirst({
          where: { schoolId, employeeUserId: emp.id, date },
        });
        if (prior) {
          await tx.employeeAttendance.update({
            where: { id: prior.id },
            data: { status, recordedBy: userId },
          });
        } else {
          await tx.employeeAttendance.create({
            data: { schoolId, employeeUserId: emp.id, date, status, recordedBy: userId },
          });
        }
      }
    });
    return { date: date.toISOString().slice(0, 10), total: employees.length, ...summary };
  }

  async employeeAttendanceDay(schoolId: string, dateStr?: string) {
    const date = dayOnly(dateStr ?? new Date());
    const [employees, rows] = await Promise.all([
      this.employees(schoolId),
      this.prisma.employeeAttendance.findMany({ where: { schoolId, date } }),
    ]);
    const byId = new Map(rows.map((r) => [r.employeeUserId, r.status]));
    return {
      date: date.toISOString().slice(0, 10),
      recorded: rows.length > 0,
      rows: employees.map((e) => ({ ...e, status: byId.get(e.id) ?? 'present' })),
    };
  }

  async createVacancy(schoolId: string, userId: string, dto: any) {
    if (!String(dto?.title || '').trim()) throw new BadRequestException('المسمى الوظيفي مطلوب');
    return this.prisma.jobVacancies.create({
      data: {
        schoolId,
        title: String(dto.title).trim(),
        department: dto?.department ?? null,
        description: dto?.description ?? null,
        createdBy: userId,
      },
    });
  }

  async listVacancies(schoolId: string) {
    const rows = await this.prisma.jobVacancies.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { applications: { orderBy: { createdAt: 'desc' } } },
    });
    return rows.map((r) => ({ ...r, applicationsCount: r.applications.length }));
  }

  async addJobApplication(schoolId: string, vacancyId: string, dto: any) {
    const vacancy = await this.prisma.jobVacancies.findFirst({
      where: { id: vacancyId, schoolId },
    });
    if (!vacancy) throw new NotFoundException('الوظيفة غير موجودة في مدرستك');
    if (!String(dto?.applicantName || '').trim())
      throw new BadRequestException('اسم المتقدم مطلوب');
    return this.prisma.jobApplications.create({
      data: {
        schoolId,
        vacancyId,
        applicantName: String(dto.applicantName).trim(),
        phone: dto?.phone ?? null,
        email: dto?.email ?? null,
        notes: dto?.notes ?? null,
      },
    });
  }

  async setJobApplicationStatus(schoolId: string, id: string, status: string) {
    if (!['new', 'screening', 'interview', 'accepted', 'rejected'].includes(status)) {
      throw new BadRequestException('حالة غير معروفة');
    }
    const row = await this.prisma.jobApplications.findFirst({ where: { id, schoolId } });
    if (!row) throw new NotFoundException('طلب التوظيف غير موجود في مدرستك');
    return this.prisma.jobApplications.update({ where: { id }, data: { status } });
  }

  // ---------------- Online admission (public, no account) ----------------
  async ensureAdmissionLink(schoolId: string, userId: string) {
    const existing = await this.prisma.admissionLinks.findFirst({ where: { schoolId } });
    if (existing?.isActive) return existing;
    const code = randomBytes(18).toString('base64url');
    return existing
      ? this.prisma.admissionLinks.update({
          where: { id: existing.id },
          data: { code, isActive: true, createdBy: userId },
        })
      : this.prisma.admissionLinks.create({ data: { schoolId, code, createdBy: userId } });
  }

  private async schoolByAdmissionCode(code: string) {
    if (!code || code.length < 12) throw new NotFoundException('رابط القبول غير صالح');
    const link = await this.tenant.runAsSystem(() =>
      this.prisma.admissionLinks.findFirst({ where: { code, isActive: true } }),
    );
    if (!link) throw new NotFoundException('رابط القبول غير صالح أو موقوف');
    return link.schoolId;
  }

  async publicAdmissionInfo(code: string) {
    const schoolId = await this.schoolByAdmissionCode(code);
    return this.tenant.run(schoolId, async () => {
      const [school, grades, year] = await Promise.all([
        this.prisma.schools.findUnique({
          where: { id: schoolId },
          select: { name: true, nameAr: true },
        }),
        this.prisma.gradeLevels.findMany({
          where: { schoolId, isDeleted: false },
          select: { id: true, name: true, nameAr: true },
          orderBy: { name: 'asc' },
        }),
        this.prisma.academicYears.findFirst({
          where: { schoolId, status: 'active', deletedAt: null },
          select: { id: true, name: true },
        }),
      ]);
      return { schoolName: school?.nameAr || school?.name || '', grades, academicYear: year };
    });
  }

  async submitAdmission(code: string, dto: any, ip?: string) {
    // Honeypot: bots fill the hidden field; answer as if accepted, store nothing.
    if (dto?.website) return { trackingCode: 'OK', status: 'submitted' };
    const schoolId = await this.schoolByAdmissionCode(code);
    const parentName = String(dto?.parentName || '').trim();
    const studentName = String(dto?.studentName || '').trim();
    const parentPhone = normalizePhone(String(dto?.parentPhone || ''));
    if (!parentName || !studentName || parentPhone.replace(/\D/g, '').length < 9) {
      throw new BadRequestException('اسم ولي الأمر واسم الطالب ورقم هاتف صحيح مطلوبة');
    }
    return this.tenant.run(schoolId, async () => {
      if (dto?.gradeLevelId) {
        const grade = await this.prisma.gradeLevels.findFirst({
          where: { id: dto.gradeLevelId, schoolId, isDeleted: false },
        });
        if (!grade) throw new BadRequestException('الصف المختار غير متاح في هذه المدرسة');
      }
      const duplicate = await this.prisma.admissionApplications.findFirst({
        where: {
          schoolId,
          parentPhone,
          studentName,
          status: { in: ['submitted', 'under_review', 'accepted'] },
        },
      });
      if (duplicate) {
        return { trackingCode: duplicate.trackingCode, status: duplicate.status, duplicate: true };
      }
      const recent = ip
        ? await this.prisma.admissionApplications.count({
            where: {
              schoolId,
              submittedIpHash: sha256(ip),
              createdAt: { gte: new Date(Date.now() - 3600e3) },
            },
          })
        : 0;
      if (recent >= 5) throw new ConflictException('طلبات كثيرة من نفس الجهاز، حاول بعد ساعة');
      const year = await this.prisma.academicYears.findFirst({
        where: { schoolId, status: 'active', deletedAt: null },
        select: { id: true },
      });
      const row = await this.prisma.admissionApplications.create({
        data: {
          schoolId,
          trackingCode: `ADM-${randomBytes(4).toString('hex').toUpperCase()}`,
          parentName,
          parentPhone,
          parentEmail: dto?.parentEmail ? String(dto.parentEmail).trim().toLowerCase() : null,
          studentName,
          birthDate: dto?.birthDate ? dayOnly(dto.birthDate) : null,
          gender: dto?.gender ?? null,
          gradeLevelId: dto?.gradeLevelId ?? null,
          academicYearId: year?.id ?? null,
          notes: dto?.notes ?? null,
          submittedIpHash: ip ? sha256(ip) : null,
        },
      });
      return { trackingCode: row.trackingCode, status: row.status };
    });
  }

  async admissionStatus(code: string, trackingCode: string, phone: string) {
    const schoolId = await this.schoolByAdmissionCode(code);
    return this.tenant.run(schoolId, async () => {
      const row = await this.prisma.admissionApplications.findFirst({
        where: {
          schoolId,
          trackingCode: String(trackingCode || '').trim(),
          parentPhone: normalizePhone(phone || ''),
        },
        select: { trackingCode: true, status: true, studentName: true, createdAt: true },
      });
      if (!row) throw new NotFoundException('لا يوجد طلب بهذا الرقم والهاتف');
      return row;
    });
  }

  async listAdmissions(schoolId: string, status?: string) {
    const rows = await this.prisma.admissionApplications.findMany({
      where: { schoolId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const grades = await this.prisma.gradeLevels.findMany({
      where: { schoolId, id: { in: rows.map((r) => r.gradeLevelId).filter(Boolean) as string[] } },
      select: { id: true, name: true, nameAr: true },
    });
    const gBy = new Map(grades.map((g) => [g.id, g.nameAr || g.name]));
    return rows.map((r) => ({
      ...r,
      gradeName: r.gradeLevelId ? (gBy.get(r.gradeLevelId) ?? '') : '',
    }));
  }

  async reviewAdmission(schoolId: string, userId: string, id: string, dto: any) {
    const row = await this.prisma.admissionApplications.findFirst({ where: { id, schoolId } });
    if (!row) throw new NotFoundException('طلب القبول غير موجود في مدرستك');
    if (row.status === 'converted') throw new ConflictException('الطلب حُوّل لطالب بالفعل');
    const status = dto?.status;
    if (!['under_review', 'accepted', 'rejected'].includes(status)) {
      throw new BadRequestException('حالة مراجعة غير معروفة');
    }
    let classId = row.classId;
    if (dto?.classId) {
      const cls = await this.prisma.classes.findFirst({
        where: { id: dto.classId, schoolId, isDeleted: false },
      });
      if (!cls) throw new NotFoundException('الفصل غير موجود في مدرستك');
      classId = cls.id;
    }
    return this.prisma.admissionApplications.update({
      where: { id },
      data: { status, classId, reviewedBy: userId, reviewNotes: dto?.notes ?? row.reviewNotes },
    });
  }

  /** One click: application -> real student via the existing admission service (no re-typing). */
  async convertAdmission(schoolId: string, userId: string, id: string, dto: any) {
    const row = await this.prisma.admissionApplications.findFirst({ where: { id, schoolId } });
    if (!row) throw new NotFoundException('طلب القبول غير موجود في مدرستك');
    if (row.status === 'converted' && row.studentId) {
      return { studentId: row.studentId, alreadyConverted: true };
    }
    if (row.status === 'rejected') throw new ConflictException('طلب مرفوض لا يُحوَّل لطالب');
    const classId = dto?.classId ?? row.classId ?? undefined;
    let gradeLevelId = row.gradeLevelId ?? undefined;
    if (classId) {
      const cls = await this.prisma.classes.findFirst({
        where: { id: classId, schoolId, isDeleted: false },
      });
      if (!cls) throw new NotFoundException('الفصل غير موجود في مدرستك');
      gradeLevelId = cls.gradeLevelId;
    }
    const academicYearId =
      row.academicYearId ??
      (
        await this.prisma.academicYears.findFirst({
          where: { schoolId, status: 'active', deletedAt: null },
          select: { id: true },
        })
      )?.id;
    const guardians: any[] = [];
    if (row.parentEmail) {
      const existingParent = await this.prisma.users.findUnique({
        where: { email: row.parentEmail },
        select: { id: true, schoolId: true },
      });
      if (existingParent && existingParent.schoolId === schoolId) {
        const parentRow = await this.prisma.parents.findFirst({
          where: { userId: existingParent.id, schoolId, isDeleted: false },
        });
        if (parentRow) guardians.push({ parentId: existingParent.id, isPrimary: true });
      } else if (!existingParent) {
        guardians.push({
          create: {
            fullName: row.parentName,
            email: row.parentEmail,
            phone: row.parentPhone.slice(0, 20),
          },
          isPrimary: true,
        });
      }
    }
    const result: any = await this.admission.create(
      schoolId,
      {
        fullName: row.studentName,
        nameAr: row.studentName,
        birthDate: row.birthDate ? row.birthDate.toISOString().slice(0, 10) : undefined,
        gender: row.gender ?? undefined,
        academicYearId: gradeLevelId ? academicYearId : undefined,
        gradeLevelId,
        classId,
        admissionKey: `online-admission:${row.id}`,
        guardians,
      } as any,
      userId,
    );
    const studentId = result.student.id;
    if (!guardians.length) {
      // Parent without email still gets a linked account (phone only, random password).
      const parentRole = await this.prisma.roles.findFirst({ where: { name: 'Parent' } });
      if (parentRole) {
        const parentUser = await this.prisma.users.create({
          data: {
            fullName: row.parentName,
            nameAr: row.parentName,
            phone: row.parentPhone.slice(0, 20),
            passwordHash: await bcrypt.hash(randomUUID(), 10),
            roleId: parentRole.id,
            schoolId,
            createdBy: userId,
          },
        });
        await this.prisma.parents.create({ data: { userId: parentUser.id, schoolId } });
        await this.prisma.parentStudents.create({
          data: { parentId: parentUser.id, studentId, schoolId, isPrimary: true },
        });
      }
    }
    await this.prisma.admissionApplications.update({
      where: { id },
      data: { status: 'converted', studentId, classId: classId ?? null, reviewedBy: userId },
    });
    return { studentId, alreadyConverted: Boolean(result.idempotent) };
  }

  // ---------------- Gate QR attendance ----------------
  async issueGatePass(schoolId: string, userId: string, studentId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
    });
    if (!student) throw new NotFoundException('الطالب غير موجود في مدرستك');
    const token = `GATE.${randomBytes(24).toString('base64url')}`;
    const priorPass = await this.prisma.studentGatePasses.findFirst({
      where: { schoolId, studentId },
    });
    if (priorPass) {
      await this.prisma.studentGatePasses.update({
        where: { id: priorPass.id },
        data: { tokenHash: sha256(token), isActive: true, issuedBy: userId },
      });
    } else {
      await this.prisma.studentGatePasses.create({
        data: { schoolId, studentId, tokenHash: sha256(token), issuedBy: userId },
      });
    }
    return {
      studentId,
      token,
      note: 'يُعرض الرمز مرة واحدة — اطبعه على بطاقة الطالب. إعادة الإصدار تُلغي القديم.',
    };
  }

  /** Staff scans the student card QR at the gate: check-in + late flag + parent outbox. */
  async gateScan(schoolId: string, userId: string, dto: any) {
    const token = String(dto?.token || '').trim();
    if (!token) throw new BadRequestException('امسح بطاقة الطالب');
    const pass = await this.prisma.studentGatePasses.findFirst({
      where: { schoolId, tokenHash: sha256(token), isActive: true },
    });
    if (!pass) throw new ForbiddenException('بطاقة غير صالحة لهذه المدرسة');
    const student = await this.prisma.students.findFirst({
      where: { id: pass.studentId, schoolId, isDeleted: false },
      include: { users: { select: { fullName: true, nameAr: true } } },
    });
    if (!student) throw new ForbiddenException('بطاقة غير صالحة لهذه المدرسة');
    const now = new Date();
    const date = dayOnly(now);
    const existing = await this.prisma.attendance.findFirst({
      where: {
        schoolId,
        studentId: student.id,
        eventType: 'CheckIn' as any,
        locationType: 'SchoolGate' as any,
        attendanceDate: date,
        isDeleted: false,
      },
    });
    if (existing) {
      return {
        studentId: student.id,
        name: student.users?.nameAr || student.users?.fullName,
        alreadyRecorded: true,
        status: existing.status,
      };
    }
    const cutoff = String(dto?.lateAfter || '07:30');
    const hhmm = now.toTimeString().slice(0, 5);
    const status = isLateArrival(hhmm, cutoff) ? 'Late' : 'Present';
    const row = await this.prisma.attendance.create({
      data: {
        sessionId: randomUUID(),
        schoolId,
        studentId: student.id,
        eventType: 'CheckIn' as any,
        locationType: 'SchoolGate' as any,
        locationName: 'بوابة المدرسة',
        method: 'QR' as any,
        recordedBy: userId,
        attendanceDate: date,
        timestamp: now,
        status: status as any,
        academicYearId: undefined,
        classId: student.classId,
        gradeLevelId: student.gradeLevelId,
      },
    });
    // Parent notification through the existing external outbox (fail-closed provider).
    let notified = 0;
    const links = await this.prisma.parentStudents.findMany({
      where: { schoolId, studentId: student.id },
      orderBy: { isPrimary: 'desc' },
    });
    for (const link of links.slice(0, 1)) {
      if (!link.parentId) continue;
      const parent = await this.prisma.users.findFirst({ where: { id: link.parentId, schoolId } });
      const phone = parent?.phone ? normalizePhone(parent.phone) : '';
      if (!phone) continue;
      await this.outbox.enqueue({
        schoolId,
        channel: 'whatsapp',
        recipient: phone,
        recipientUserId: parent!.id,
        kind: status === 'Late' ? 'gate_late' : 'gate_arrival',
        dedupeKey: `gate:${row.id}:${parent!.id}`,
        body:
          status === 'Late'
            ? `وصل ${student.users?.nameAr || student.users?.fullName} المدرسة متأخرًا الساعة ${hhmm}.`
            : `وصل ${student.users?.nameAr || student.users?.fullName} المدرسة الساعة ${hhmm}.`,
      });
      notified++;
    }
    return {
      studentId: student.id,
      name: student.users?.nameAr || student.users?.fullName,
      status,
      time: hhmm,
      alreadyRecorded: false,
      parentNotified: notified > 0,
    };
  }
}
