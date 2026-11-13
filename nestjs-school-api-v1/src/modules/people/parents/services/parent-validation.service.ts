import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ParentRepository } from '../repositories/parent.repository';
import { ParentStudentRepository } from '../repositories/parent-student.repository';

export function normalizeRelationship(value?: string | null): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized || undefined;
}

@Injectable()
export class ParentValidationService {
  constructor(
    private readonly parentRepository: ParentRepository,
    private readonly parentStudentRepository: ParentStudentRepository,
  ) {}

  /**
   * Validate that a parent exists and is not deleted
   *
   * @param id - Parent UUID
   * @returns Parent entity with userId, schoolId, isDeleted
   * @throws NotFoundException if parent not found
   */
  async validateParentExists(id: string): Promise<{
    id: string;
    userId: string | null;
    schoolId: string;
    isDeleted: boolean;
  }> {
    const parent = await this.parentRepository.findById(id);
    if (!parent || parent.isDeleted) {
      throw new NotFoundException(`Parent with ID "${id}" not found`);
    }
    return {
      id: parent.id,
      userId: parent.userId,
      schoolId: parent.schoolId,
      isDeleted: parent.isDeleted ?? false,
    };
  }

  /**
   * Validate parent exists and return it
   */
  async getValidParent(id: string) {
    const parent = await this.parentRepository.findById(id);
    if (!parent || parent.isDeleted) {
      throw new NotFoundException(`Parent with ID "${id}" not found`);
    }
    return parent;
  }

  /**
   * Validate that a school exists
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    const exists = await this.parentRepository.schoolExists(schoolId);
    if (!exists) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }
  }

  /**
   * Validate that a user exists and has PARENT role
   */
  async validateUserIsParent(userId: string): Promise<void> {
    const user = await this.parentRepository.getUserWithRole(userId);

    if (!user || user.isDeleted) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    if (!user.roles || user.roles.name !== 'Parent') {
      throw new BadRequestException(
        `User with ID "${userId}" does not have PARENT role. Current role: ${user.roles?.name || 'None'}`,
      );
    }
  }

  /**
   * Validate that a parent user exists
   */
  async validateParentUserExists(parentId: string): Promise<void> {
    const exists = await this.parentRepository.userExists(parentId);
    if (!exists) {
      throw new NotFoundException(`Parent user with ID "${parentId}" not found`);
    }
  }

  /** Validate that the selected parent user is registered in the active school. */
  async validateParentUserBelongsToSchool(parentId: string, schoolId: string): Promise<void> {
    const parent = await this.parentRepository.findByUserAndSchool(parentId, schoolId);
    if (!parent) {
      throw new ForbiddenException('The selected guardian does not belong to this school');
    }
  }

  /**
   * Validate that parent doesn't already exist for this user-school combination
   */
  async validateParentNotExists(
    userId: string,
    schoolId: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.parentRepository.findByUserAndSchool(userId, schoolId, excludeId);

    if (existing) {
      throw new ConflictException(`User is already registered as a parent at this school`);
    }
  }

  /**
   * Validate that a student exists and belongs to the school
   */
  async validateStudentExists(studentId: string, schoolId: string): Promise<void> {
    const student = await this.parentStudentRepository.getStudent(studentId);

    if (!student || student.isDeleted) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }

    if (student.schoolId !== schoolId) {
      throw new BadRequestException(
        `Student "${studentId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Validate that parent-student link doesn't already exist
   */
  async validateLinkNotExists(parentId: string, studentId: string): Promise<void> {
    const existing = await this.parentStudentRepository.findByParentAndStudent(parentId, studentId);

    if (existing) {
      throw new ConflictException(`Parent is already linked to this student`);
    }
  }

  /** Enforce one link for each relationship type per student. */
  async validateRelationshipNotExists(
    studentId: string,
    schoolId: string,
    relationship?: string,
  ): Promise<void> {
    const normalized = normalizeRelationship(relationship);
    if (!normalized) return;

    const links = await this.parentStudentRepository.findByStudentAndSchool(studentId, schoolId);
    const alreadyUsed = links.some((link) => normalizeRelationship(link.relationship) === normalized);
    if (alreadyUsed) {
      throw new ConflictException(
        `This student already has a ${normalized} guardian linked`,
      );
    }
  }

  /**
   * Validate that parent-student link exists
   */
  async validateLinkExists(parentId: string, studentId: string): Promise<{ id: string }> {
    const link = await this.parentStudentRepository.findByParentAndStudent(parentId, studentId);

    if (!link) {
      throw new NotFoundException(`Link between parent and student not found`);
    }

    return { id: link.id };
  }

  /**
   * Validate parent can be deleted (no linked students)
   */
  async validateCanDelete(parentId: string): Promise<void> {
    const parent = await this.parentRepository.findById(parentId);
    if (!parent) {
      throw new NotFoundException(`Parent with ID "${parentId}" not found`);
    }

    const linkedStudentsCount = await this.parentStudentRepository.countByParentId(parent.userId);

    if (linkedStudentsCount > 0) {
      throw new BadRequestException(
        `Cannot delete parent. They are linked to ${linkedStudentsCount} student(s). Please unlink students first.`,
      );
    }
  }

  /**
   * Validate parent can be restored
   */
  async validateCanRestore(id: string): Promise<void> {
    const parent = await this.parentRepository.findById(id);

    if (!parent) {
      throw new NotFoundException(`Parent with ID "${id}" not found`);
    }

    if (!parent.isDeleted) {
      throw new BadRequestException(`Parent with ID "${id}" is not deleted`);
    }

    // Verify user and school still exist
    await this.validateUserIsParent(parent.userId);
    await this.validateSchoolExists(parent.schoolId);

    // Check for conflicts
    await this.validateParentNotExists(parent.userId, parent.schoolId, id);
  }

  /**
   * Validate parent has access to a specific child
   */
  async validateParentHasChild(
    parentUserId: string,
    studentId: string,
    schoolId?: string,
  ): Promise<void> {
    const link = await this.parentStudentRepository.findByParentAndStudent(
      parentUserId,
      studentId,
      schoolId,
    );

    if (!link) {
      throw new ForbiddenException(`You do not have access to this student's information`);
    }
  }

  /**
   * Validate parent belongs to school
   */
  async validateParentBelongsToSchool(parentId: string, schoolId: string): Promise<void> {
    const parent = await this.parentRepository.findById(parentId);
    if (!parent || parent.isDeleted) {
      throw new NotFoundException(`Parent with ID "${parentId}" not found`);
    }

    if (parent.schoolId !== schoolId) {
      throw new ForbiddenException(`Parent does not belong to this school`);
    }
  }
}
