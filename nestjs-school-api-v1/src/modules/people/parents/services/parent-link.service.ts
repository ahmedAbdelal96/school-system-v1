import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ParentStudentRepository } from '../repositories/parent-student.repository';
import { ParentValidationService } from './parent-validation.service';
import { LinkStudentDto } from '../dto';
import { ParentStudentLinkEntity } from '../entities/parent.entity';
import { ParentQueryService } from './parent-query.service';
import { normalizeRelationship } from './parent-validation.service';

@Injectable()
export class ParentLinkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ParentStudentRepository,
    private readonly validationService: ParentValidationService,
    private readonly queryService: ParentQueryService,
  ) {}

  /**
   * Link parent to student
   */
  async linkStudent(dto: LinkStudentDto): Promise<ParentStudentLinkEntity> {
    const schoolId = dto.schoolId;
    if (!schoolId) {
      throw new BadRequestException('School scope is required');
    }

    // Validate parent user exists
    await this.validationService.validateParentUserExists(dto.parentId);
    await this.validationService.validateParentUserBelongsToSchool(dto.parentId, schoolId);

    // Validate student exists and belongs to school
    await this.validationService.validateStudentExists(dto.studentId, schoolId);

    // Validate link doesn't already exist
    await this.validationService.validateLinkNotExists(dto.parentId, dto.studentId);
    await this.validationService.validateRelationshipNotExists(
      dto.studentId,
      schoolId,
      dto.relationship,
    );

    // Create link within transaction
    const link = await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.parentStudents.updateMany({
          where: { studentId: dto.studentId, schoolId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      const link = await this.repository.create(
        {
          parentId: dto.parentId,
          studentId: dto.studentId,
          schoolId,
          relationship: normalizeRelationship(dto.relationship)!.toUpperCase(),
          isPrimary: dto.isPrimary ?? false,
        },
        tx,
      );

      return link as ParentStudentLinkEntity;
    });

    await this.queryService.invalidateStudentParentsCache(dto.studentId, schoolId);
    return link;
  }

  /**
   * Unlink parent from student
   */
  async unlinkStudent(parentId: string, studentId: string): Promise<{ message: string }> {
    // Validate link exists
    await this.validationService.validateLinkExists(parentId, studentId);

    // Delete within transaction
    await this.prisma.$transaction(async (tx) => {
      await this.repository.deleteByParentAndStudent(parentId, studentId, tx);
    });

    return { message: 'Parent successfully unlinked from student' };
  }

  /**
   * Bulk link parent to multiple students
   */
  async bulkLinkStudents(
    parentId: string,
    studentIds: string[],
    schoolId: string,
    relationship?: string,
  ): Promise<{ linked: number; skipped: number }> {
    await this.validationService.validateParentUserExists(parentId);

    let linked = 0;
    let skipped = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const studentId of studentIds) {
        try {
          // Check if student belongs to school
          const student = await this.repository.getStudent(studentId);
          if (!student || student.isDeleted || student.schoolId !== schoolId) {
            skipped++;
            continue;
          }

          // Check if link already exists
          const existing = await this.repository.findByParentAndStudent(parentId, studentId);
          if (existing) {
            skipped++;
            continue;
          }

          await this.repository.create(
            {
              parentId,
              studentId,
              schoolId,
              relationship,
            },
            tx,
          );
          linked++;
        } catch {
          skipped++;
        }
      }
    });

    return { linked, skipped };
  }

  /**
   * Get student IDs for a parent
   */
  async getChildrenIds(parentUserId: string): Promise<string[]> {
    return this.repository.getStudentIds(parentUserId);
  }
}
