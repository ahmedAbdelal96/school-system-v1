import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { FeesFinanceService } from '../fees-finance/fees-finance.service';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import {
  FINANCE_DEFINITIONS,
  obligationsSql,
  schoolWindowFor,
} from '../../../common/finance/finance-definitions';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { SubscriptionService } from '../../platform/platform-ops/subscription.service';
import {
  DuplicateStrategy,
  ImportType,
  MAX_IMPORT_ROWS,
  RowIssue,
  ValidatedRow,
  validateRows,
} from './import-validation';

export type ExportType = 'students' | 'teachers' | 'attendance' | 'fees' | 'grades';

export interface PreviewResult {
  type: ImportType;
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  rows: RowIssue[];
}

export interface CommitResult extends PreviewResult {
  created: number;
  skipped: number;
  failedRows: RowIssue[];
}

export interface ExportResult {
  type: ExportType;
  filename: string;
  headers: string[];
  rows: (string | number | null)[][];
  total: number;
  truncated: boolean;
}

const EXPORT_LIMIT = 5000;

function str(row: ValidatedRow, field: string): string | undefined {
  const v = row.data[field];
  return v === undefined || v === '' ? undefined : String(v);
}

/**
 * Spreadsheet import/export, always bound to the caller's school.
 *
 * Import is two-step on purpose: preview (validate + duplicate/placement
 * checks, writes nothing) then one explicit commit. Commit re-validates from
 * scratch — the preview result is never trusted — and writes every accepted
 * row in a single transaction, so a failure mid-file leaves no partial import.
 * Invalid/duplicate rows are reported back by spreadsheet row number with an
 * Arabic reason; nothing is skipped silently.
 */
