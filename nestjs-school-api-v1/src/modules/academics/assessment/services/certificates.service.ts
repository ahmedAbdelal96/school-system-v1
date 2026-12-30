import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { PublishCertificatesDto, ResultsQueryDto } from '../dto/assessment.dto';
import { AssessmentActor, isAdmin, isFamily, requireAdmin } from './assessment-actor';
import { AssessmentScopeService } from './assessment-scope.service';
import { MatrixService } from './matrix.service';

/**
 * Published certificate snapshots (شهادات لقطة منشورة). Publishing
 * freezes each student's term result — subjects, total, percent, band,
 * rank, status, school/class/year names — into an immutable snapshot.
 * A later grade change never rewrites a published certificate;
 * publishing again creates a new version and supersedes the old one.
 * Families see only the current published version of their own child.
 */
@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AssessmentScopeService,
    private readonly matrix: MatrixService,
  ) {}

  async publish(schoolId: string, actor: AssessmentActor, dto: PublishCertificatesDto) {
    requireAdmin(actor);
    const computed = await this.matrix.computeResults(schoolId, dto);
    const [school, gradeLevel] = await Promise.all([
      this.prisma.schools.findFirst({
        where: { id: schoolId },
        select: { name: true, nameAr: true, logo: true },
      }),
      this.scope.ensureGradeLevel(schoolId, computed.class.gradeLevelId),
    ]);

    const certificates = await this.prisma.$transaction(async (tx) => {
      const created: any[] = [];
      for (const student of computed.students) {
        const previous = await tx.certificates.findFirst({
          where: {
            schoolId,
            studentId: student.studentId,
            academicYearId: dto.academicYearId,
            termId: dto.termId,
          },
          orderBy: { version: 'desc' },
          select: { id: true, version: true, status: true },
        });
        if (previous?.status === 'published') {
          await tx.certificates.update({
            where: { id: previous.id },
            data: { status: 'superseded', supersededAt: new Date() },
          });
        }
        const snapshot = {
          school: {
            name: school?.name ?? '',
            nameAr: school?.nameAr ?? '',
            logoUrl: school?.logo ?? null,
          },
          student: { name: student.name, code: student.code },
          className: computed.class.name,
          gradeLevelName: gradeLevel.nameAr?.trim() || gradeLevel.name,
          academicYearName: computed.academicYear.name,
          termName: computed.term.name,
          policyVersion: computed.policy.version,
          subjects: student.subjects.map((subject) => ({
            name: subject.name,
            nameAr: subject.nameAr,
            total: subject.total,
            maxTotal: subject.maxTotal,
            percent: subject.percent,
            band: subject.band,
            passed: subject.passed,
            countsInTotal: subject.countsInTotal,
          })),
          total: student.total,
          maxTotal: student.maxTotal,
          percent: student.percent,
          band: student.band,
          rank: student.rank,
          status: student.status,
          failedSubjects: student.failedSubjects,
        };
        const certificate = await tx.certificates.create({
          data: {
            schoolId,
            studentId: student.studentId,
            classId: dto.classId,
            gradeLevelId: computed.class.gradeLevelId,
            academicYearId: dto.academicYearId,
            termId: dto.termId,
            policyId: computed.policy.id,
            version: (previous?.version ?? 0) + 1,
            status: 'published',
            resultStatus: student.status,
            total: student.total,
            maxTotal: student.maxTotal,
            percent: student.percent,
            band: student.band,
            rank: student.rank,
            snapshot,
            publishedBy: actor.userId,
          },
        });
        created.push({
          id: certificate.id,
          studentId: student.studentId,
          studentName: student.name,
          version: certificate.version,
          percent: student.percent,
          band: student.band,
          status: student.status,
        });
      }
      return created;
    });

    return { created: certificates.length, certificates };
  }

  /** Current published certificates of a class term (admin list). */
  async list(schoolId: string, actor: AssessmentActor, query: ResultsQueryDto) {
    requireAdmin(actor);
    await this.scope.ensureClass(schoolId, query.classId);
    await this.scope.ensureYearTerm(schoolId, query.academicYearId, query.termId);
    const certificates = await this.prisma.certificates.findMany({
      where: {
        schoolId,
        classId: query.classId,
        academicYearId: query.academicYearId,
        termId: query.termId,
        status: 'published',
      },
      include: {
        students: {
          select: { studentCode: true, users: { select: { fullName: true, nameAr: true } } },
        },
      },
      orderBy: [{ rank: 'asc' }, { percent: 'desc' }],
    });
    return certificates.map((certificate) => ({
      id: certificate.id,
      studentId: certificate.studentId,
      studentName:
        certificate.students.users?.nameAr?.trim() || certificate.students.users?.fullName || '',
      studentCode: certificate.students.studentCode,
      version: certificate.version,
      percent: certificate.percent != null ? Number(certificate.percent) : null,
      band: certificate.band,
      status: certificate.resultStatus,
      rank: certificate.rank,
      publishedAt: certificate.publishedAt,
    }));
  }

  /**
   * One certificate rendered from its frozen snapshot. Admins may open
   * superseded versions (audit); families only the current published
   * version of their own child / themselves.
   */
  async get(schoolId: string, actor: AssessmentActor, id: string) {
    const certificate = await this.prisma.certificates.findFirst({
      where: { id, schoolId },
    });
    if (!certificate) {
      throw new NotFoundException('الشهادة غير موجودة في هذه المدرسة');
    }

    if (!isAdmin(actor)) {
      if (!isFamily(actor) || certificate.status !== 'published') {
        throw new NotFoundException('الشهادة غير موجودة في هذه المدرسة');
      }
      const allowed = await this.familyMaySee(schoolId, actor, certificate.studentId);
      if (!allowed) {
        throw new ForbiddenException('هذه الشهادة ليست لابنك، فلا يمكنك عرضها');
      }
    }

    const snapshot = certificate.snapshot as any;
    return {
      id: certificate.id,
      version: certificate.version,
      publishedAt: certificate.publishedAt,
      school: snapshot.school,
      student: snapshot.student,
      className: snapshot.className,
      gradeLevelName: snapshot.gradeLevelName,
      academicYearName: snapshot.academicYearName,
      termName: snapshot.termName,
      subjects: snapshot.subjects,
      total: snapshot.total,
      maxTotal: snapshot.maxTotal,
      percent: snapshot.percent,
      band: snapshot.band,
      rank: snapshot.rank,
      status: snapshot.status,
    };
  }

  private async familyMaySee(
    schoolId: string,
    actor: AssessmentActor,
    studentId: string,
  ): Promise<boolean> {
    const roles = actor.roles.map((role) => role.toLowerCase());
    if (roles.includes('student')) {
      const student = await this.prisma.students.findFirst({
        where: { id: studentId, schoolId, userId: actor.userId, isDeleted: false },
        select: { id: true },
      });
      if (student) return true;
    }
    if (roles.includes('parent')) {
      const link = await this.prisma.parentStudents.findFirst({
        where: { schoolId, parentId: actor.userId, studentId },
        select: { id: true },
      });
      if (link) return true;
    }
    return false;
  }
}
