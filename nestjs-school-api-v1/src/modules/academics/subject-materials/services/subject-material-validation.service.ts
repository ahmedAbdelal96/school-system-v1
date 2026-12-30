import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { SubjectMaterialRepository } from '../repositories/subject-material.repository';
import { MaterialType } from '../../../../shared/constants/material-types.enum';

/**
 * Centralized validation and business rules for Subject Materials.
 * Throws NestJS exceptions (NotFoundException, ForbiddenException, BadRequestException).
 *
 * All permission checks and domain validations go through this service.
 */
@Injectable()
export class SubjectMaterialValidationService {
  // Constants for validation rules
  private readonly MAX_BULK_SIZE = 100;
  private readonly MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB
  private readonly ALLOWED_PDF_EXTENSIONS = ['.pdf'];
  private readonly ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
  private readonly ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv'];
  private readonly ALLOWED_DOCUMENT_EXTENSIONS = [
    '.doc',
    '.docx',
    '.xls',
    '.xlsx',
    '.ppt',
    '.pptx',
    '.txt',
    '.rtf',
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly materialRepo: SubjectMaterialRepository,
  ) {}

  // =========================================================================
  // MATERIAL EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate material exists (with relations)
   * @throws NotFoundException if not found
   */
  async validateMaterialExists(id: string) {
    const material = await this.materialRepo.findById(id);
    if (!material) {
      throw new NotFoundException(`Material with ID ${id} not found`);
    }
    return material;
  }

  /**
   * Validate material exists (raw, no relations) - faster for permission checks
   * @throws NotFoundException if not found
   */
  async validateMaterialExistsRaw(id: string) {
    const material = await this.materialRepo.findByIdRaw(id);
    if (!material) {
      throw new NotFoundException(`Material with ID ${id} not found`);
    }
    return material;
  }

  // =========================================================================
  // SUBJECT & SCHOOL VALIDATION
  // =========================================================================

