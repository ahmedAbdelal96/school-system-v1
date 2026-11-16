import { Injectable, Inject, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { ParentRepository, ParentWithUser } from '../repositories/parent.repository';
import { ParentStudentRepository } from '../repositories/parent-student.repository';
import { ParentValidationService } from './parent-validation.service';
import { QueryParentsDto } from '../dto';
import { PaginatedParentsResponse, ParentWithStudentsEntity } from '../entities/parent.entity';
import { ParentSortField } from '../dto/query-parents.dto';
import { StudentCurrentPlacementService } from '../../students/services/student-current-placement.service';

@Injectable()
export class ParentQueryService {
  private readonly CACHE_PREFIX = 'parents';
  private readonly LIST_CACHE_TTL = 300000; // 5 minutes
  private readonly ITEM_CACHE_TTL = 120000; // 2 minutes

  constructor(
    private readonly repository: ParentRepository,
    private readonly parentStudentRepository: ParentStudentRepository,
    private readonly validationService: ParentValidationService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
  ) {}

  /**
   * Find all parents with pagination and filtering
   */
  async findAll(query: QueryParentsDto, schoolId: string): Promise<PaginatedParentsResponse> {
    const {
      studentId,
      search,
      relationship,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    // If filtering by studentId, get parent IDs first
    let parentUserIds: string[] | undefined;
    if (studentId) {
      parentUserIds = await this.parentStudentRepository.getParentUserIds(studentId, schoolId);
      if (parentUserIds.length === 0) {
        return {
          data: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
        };
      }
    }

    const orderBy =
      sortBy === ParentSortField.FULL_NAME
        ? ({ users: { fullName: sortOrder } } as const)
        : ({ [sortBy]: sortOrder } as Record<string, 'asc' | 'desc'>);

    const options = {
      schoolId,
      userIds: parentUserIds,
      relationship,
      search,
      skip,
      take: limit,
      orderBy,
    };

    const [parents, total] = await Promise.all([
      this.repository.findAll(options),
      this.repository.count(options),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: parents,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one parent by ID with optional students
   */
  async findOne(
    id: string,
    schoolId: string,
    includeStudents = false,
  ): Promise<ParentWithStudentsEntity> {
    const parent = await this.validationService.getValidParent(id);
    await this.validationService.validateParentBelongsToSchool(id, schoolId);

    if (includeStudents) {
      const parentStudents = await this.parentStudentRepository.findStudentsByParentId(
        parent.userId,
        schoolId,
      );

      return {
        ...parent,
        students: parentStudents.map((ps) => ({
          id: ps.students?.id || '',
          fullName: ps.students?.users?.fullName || '',
          relationship: ps.relationship || '',
        })),
      } as ParentWithStudentsEntity;
    }

    return parent as ParentWithStudentsEntity;
  }

  /**
   * Find parents by school ID
   */
  async findBySchool(schoolId: string): Promise<ParentWithUser[]> {
    const cacheKey = `${this.CACHE_PREFIX}:school:${schoolId}`;

    const cached = await this.cacheManager.get<ParentWithUser[]>(cacheKey);
    if (cached) return cached;

    const parents = await this.repository.findBySchoolId(schoolId);
    await this.cacheManager.set(cacheKey, parents, this.LIST_CACHE_TTL);

    return parents;
  }

  /**
   * Find parents by user ID (across schools)
   */
  async findByUserId(userId: string, schoolId: string): Promise<ParentWithUser[]> {
    const cacheKey = `${this.CACHE_PREFIX}:school:${schoolId}:user:${userId}`;

    const cached = await this.cacheManager.get<ParentWithUser[]>(cacheKey);
    if (cached) return cached;

    const parents = await this.repository.findAll({
      schoolId,
      includeDeleted: false,
    });
    const filtered = parents.filter((parent) => parent.userId === userId);
    await this.cacheManager.set(cacheKey, filtered, this.ITEM_CACHE_TTL);

    return filtered;
  }

  /**
   * Check if user is a parent at any school
   */
  async isParent(userId: string): Promise<boolean> {
    const count = await this.repository.countByUserId(userId);
    return count > 0;
  }

  /**
   * Check if user has access to a parent via school
   */
  async checkAccess(parentId: string, schoolId: string): Promise<boolean> {
    const parent = await this.validationService.getValidParent(parentId);
    return parent.schoolId === schoolId;
  }

  /**
   * Get students for a parent
   */
  async getStudents(parentId: string, schoolId: string): Promise<any[]> {
    const currentAcademicYearId = this.currentPlacement
      ? await this.currentPlacement.getCurrentAcademicYearId(schoolId)
      : undefined;
    const cacheKey = `${this.CACHE_PREFIX}:school:${schoolId}:${parentId}:students:${currentAcademicYearId || 'no-current-year'}`;

    const cached = await this.cacheManager.get<any[]>(cacheKey);
    if (cached) return cached;

    const parent = await this.validationService.getValidParent(parentId);
    await this.validationService.validateParentBelongsToSchool(parentId, schoolId);

    const parentStudents = await this.parentStudentRepository.findStudentsByParentId(
      parent.userId,
      schoolId,
    );
    const placementMap = this.currentPlacement
      ? await this.currentPlacement.getForStudents(
          parentStudents.map((item) => item.studentId).filter((id): id is string => Boolean(id)),
          schoolId,
        )
      : new Map();

    const result = parentStudents.map((ps) => {
      const placement =
        this.currentPlacement && ps.studentId ? placementMap.get(ps.studentId) : null;
      return {
        studentId: ps.studentId,
        relationship: ps.relationship,
        student: ps.students
          ? {
              id: ps.students.id,
              fullName: ps.students.users?.fullName,
              nameAr: ps.students.users?.nameAr,
              classId: this.currentPlacement ? (placement?.classId ?? null) : ps.students.classId,
              gradeLevelId: this.currentPlacement
                ? (placement?.gradeLevelId ?? null)
                : ps.students.gradeLevelId,
              className: this.currentPlacement ? placement?.class?.name : ps.students.classes?.name,
              classNameAr: this.currentPlacement
                ? placement?.class?.nameAr
                : ps.students.classes?.nameAr,
              gradeLevelName: this.currentPlacement
                ? placement?.gradeLevel?.name
                : ps.students.gradeLevels?.name,
              gradeLevelNameAr: this.currentPlacement
                ? placement?.gradeLevel?.nameAr
                : ps.students.gradeLevels?.nameAr,
            }
          : null,
      };
    });

    await this.cacheManager.set(cacheKey, result, this.ITEM_CACHE_TTL);

    return result;
  }

  /**
   * Get parents for a student
   */
  async getParentsForStudent(studentId: string, schoolId: string): Promise<ParentWithUser[]> {
    const cacheKey = `${this.CACHE_PREFIX}:school:${schoolId}:student:${studentId}:parents`;

    const cached = await this.cacheManager.get<ParentWithUser[]>(cacheKey);
    if (cached) return cached;

    const parentUserIds = await this.parentStudentRepository.getParentUserIds(studentId, schoolId);

    if (parentUserIds.length === 0) {
      return [];
    }

    const parents = await this.repository.findAll({
      schoolId,
      includeDeleted: false,
    });

    const filtered = parents.filter((p) => parentUserIds.includes(p.userId));

    await this.cacheManager.set(cacheKey, filtered, this.ITEM_CACHE_TTL);

    return filtered;
  }

  /**
   * Invalidate cache for a parent
   */
  async invalidateCache(parentId: string, schoolId?: string): Promise<void> {
    try {
      await this.cacheManager.del(`${this.CACHE_PREFIX}:${parentId}:students`);
      if (schoolId) {
        await this.cacheManager.del(`${this.CACHE_PREFIX}:school:${schoolId}`);
        await this.cacheManager.del(`${this.CACHE_PREFIX}:school:${schoolId}:${parentId}:students`);
      }
    } catch {
      // Silently handle cache errors
    }
  }

  /**
   * Invalidate the cached guardian list for a student after a link change.
   */
  async invalidateStudentParentsCache(studentId: string, schoolId: string): Promise<void> {
    try {
      await this.cacheManager.del(
        `${this.CACHE_PREFIX}:school:${schoolId}:student:${studentId}:parents`,
      );
    } catch {
      // Silently handle cache errors
    }
  }
}