@Injectable()
export class DataTransferService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly subscriptions?: SubscriptionService,
    @Optional()
    @Inject(forwardRef(() => FeesFinanceService))
    private readonly feesFinance?: FeesFinanceService,
  ) {}

  private requireSchool(schoolId?: string | null): string {
    if (!schoolId) throw new ForbiddenException('لا توجد مدرسة مرتبطة بحسابك');
    return schoolId;
  }

  private assertRows(rows: unknown): Record<string, unknown>[] {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new BadRequestException('الملف فارغ — تأكد أن فيه صفوف بيانات تحت صف العناوين');
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      throw new BadRequestException(
        `الملف فيه ${rows.length} صف، والحد الأقصى ${MAX_IMPORT_ROWS} صف في المرة الواحدة — قسّم الملف`,
      );
    }
    return rows as Record<string, unknown>[];
  }

  async preview(
    type: ImportType,
    schoolId: string | null | undefined,
    rawRows: unknown,
  ): Promise<PreviewResult> {
    const school = this.requireSchool(schoolId);
    const validated = validateRows(type, this.assertRows(rawRows));
    const issues = await this.checkAgainstSchool(type, school, validated);
    return this.summarize(type, issues);
  }

  async commit(
    type: ImportType,
    schoolId: string | null | undefined,
    userId: string,
    rawRows: unknown,
    strategy: DuplicateStrategy = 'skip',
  ): Promise<CommitResult> {
    const school = this.requireSchool(schoolId);
    const validated = validateRows(type, this.assertRows(rawRows));
    const issues = await this.checkAgainstSchool(type, school, validated);
    const summary = this.summarize(type, issues);
    const failedRows = issues.filter((r) => r.status !== 'valid');

    if (strategy === 'fail' && failedRows.length > 0) {
      throw new BadRequestException({
        message: `فيه ${failedRows.length} صف فيه مشكلة، ولم يتم حفظ أي شيء — صلّح الصفوف أو اختر تخطي المشاكل`,
        ...summary,
        failedRows,
      });
    }

    const accepted = validated.filter((_, i) => issues[i].status === 'valid');
    // Plan limits apply to bulk import exactly like manual addition.
    if (accepted.length > 0 && type === 'students') {
      await this.subscriptions?.assertCanAdd(school, 'students', accepted.length);
      await this.subscriptions?.assertCanAdd(school, 'users', accepted.length);
    }
    if (accepted.length > 0 && type === 'teachers') {
      await this.subscriptions?.assertCanAdd(school, 'users', accepted.length);
    }
    let created = 0;
    if (accepted.length > 0) {
      created = await this.prisma.$transaction(async (tx) => {
        if (type === 'students') return this.createStudents(tx, school, userId, accepted);
        if (type === 'teachers') return this.createTeachers(tx, school, userId, accepted);
        return this.createOpeningBalances(tx, school, userId, accepted);
      });
    }
    return {
      ...summary,
      created,
      skipped: failedRows.length + Math.max(0, accepted.length - created),
      failedRows,
    };
  }

  private summarize(type: ImportType, rows: RowIssue[]): PreviewResult {
    return {
      type,
      total: rows.length,
      valid: rows.filter((r) => r.status === 'valid').length,
      invalid: rows.filter((r) => r.status === 'invalid').length,
      duplicates: rows.filter((r) => r.status === 'duplicate').length,
      rows,
    };
  }

  /** DB-side checks: duplicates within this school + placement resolution. */
  private async checkAgainstSchool(
    type: ImportType,
    schoolId: string,
    validated: ValidatedRow[],
  ): Promise<RowIssue[]> {
    const issues: RowIssue[] = validated.map((row) => ({
      rowNumber: row.rowNumber,
      status: row.errors.length > 0 ? 'invalid' : 'valid',
      errors: [...row.errors],
      summary: row.summary,
    }));
    const markDuplicate = (index: number, message: string) => {
      if (issues[index].status === 'valid') issues[index].status = 'duplicate';
      issues[index].errors.push(message);
    };
    const markInvalid = (index: number, message: string) => {
      issues[index].status = 'invalid';
      issues[index].errors.push(message);
    };

    if (type === 'students') {
      const nationalIds = validated.map((r) => str(r, 'nationalId')).filter(Boolean) as string[];
      const admissionNumbers = validated
        .map((r) => str(r, 'admissionNumber'))
        .filter(Boolean) as string[];
      const emails = validated.map((r) => str(r, 'email')).filter(Boolean) as string[];
      const [existingStudents, existingUsers, gradeLevels, classes] = await Promise.all([
        nationalIds.length || admissionNumbers.length
          ? this.prisma.students.findMany({
              where: {
                schoolId,
                isDeleted: false,
                OR: [
                  ...(nationalIds.length ? [{ nationalId: { in: nationalIds } }] : []),
                  ...(admissionNumbers.length
                    ? [{ admissionNumber: { in: admissionNumbers } }]
                    : []),
                ],
              },
              select: { nationalId: true, admissionNumber: true },
            })
          : Promise.resolve([]),
        emails.length
          ? this.prisma.users.findMany({
              where: { email: { in: emails } },
              select: { email: true, schoolId: true },
            })
          : Promise.resolve([]),
        this.prisma.gradeLevels.findMany({
          where: { schoolId, isDeleted: false },
          select: { id: true, name: true, nameAr: true, code: true },
        }),
        this.prisma.classes.findMany({
          where: { schoolId, isDeleted: false },
          select: { id: true, name: true, nameAr: true, gradeLevelId: true },
        }),
      ]);
      const takenNational = new Set(existingStudents.map((s) => s.nationalId).filter(Boolean));
      const takenAdmission = new Set(
        existingStudents.map((s) => s.admissionNumber).filter(Boolean),
      );
      const takenEmails = new Set(existingUsers.map((u) => u.email).filter(Boolean));

      validated.forEach((row, i) => {
        if (issues[i].status === 'invalid') return;
        const nationalId = str(row, 'nationalId');
        if (nationalId && takenNational.has(nationalId)) {
          markDuplicate(i, 'طالب بنفس الرقم القومي موجود أصلًا في المدرسة');
        }
        const admissionNumber = str(row, 'admissionNumber');
        if (admissionNumber && takenAdmission.has(admissionNumber)) {
          markDuplicate(i, 'طالب بنفس رقم القيد موجود أصلًا في المدرسة');
        }
        const email = str(row, 'email');
        if (email && takenEmails.has(email)) {
          markDuplicate(i, 'البريد الإلكتروني مستخدم أصلًا في حساب آخر');
        }
        const gradeName = str(row, 'gradeLevel');
        if (gradeName) {
          const grade = gradeLevels.find(
            (g) => g.name === gradeName || g.nameAr === gradeName || g.code === gradeName,
          );
          if (!grade) {
            markInvalid(i, `الصف الدراسي «${gradeName}» غير موجود في المدرسة — أنشئه أولًا أو صحّح الاسم`);
          } else {
            row.data._gradeLevelId = grade.id;
            const className = str(row, 'className');
            if (className) {
              const cls = classes.find(
                (c) =>
                  c.gradeLevelId === grade.id &&
                  (c.name === className || c.nameAr === className),
              );
              if (!cls) {
                markInvalid(i, `الفصل «${className}» غير موجود داخل صف «${gradeName}»`);
              } else {
                row.data._classId = cls.id;
              }
            }
          }
        }
      });
    }

    if (type === 'teachers') {
      const emails = validated.map((r) => str(r, 'email')).filter(Boolean) as string[];
      const phones = validated.map((r) => str(r, 'phone')).filter(Boolean) as string[];
      const existing = await this.prisma.users.findMany({
        where: {
          schoolId,
          isDeleted: false,
          OR: [
            ...(emails.length ? [{ email: { in: emails } }] : []),
            ...(phones.length ? [{ phone: { in: phones } }] : []),
          ],
        },
        select: { email: true, phone: true },
      });
      const takenEmails = new Set(existing.map((u) => u.email).filter(Boolean));
      const takenPhones = new Set(existing.map((u) => u.phone).filter(Boolean));
      // Email is globally unique in the schema: also guard other schools
      // without revealing which school owns it.
      const globalEmails = emails.length
        ? await this.prisma.users.findMany({
            where: { email: { in: emails } },
            select: { email: true },
          })
        : [];
      const globallyTaken = new Set(globalEmails.map((u) => u.email).filter(Boolean));
      validated.forEach((row, i) => {
        if (issues[i].status === 'invalid') return;
        const email = str(row, 'email');
        if (email && (takenEmails.has(email) || globallyTaken.has(email))) {
          markDuplicate(i, 'البريد الإلكتروني مستخدم أصلًا في حساب آخر');
        }
        const phone = str(row, 'phone');
        if (phone && takenPhones.has(phone)) {
          markDuplicate(i, 'رقم الهاتف مسجل أصلًا لشخص في المدرسة');
        }
      });
    }

    if (type === 'opening-balances') {
      const keys = validated.map((r) => str(r, 'studentKey')).filter(Boolean) as string[];
      const students = keys.length
        ? await this.prisma.students.findMany({
            where: {
              schoolId,
              isDeleted: false,
              OR: [
                { studentCode: { in: keys } },
                { nationalId: { in: keys } },
                { admissionNumber: { in: keys } },
              ],
            },
            select: { id: true, studentCode: true, nationalId: true, admissionNumber: true },
          })
        : [];
      const byKey = new Map<string, string>();
      for (const s of students) {
        byKey.set(s.studentCode, s.id);
        if (s.nationalId) byKey.set(s.nationalId, s.id);
        if (s.admissionNumber) byKey.set(s.admissionNumber, s.id);
      }
      const studentIds = [...new Set(byKey.values())];
      const openInvoices = studentIds.length
        ? await this.prisma.feeInvoices.findMany({
            where: { schoolId, studentId: { in: studentIds }, isVoided: false },
            select: { studentId: true, title: true, totalAmount: true, generationKey: true },
          })
        : [];
      const seenInFile = new Set<string>();
      validated.forEach((row, i) => {
        if (issues[i].status === 'invalid') return;
        const key = str(row, 'studentKey') as string;
        const studentId = byKey.get(key);
        if (!studentId) {
          markInvalid(i, `لا يوجد طالب بهذا الكود أو الرقم في مدرستك: ${key}`);
          return;
        }
        row.data._studentId = studentId;
        const title = str(row, 'title') ?? 'رصيد افتتاحي';
        const amount = Number(row.data.amount);
        const dueDateStr = str(row, 'dueDate') ?? '';
        const generationKey = this.openingGenerationKey(studentId, title, amount, dueDateStr);
        row.data._generationKey = generationKey;
        const dup =
          seenInFile.has(generationKey) ||
          openInvoices.some(
            (inv) =>
              inv.generationKey === generationKey ||
              (inv.studentId === studentId &&
                inv.title === title &&
                Number(inv.totalAmount) === amount),
          );
        seenInFile.add(generationKey);
        if (dup) markDuplicate(i, 'يوجد رصيد افتتاحي بنفس البيان والمبلغ وتاريخ الاستحقاق لهذا الطالب أصلًا');
      });
    }

    return issues;
  }

  private async roleId(tx: any, name: 'Student' | 'Parent' | 'Teacher'): Promise<string> {
    const role = await tx.roles.findFirst({ where: { name } });
    if (!role) throw new BadRequestException(`دور ${name} غير مهيأ في النظام`);
    return role.id;
  }

  private async createStudents(
    tx: any,
    schoolId: string,
    createdBy: string,
    rows: ValidatedRow[],
  ): Promise<number> {
    const studentRoleId = await this.roleId(tx, 'Student');
    const parentRoleId = await this.roleId(tx, 'Parent');
    // Siblings in one file (same parent phone/email) share one parent account;
    // a parent already in the school is reused, never duplicated.
    const parentByKey = new Map<string, string>();
    let created = 0;

    for (const row of rows) {
      const parentPhone = str(row, 'parentPhone') as string;
      const parentEmail = str(row, 'parentEmail');
      const parentKey = parentEmail ?? parentPhone;
      let parentUserId = parentByKey.get(parentKey);
      if (!parentUserId) {
        const existing = await tx.users.findFirst({
          where: {
            schoolId,
            isDeleted: false,
            OR: [
              ...(parentEmail ? [{ email: parentEmail }] : []),
              { phone: parentPhone },
            ],
            parents: { some: { schoolId, isDeleted: false } },
          },
          select: { id: true },
        });
        if (existing) {
          parentUserId = existing.id;
        } else {
          const parentUser = await tx.users.create({
            data: {
              fullName: str(row, 'parentName'),
              email: parentEmail,
              phone: parentPhone,
              passwordHash: await bcrypt.hash(randomUUID(), 10),
              mustChangePassword: true,
              roleId: parentRoleId,
              schoolId,
              createdBy,
            },
          });
          await tx.parents.create({
            data: {
              userId: parentUser.id,
              schoolId,
              relationship: str(row, 'relationship') ?? 'ولي أمر',
            },
          });
          parentUserId = parentUser.id;
        }
        parentByKey.set(parentKey, parentUserId as string);
      }
      const resolvedParentId = parentUserId as string;

      const studentUser = await tx.users.create({
        data: {
          fullName: str(row, 'fullName'),
          nameAr: str(row, 'nameAr') ?? str(row, 'fullName'),
          email: str(row, 'email'),
          phone: str(row, 'phone'),
          passwordHash: await bcrypt.hash(randomUUID(), 10),
          mustChangePassword: true,
          roleId: studentRoleId,
          schoolId,
          createdBy,
        },
      });
      const classId = str(row, '_classId');
      const student = await tx.students.create({
        data: {
          userId: studentUser.id,
          schoolId,
          gradeLevelId: str(row, '_gradeLevelId') ?? null,
          classId: classId ?? null,
          status: 'Active',
          admissionStatus: classId ? 'enrolled' : 'pending_documents',
          birthDate: str(row, 'birthDate') ? new Date(str(row, 'birthDate') as string) : undefined,
          gender: str(row, 'gender'),
          nationality: str(row, 'nationality'),
          address: str(row, 'address'),
          nationalId: str(row, 'nationalId'),
          admissionNumber: str(row, 'admissionNumber'),
        },
      });
      await tx.studentWallets.create({ data: { schoolId, studentId: student.id } });
      await tx.parentStudents.create({
        data: {
          parentId: resolvedParentId,
          studentId: student.id,
          schoolId,
          relationship: str(row, 'relationship') ?? 'ولي أمر',
          isPrimary: true,
        },
      });
      created += 1;
    }
    return created;
  }

  private async createTeachers(
    tx: any,
    schoolId: string,
    createdBy: string,
    rows: ValidatedRow[],
  ): Promise<number> {
    const teacherRoleId = await this.roleId(tx, 'Teacher');
    let created = 0;
    for (const row of rows) {
      const user = await tx.users.create({
        data: {
          fullName: str(row, 'fullName'),
          nameAr: str(row, 'nameAr') ?? str(row, 'fullName'),
          email: str(row, 'email'),
          phone: str(row, 'phone'),
          passwordHash: await bcrypt.hash(randomUUID(), 10),
          mustChangePassword: true,
          roleId: teacherRoleId,
          schoolId,
          createdBy,
        },
      });
      await tx.teachers.create({ data: { userId: user.id, schoolId } });
      created += 1;
    }
    return created;
  }

  private openingGenerationKey(
    studentId: string,
    title: string,
    amount: number,
    dueDateStr: string,
  ): string {
    const hash = createHash('sha256')
      .update(`${studentId}|${title.trim()}|${amount.toFixed(2)}|${dueDateStr}`)
      .digest('hex')
      .slice(0, 32);
    return `opening:${hash}`;
  }

  private async createOpeningBalances(
    tx: any,
    schoolId: string,
    createdBy: string,
    rows: ValidatedRow[],
  ): Promise<number> {
    if (!this.feesFinance) {
      throw new BadRequestException('خدمة المالية غير متاحة لاستيراد الأرصدة الافتتاحية');
    }
    const currency = await resolveSchoolCurrency(tx, schoolId);
    const win = await schoolWindowFor(tx, schoolId);
    const stamp = win.date.replace(/-/g, '');
    let created = 0;
    for (const row of rows) {
      const amount = Number(row.data.amount);
      const studentId = str(row, '_studentId') as string;
      const title = str(row, 'title') ?? 'رصيد افتتاحي';
      const dueDateStr = str(row, 'dueDate') ?? '';
      const dueDate = dueDateStr
        ? new Date(`${dueDateStr.slice(0, 10)}T00:00:00.000Z`)
        : win.dateOnly;
      const generationKey =
        str(row, '_generationKey') ??
        this.openingGenerationKey(studentId, title, amount, dueDateStr);
      // Duplicate protection inside the commit transaction: serialize on
      // the deterministic key, then re-check before creating anything.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`opening-import:${schoolId}:${generationKey}`}))`;
      const existing = await tx.feeInvoices.findFirst({
        where: { schoolId, generationKey },
        select: { id: true },
      });
      if (existing) continue;
      let invoiceNumber = '';
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const candidate = `OPEN-${stamp}-${generationKey.slice(8, 16).toUpperCase()}${attempt ? `-${attempt}` : ''}`;
        const clash = await tx.feeInvoices.findFirst({
          where: { schoolId, invoiceNumber: candidate },
          select: { id: true },
        });
        if (!clash) {
          invoiceNumber = candidate;
          break;
        }
      }
      if (!invoiceNumber) throw new BadRequestException('تعذر توليد رقم فاتورة فريد');
      const academicYearId = await this.feesFinance.resolveStudentAcademicYearId(
        tx,
        schoolId,
        studentId,
        dueDate,
      );
      const invoice = await tx.feeInvoices.create({
        data: {
          schoolId,
          studentId,
          academicYearId,
          generationKey,
          invoiceNumber,
          currency,
          title,
          totalAmount: amount,
          paidAmount: 0,
          balanceAmount: amount,
          status: dueDate < win.dateOnly ? 'Overdue' : 'Open',
          issueDate: win.dateOnly,
          dueDate,
          createdBy,
          financialIdentitySnapshot: {
            grossAmount: amount,
            source: 'opening-balance-import',
          },
        },
      });
      await tx.feeInstallments.create({
        data: {
          schoolId,
          invoiceId: invoice.id,
          sequenceNo: 1,
          amount,
          balance: amount,
          dueDate,
        },
      });
      await this.feesFinance.postInvoiceCreatedJournal(tx, {
        invoice,
        user: { id: createdBy },
        schoolId,
        revenueMappingKey: 'OPENING_BALANCE_EQUITY',
        revenueFallbackCode: '6100',
      });
      created += 1;
    }
    return created;
  }

  // ---------------------------------------------------------------- exports

  async exportData(
    type: ExportType,
    schoolId: string | null | undefined,
    filters: { classId?: string; from?: string; to?: string; overdueOnly?: boolean } = {},
  ): Promise<ExportResult> {
    const school = this.requireSchool(schoolId);
    const stamp = new Date().toISOString().slice(0, 10);
    const finish = (
      filename: string,
      headers: string[],
      rows: (string | number | null)[][],
    ): ExportResult => ({
      type,
      filename: `${filename}-${stamp}`,
      headers,
      rows: rows.slice(0, EXPORT_LIMIT),
      total: rows.length,
      truncated: rows.length > EXPORT_LIMIT,
    });

    if (type === 'students') {
      const students = await this.prisma.students.findMany({
        where: { schoolId: school, isDeleted: false, ...(filters.classId ? { classId: filters.classId } : {}) },
        orderBy: { createdAt: 'asc' },
        take: EXPORT_LIMIT + 1,
        select: {
          studentCode: true,
          admissionNumber: true,
          nationalId: true,
          birthDate: true,
          gender: true,
          status: true,
          users: { select: { fullName: true, phone: true, email: true } },
          gradeLevels: { select: { nameAr: true, name: true } },
          classes: { select: { nameAr: true, name: true } },
          parentStudents: {
            where: { schoolId: school },
            take: 1,
            select: { users: { select: { fullName: true, phone: true } } },
          },
        },
      });
      return finish(
        'students',
        ['كود الطالب', 'اسم الطالب', 'رقم القيد', 'الرقم القومي', 'الصف', 'الفصل', 'تاريخ الميلاد', 'النوع', 'ولي الأمر', 'هاتف ولي الأمر', 'الحالة'],
        students.map((s) => [
          s.studentCode,
          s.users?.fullName ?? '',
          s.admissionNumber,
          s.nationalId,
          s.gradeLevels?.nameAr || s.gradeLevels?.name || '',
          s.classes?.nameAr || s.classes?.name || '',
          s.birthDate ? s.birthDate.toISOString().slice(0, 10) : null,
          s.gender === 'male' ? 'ذكر' : s.gender === 'female' ? 'أنثى' : s.gender,
          s.parentStudents[0]?.users?.fullName ?? '',
          s.parentStudents[0]?.users?.phone ?? '',
          s.status,
        ]),
      );
    }

    if (type === 'teachers') {
      const teachers = await this.prisma.teachers.findMany({
        where: { schoolId: school, isDeleted: false },
        orderBy: { createdAt: 'asc' },
        take: EXPORT_LIMIT + 1,
        select: { users: { select: { fullName: true, email: true, phone: true, status: true } } },
      });
      return finish(
        'teachers',
        ['اسم المعلم', 'البريد الإلكتروني', 'الهاتف', 'الحالة'],
        teachers.map((t) => [t.users.fullName, t.users.email, t.users.phone, t.users.status]),
      );
    }

    if (type === 'attendance') {
      const where: any = { schoolId: school, isDeleted: false };
      if (filters.from || filters.to) {
        where.date = {
          ...(filters.from ? { gte: new Date(filters.from) } : {}),
          ...(filters.to ? { lte: new Date(filters.to) } : {}),
        };
      }
      const records = await this.prisma.classAttendance.findMany({
        where,
        orderBy: { date: 'desc' },
        take: EXPORT_LIMIT + 1,
        select: {
          date: true,
          status: true,
          students: {
            select: {
              studentCode: true,
              users: { select: { fullName: true } },
              classes: { select: { nameAr: true, name: true } },
            },
          },
        },
      });
      return finish(
        'attendance',
        ['التاريخ', 'كود الطالب', 'اسم الطالب', 'الفصل', 'الحالة'],
        records.map((r) => [
          r.date.toISOString().slice(0, 10),
          r.students?.studentCode ?? '',
          r.students?.users?.fullName ?? '',
          r.students?.classes?.nameAr || r.students?.classes?.name || '',
          r.status,
        ]),
      );
    }

    if (type === 'fees') {
      const win = await schoolWindowFor(this.prisma, school);
      const overdueRows: any[] = await this.prisma.$queryRaw(Prisma.sql`
        SELECT o."invoiceId", SUM(o.amount) AS overdue_amount, MIN(o."dueDate") AS earliest_due
        FROM (${obligationsSql({ schoolId: school })}) o
        WHERE o."dueDate" < ${win.dateOnly}::date
        GROUP BY o."invoiceId"`);
      const overdueByInvoice = new Map(
        overdueRows.map((row) => [
          row.invoiceId,
          { amount: Number(row.overdue_amount), earliestDue: new Date(row.earliest_due) },
        ]),
      );
      const invoices = await this.prisma.feeInvoices.findMany({
        where: {
          schoolId: school,
          isVoided: false,
          ...(filters.overdueOnly
            ? { id: { in: [...overdueByInvoice.keys()] } }
            : {}),
        },
        orderBy: { dueDate: 'asc' },
        take: EXPORT_LIMIT + 1,
        select: {
          id: true,
          invoiceNumber: true,
          title: true,
          totalAmount: true,
          paidAmount: true,
          balanceAmount: true,
          currency: true,
          dueDate: true,
          status: true,
          studentId: true,
        },
      });
      const studentIds = [...new Set(invoices.map((i) => i.studentId))];
      const students = studentIds.length
        ? await this.prisma.students.findMany({
            where: { schoolId: school, id: { in: studentIds } },
            select: {
              id: true,
              studentCode: true,
              users: { select: { fullName: true } },
              classes: { select: { nameAr: true, name: true } },
              parentStudents: {
                where: { schoolId: school },
                take: 1,
                select: { users: { select: { fullName: true, phone: true } } },
              },
            },
          })
        : [];
      const byId = new Map(students.map((s) => [s.id, s]));
      return finish(
        filters.overdueOnly ? 'fees-overdue' : 'fees',
        ['رقم الفاتورة', 'كود الطالب', 'اسم الطالب', 'الفصل', 'البيان', 'الإجمالي بعد التسويات', 'المدفوع صافيًا', 'المتبقي على الفاتورة', FINANCE_DEFINITIONS.overdue.labelAr, 'العملة', 'تاريخ استحقاق الفاتورة', 'أقدم استحقاق متأخر', 'ولي الأمر', 'هاتف ولي الأمر', 'الحالة'],
        invoices.map((inv) => {
          const s = byId.get(inv.studentId);
          return [
            inv.invoiceNumber,
            s?.studentCode ?? '',
            s?.users?.fullName ?? '',
            s?.classes?.nameAr || s?.classes?.name || '',
            inv.title,
            Number(inv.totalAmount),
            Number(inv.paidAmount),
            Math.max(0, Number(inv.balanceAmount)),
            overdueByInvoice.get(inv.id)?.amount ?? 0,
            inv.currency,
            inv.dueDate.toISOString().slice(0, 10),
            overdueByInvoice.get(inv.id)?.earliestDue.toISOString().slice(0, 10) ?? null,
            s?.parentStudents[0]?.users?.fullName ?? '',
            s?.parentStudents[0]?.users?.phone ?? '',
            inv.status,
          ];
        }),
      );
    }

    // grades
    const grades = await this.prisma.grades.findMany({
      where: { schoolId: school, isDeleted: false, ...(filters.classId ? { classId: filters.classId } : {}) },
      orderBy: { createdAt: 'desc' },
      take: EXPORT_LIMIT + 1,
      select: {
        examType: true,
        score: true,
        maxScore: true,
        gradeLabelAr: true,
        gradeLabel: true,
        students: {
          select: {
            studentCode: true,
            users: { select: { fullName: true } },
            classes: { select: { nameAr: true, name: true } },
          },
        },
        subjects: { select: { nameAr: true, name: true } },
      },
    });
    return finish(
      'grades',
      ['كود الطالب', 'اسم الطالب', 'الفصل', 'المادة', 'نوع التقييم', 'الدرجة', 'الدرجة الكلية', 'التقدير'],
      grades.map((g) => [
        g.students?.studentCode ?? '',
        g.students?.users?.fullName ?? '',
        g.students?.classes?.nameAr || g.students?.classes?.name || '',
        g.subjects?.nameAr || g.subjects?.name || '',
        g.examType,
        g.score === null ? null : Number(g.score),
        g.maxScore === null ? null : Number(g.maxScore),
        g.gradeLabelAr || g.gradeLabel,
      ]),
    );
  }
}