  /**
   * Validate subject exists and belongs to the school
   * @throws NotFoundException if subject not found
   * @throws ForbiddenException if subject doesn't belong to school
   */
  async validateSubjectBelongsToSchool(subjectId: string, schoolId: string) {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { id: true, schoolId: true, name: true },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found`);
    }

    if (subject.schoolId !== schoolId) {
      throw new ForbiddenException('You can only create materials for subjects in your school');
    }

    return subject;
  }

  // =========================================================================
  // TEACHER VALIDATION & PERMISSIONS
  // =========================================================================

  /**
   * Validate user is a teacher and get teacher record
   * @throws ForbiddenException if user is not a teacher
   */
  async validateUserIsTeacher(userId: string, schoolId: string) {
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId, schoolId },
      select: { id: true, userId: true, schoolId: true },
    });

    if (!teacher) {
      throw new ForbiddenException('Only teachers can create subject materials');
    }

    return teacher;
  }

  /**
   * Validate teacher can upload material for this subject
   * Checks if teacher teaches this subject (via TeacherSubjects)
   */
  async validateTeacherTeachesSubject(teacherId: string, subjectId: string, schoolId: string) {
    // TeacherSubjects.teacherId references Users.id, while callers pass the
    // Teachers record id — resolve to the user id or no assignment ever matches.
    const teacher = await this.prisma.teachers.findFirst({
      where: { id: teacherId, schoolId, isDeleted: false },
      select: { userId: true },
    });

    if (!teacher) {
      throw new ForbiddenException('You can only create materials for subjects you teach');
    }

    const teacherSubject = await this.prisma.teacherSubjects.findFirst({
      where: {
        teacherId: teacher.userId,
        subjectId,
        schoolId,
        isActive: true,
        isDeleted: false,
      },
    });

    if (!teacherSubject) {
      throw new ForbiddenException('You can only create materials for subjects you teach');
    }

    return teacherSubject;
  }

  /**
   * Validate user can update this material (owner or admin)
   * @throws ForbiddenException if user cannot update
   */
  async validateCanUpdate(materialId: string, userId: string) {
    const material = await this.validateMaterialExistsRaw(materialId);

    // Check if user is the owner (teacher who created it)
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId },
      select: { id: true },
    });

    if (teacher && material.teacherId === teacher.id) {
      return material; // Owner can update
    }

    // Check if user is admin/superadmin
    const isAdmin = await this.validateIsAdmin(userId);
    if (!isAdmin) {
      throw new ForbiddenException('You can only update materials you created');
    }

    return material;
  }

  /**
   * Validate user can delete this material (owner or admin)
   * @throws ForbiddenException if user cannot delete
   */
  async validateCanDelete(materialId: string, userId: string) {
    const material = await this.validateMaterialExistsRaw(materialId);

    // Check if user is the owner
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId },
      select: { id: true },
    });

    if (teacher && material.teacherId === teacher.id) {
      return material; // Owner can delete
    }

    // Check if user is admin/superadmin
    const isAdmin = await this.validateIsAdmin(userId);
    if (!isAdmin) {
      throw new ForbiddenException('You can only delete materials you created');
    }

    return material;
  }

  /**
   * Check if user is admin/superadmin/ITSupport
   */
  private async validateIsAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        roles: {
          select: { name: true },
        },
      },
    });

    return ['Superadmin', 'ITSupport', 'Admin'].includes(user?.roles?.name || '');
  }

  // =========================================================================
  // MATERIAL TYPE & URL VALIDATION
  // =========================================================================

  /**
   * Validate material URLs based on type
   * @throws BadRequestException if validation fails
   */
  validateMaterialUrls(materialType: MaterialType, fileUrl?: string, externalUrl?: string) {
    if (materialType === MaterialType.Link) {
      if (!externalUrl || externalUrl.trim() === '') {
        throw new BadRequestException('External URL is required for Link materials');
      }
      if (fileUrl) {
        throw new BadRequestException('File URL should not be provided for Link materials');
      }
    } else {
      // PDF, Image, Video, Document
      if (!fileUrl || fileUrl.trim() === '') {
        throw new BadRequestException('File URL is required for uploaded materials');
      }
      if (externalUrl) {
        throw new BadRequestException('External URL should not be provided for uploaded materials');
      }
    }
  }

  /**
   * Validate file extension matches material type
   * @throws BadRequestException if extension is invalid
   */
  validateFileExtension(materialType: MaterialType, fileUrl: string) {
    if (materialType === MaterialType.Link) {
      return; // Links don't have file extensions
    }

    const extension = this.extractFileExtension(fileUrl);
    let allowedExtensions: string[] = [];

    switch (materialType) {
      case MaterialType.PDF:
        allowedExtensions = this.ALLOWED_PDF_EXTENSIONS;
        break;
      case MaterialType.Image:
        allowedExtensions = this.ALLOWED_IMAGE_EXTENSIONS;
        break;
      case MaterialType.Video:
        allowedExtensions = this.ALLOWED_VIDEO_EXTENSIONS;
        break;
      case MaterialType.Document:
        allowedExtensions = this.ALLOWED_DOCUMENT_EXTENSIONS;
        break;
    }

    if (!allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        `Invalid file extension ${extension} for material type ${materialType}. Allowed: ${allowedExtensions.join(', ')}`,
      );
    }
  }

  /**
   * Extract file extension from URL (lowercase with dot)
   */
  private extractFileExtension(fileUrl: string): string {
    const parts = fileUrl.split('.');
    if (parts.length < 2) {
      return '';
    }
    return '.' + parts[parts.length - 1].toLowerCase().split('?')[0]; // Remove query params
  }

  /**
   * Validate file size is within limits
   * @throws BadRequestException if file is too large
   */
  validateFileSize(fileSize?: number) {
    if (fileSize && fileSize > this.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size ${(fileSize / 1024 / 1024).toFixed(2)}MB exceeds maximum allowed size of ${this.MAX_FILE_SIZE / 1024 / 1024}MB`,
      );
    }
  }

  // =========================================================================
  // BULK OPERATIONS VALIDATION
  // =========================================================================

  /**
   * Validate bulk operation size is within limits
   * @throws BadRequestException if too many items
   */
  validateBulkSize(items: any[]) {
    if (items.length === 0) {
      throw new BadRequestException('Bulk operation requires at least one item');
    }

    if (items.length > this.MAX_BULK_SIZE) {
      throw new BadRequestException(
        `Bulk operation limited to ${this.MAX_BULK_SIZE} items. You provided ${items.length}`,
      );
    }
  }

  /**
   * Validate bulk IDs are unique (no duplicates)
   * @throws BadRequestException if duplicates found
   */
  validateNoDuplicateIds(ids: string[]) {
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      throw new BadRequestException('Duplicate IDs found in bulk operation');
    }
  }
}
