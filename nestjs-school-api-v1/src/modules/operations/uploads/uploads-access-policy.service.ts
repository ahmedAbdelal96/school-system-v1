import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AcademicContextService } from '../../academics/academic-years/services/academic-context.service';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';

export const UPLOAD_PERMISSIONS = {
  read: 'uploads:read',
  upload: 'uploads:upload',
  manage: 'uploads:manage',
  restore: 'uploads:restore',
  hardDelete: 'uploads:hard-delete',
} as const;

export type UploadActor = Pick<AuthUserContext, 'sub' | 'schoolId' | 'roles' | 'permissions'>;

export type UploadPolicyRecord = {
  id: string;
  schoolId: string | null;
  uploadedBy: string;
  accessLevel: string;
  category: string;
  relatedEntity: string | null;
  relatedEntityId: string | null;
  url?: string | null;
  thumbnailUrl?: string | null;
  isDeleted: boolean;
};

export type UploadAssociationInput = {
  category: string;
  accessLevel?: string;
  relatedEntity?: string;
  relatedEntityId?: string;
};

export type UploadMutation = 'upload' | 'soft-delete' | 'restore' | 'hard-delete';

@Injectable()
export class UploadsAccessPolicyService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly academicContext?: AcademicContextService) {}

  async assertCanRead(
    upload: UploadPolicyRecord,
    actor: UploadActor,
    effectiveSchoolId?: string | null,
  ): Promise<void> {
    const schoolId = this.assertEffectiveSchool(actor, effectiveSchoolId);
    this.assertSameSchool(upload, schoolId);

    if (upload.isDeleted) {
      throw new NotFoundException('Upload not found');
    }

    if (
      upload.accessLevel === 'Public' &&
      this.isPublicBranding(upload.category, upload.relatedEntity)
    ) {
      return;
    }

    if (upload.uploadedBy === actor.sub) return;

    if (upload.relatedEntity === 'homeworkAttachment') {
      const homework = await this.prisma.homework.findFirst({
        where: { id: upload.relatedEntityId ?? '', schoolId, attachmentUrl: `upload:${upload.id}` },
        select: { classId: true },
      });
      const year = homework && this.academicContext ? await this.academicContext.getCurrentYear(schoolId) : null;
      if (homework && year) {
        const enrollment = await this.prisma.studentAcademicYears.findFirst({
          where: { schoolId, academicYearId: year.id, classId: homework.classId, placementStatus: 'assigned', students: { schoolId, isDeleted: false, status: 'Active', OR: [{ userId: actor.sub }, { parentStudents: { some: { parentId: actor.sub, schoolId } } }] } },
          select: { id: true },
        });
        if (enrollment) return;
      }
      throw new ForbiddenException('You are not authorized to access this homework attachment');
    }

    // Answer files are private to their student, assigned teacher and linked guardians.
    if (upload.relatedEntity === 'homework') {
      const submission = await this.prisma.homeworkSubmissions.findFirst({
        where: { schoolId, homeworkId: upload.relatedEntityId ?? '', submissionUrl: `upload:${upload.id}`, homework: { schoolId }, student: { schoolId, isDeleted: false } },
        select: { student: { select: { userId: true, parentStudents: { where: { parentId: actor.sub, schoolId }, select: { parentId: true }, take: 1 } } }, homework: { select: { teacher: { select: { userId: true, schoolId: true, isDeleted: true } } } } },
      });
      if (submission && (submission.student.userId === actor.sub || submission.student.parentStudents.length > 0 || (submission.homework.teacher.userId === actor.sub && submission.homework.teacher.schoolId === schoolId && !submission.homework.teacher.isDeleted))) return;
      throw new ForbiddenException('You are not authorized to access this answer file');
    }

    if (this.hasPermission(actor, UPLOAD_PERMISSIONS.manage)) return;

    if (upload.accessLevel === 'School') {
      if (this.hasPermission(actor, UPLOAD_PERMISSIONS.read)) return;
      throw new ForbiddenException('You are not authorized to access this file');
    }

    if (upload.accessLevel === 'Authorized') {
      if (this.hasPermission(actor, UPLOAD_PERMISSIONS.read)) return;
      if (await this.hasAuthorizedRelationship(upload, actor, schoolId)) return;
    }

    throw new ForbiddenException('You are not authorized to access this file');
  }

  assertCanList(
    actor: UploadActor,
    effectiveSchoolId?: string | null,
    includeDeleted = false,
  ): void {
    const schoolId = this.assertEffectiveSchool(actor, effectiveSchoolId);
    if (!schoolId || !this.hasPermission(actor, UPLOAD_PERMISSIONS.read)) {
      throw new ForbiddenException('You are not authorized to list uploads');
    }
    if (
      includeDeleted &&
      !this.hasAnyPermission(actor, [UPLOAD_PERMISSIONS.manage, UPLOAD_PERMISSIONS.restore])
    ) {
      throw new ForbiddenException('You are not authorized to list deleted uploads');
    }
  }

  assertCanMutate(
    upload: UploadPolicyRecord,
    actor: UploadActor,
    mutation: Exclude<UploadMutation, 'upload'>,
    effectiveSchoolId?: string | null,
  ): Promise<void> {
    const schoolId = this.assertEffectiveSchool(actor, effectiveSchoolId);
    this.assertSameSchool(upload, schoolId);

    const owner = upload.uploadedBy === actor.sub;
    const management = this.hasPermission(actor, UPLOAD_PERMISSIONS.manage);

    if (mutation === 'soft-delete' && (owner || management)) return Promise.resolve();
    if (
      mutation === 'restore' &&
      (owner || management || this.hasPermission(actor, UPLOAD_PERMISSIONS.restore))
    ) {
      return Promise.resolve();
    }
    if (mutation === 'hard-delete' && this.hasPermission(actor, UPLOAD_PERMISSIONS.hardDelete)) {
      return Promise.resolve();
    }

    throw new ForbiddenException('You are not authorized to modify this file');
  }

  assertCanUpload(actor: UploadActor, effectiveSchoolId?: string | null): void {
    const schoolId = this.assertEffectiveSchool(actor, effectiveSchoolId);
    if (
      !schoolId ||
      (!this.isPlatformOperator(actor) && !this.hasPermission(actor, UPLOAD_PERMISSIONS.upload))
    ) {
      throw new ForbiddenException('You are not authorized to upload files');
    }
  }

  async assertCanAssociate(
    actor: UploadActor,
    association: UploadAssociationInput,
    effectiveSchoolId?: string | null,
  ): Promise<void> {
    const schoolId = this.assertEffectiveSchool(actor, effectiveSchoolId);
    const relatedEntity = association.relatedEntity;
    const relatedEntityId = association.relatedEntityId;
    if (!relatedEntity || !relatedEntityId) return;

    if (relatedEntity === 'users') {
      const user = await this.prisma.users.findFirst({
        where: { id: relatedEntityId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!user) throw new NotFoundException('Related user not found');
      if (actor.sub === relatedEntityId || this.hasManagementAuthority(actor)) return;
      throw new ForbiddenException('You are not authorized to associate this user file');
    }

    if (relatedEntity === 'schools') {
      if (relatedEntityId !== schoolId) {
        throw new NotFoundException('Related school not found');
      }
      const school = await this.prisma.schools.findFirst({
        where: { id: relatedEntityId, isDeleted: false },
        select: { id: true, status: true },
      });
      if (!school) throw new NotFoundException('Related school not found');
      if (this.isPlatformOperator(actor) || this.hasManagementAuthority(actor)) return;
      throw new ForbiddenException('You are not authorized to associate school branding');
    }

    if (this.hasManagementAuthority(actor)) return;

    if (relatedEntity === 'students') {
      const parentLink = await this.prisma.parentStudents.findFirst({
        where: { parentId: actor.sub, studentId: relatedEntityId, schoolId },
        select: { parentId: true },
      });
      if (parentLink) return;
    }

    throw new ForbiddenException('You are not authorized to associate this file with the entity');
  }

  async assertPublicDelivery(upload: UploadPolicyRecord): Promise<void> {
    if (
      upload.isDeleted ||
      upload.accessLevel !== 'Public' ||
      !upload.relatedEntityId ||
      !this.isPublicBranding(upload.category, upload.relatedEntity)
    ) {
      throw new NotFoundException('Upload not found');
    }

    const exists =
      upload.relatedEntity === 'users'
        ? await this.prisma.users.findFirst({
            where: {
              id: upload.relatedEntityId,
              schoolId: upload.schoolId,
              isDeleted: false,
            },
            select: { id: true, avatar: true, status: true },
          })
        : upload.relatedEntityId !== upload.schoolId
          ? null
          : await this.prisma.schools.findFirst({
              where: { id: upload.relatedEntityId, isDeleted: false },
              select: { id: true, logo: true, status: true },
            });

    if (!exists || String(exists.status) !== 'Active') {
      throw new NotFoundException('Upload not found');
    }

    const currentReference =
      upload.relatedEntity === 'users'
        ? 'avatar' in exists
          ? exists.avatar
          : null
        : 'logo' in exists
          ? exists.logo
          : null;
    if (!this.referencesUpload(currentReference, upload)) {
      throw new NotFoundException('Upload not found');
    }
  }

  isPublicBranding(category: string, relatedEntity: string | null): boolean {
    return (
      (category === 'Avatar' && relatedEntity === 'users') ||
      (category === 'Logo' && relatedEntity === 'schools')
    );
  }

  private async hasAuthorizedRelationship(
    upload: UploadPolicyRecord,
    actor: UploadActor,
    schoolId: string,
  ): Promise<boolean> {
    if (!upload.relatedEntity || !upload.relatedEntityId) return false;

    if (upload.relatedEntity === 'students') {
      const parentLink = await this.prisma.parentStudents.findFirst({
        where: {
          parentId: actor.sub,
          studentId: upload.relatedEntityId,
          schoolId,
        },
        select: { parentId: true },
      });
      if (parentLink) return true;

      if (actor.roles.some((role) => role.toUpperCase() === 'TEACHER')) {
        const student = await this.prisma.students.findFirst({
          where: { id: upload.relatedEntityId, schoolId, isDeleted: false },
          select: { classId: true },
        });
        if (!student?.classId) return false;

        const classAssignment = await this.prisma.classSubjects.findFirst({
          where: { classId: student.classId, teacherId: actor.sub, schoolId },
          select: { classId: true },
        });
        if (classAssignment) return true;
      }
    }

    if (upload.relatedEntity === 'complaints') {
      return Boolean(
        await this.prisma.complaintAttachments.findFirst({
          where: {
            uploadId: upload.id,
            schoolId,
            complaint: {
              OR: [
                { createdByUserId: actor.sub },
                { relatedStudent: { parentStudents: { some: { parentId: actor.sub } } } },
              ],
            },
          },
          select: { id: true },
        }),
      );
    }

    if (upload.relatedEntity === 'absenceRequests') {
      return Boolean(
        await this.prisma.absenceRequestAttachments.findFirst({
          where: {
            uploadId: upload.id,
            schoolId,
            request: { parent: { userId: actor.sub } },
          },
          select: { id: true },
        }),
      );
    }

    if (upload.relatedEntity === 'leaves') {
      return Boolean(
        await this.prisma.staffRequestAttachments.findFirst({
          where: { uploadId: upload.id, schoolId, request: { userId: actor.sub } },
          select: { id: true },
        }),
      );
    }

    if (upload.relatedEntity === 'partners') {
      return Boolean(
        await this.prisma.partnerDocuments.findFirst({
          where: {
            uploadId: upload.id,
            schoolId,
            partner: { userId: actor.sub },
          },
          select: { id: true },
        }),
      );
    }

    return false;
  }

  private assertEffectiveSchool(actor: UploadActor, effectiveSchoolId?: string | null): string {
    const schoolId = effectiveSchoolId ?? actor.schoolId;
    if (!schoolId) throw new ForbiddenException('Explicit school context is required');
    if (actor.schoolId && actor.schoolId !== schoolId) {
      throw new ForbiddenException('School scope mismatch');
    }
    return schoolId;
  }

  private assertSameSchool(upload: UploadPolicyRecord, schoolId: string): void {
    if (!upload.schoolId || upload.schoolId !== schoolId) {
      throw new NotFoundException('Upload not found');
    }
  }

  private hasPermission(actor: UploadActor, permission: string): boolean {
    return actor.permissions?.includes(permission) || actor.permissions?.includes('*') || false;
  }

  private hasAnyPermission(actor: UploadActor, permissions: string[]): boolean {
    return permissions.some((permission) => this.hasPermission(actor, permission));
  }

  private isPlatformOperator(actor: UploadActor): boolean {
    return actor.roles.some((role) => ['SUPERADMIN', 'ITSUPPORT'].includes(role.toUpperCase()));
  }

  private hasManagementAuthority(actor: UploadActor): boolean {
    return (
      this.isPlatformOperator(actor) ||
      (actor.roles.some((role) => ['ADMIN', 'MANAGER'].includes(role.toUpperCase())) &&
        this.hasPermission(actor, UPLOAD_PERMISSIONS.manage))
    );
  }

  private referencesUpload(value: string | null | undefined, upload: UploadPolicyRecord): boolean {
    if (!value) return false;
    if (value === upload.url || value === upload.thumbnailUrl) return true;
    const escapedId = upload.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`/uploads/${escapedId}/(?:public|content)(?:\\?thumbnail=true)?$`, 'i').test(
      value,
    );
  }
}
