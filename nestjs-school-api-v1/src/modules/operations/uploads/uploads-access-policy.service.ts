import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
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
  isDeleted: boolean;
};

export type UploadMutation = 'upload' | 'soft-delete' | 'restore' | 'hard-delete';

@Injectable()
export class UploadsAccessPolicyService {
  constructor(private readonly prisma: PrismaService) {}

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
    if (!schoolId || !this.hasPermission(actor, UPLOAD_PERMISSIONS.upload)) {
      throw new ForbiddenException('You are not authorized to upload files');
    }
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
            select: { id: true },
          })
        : upload.relatedEntityId !== upload.schoolId
          ? null
          : await this.prisma.schools.findFirst({
              where: { id: upload.relatedEntityId },
              select: { id: true },
            });

    if (!exists) throw new NotFoundException('Upload not found');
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
    return actor.permissions?.includes(permission) ?? false;
  }

  private hasAnyPermission(actor: UploadActor, permissions: string[]): boolean {
    return permissions.some((permission) => this.hasPermission(actor, permission));
  }
}
