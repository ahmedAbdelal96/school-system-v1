import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import {
  BulkAssignSubjectsDto,
  CreateClassSubjectDto,
  QueryClassSubjectsDto,
  UpdateClassSubjectDto,
} from './dto';
import {
  BulkAssignResultEntity,
  ClassSubjectEntity,
  ClassSubjectWithRelationsEntity,
  PaginatedClassSubjectsResponse,
} from './entities/class-subject.entity';

@Injectable()
export class ClassSubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly countersService: CountersService,
  ) {}

  private resolveSchoolScope(requestSchoolId?: string, payloadSchoolId?: string): string {
    if (requestSchoolId && payloadSchoolId && requestSchoolId !== payloadSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    if (requestSchoolId) {
      return requestSchoolId;
    }

    if (!payloadSchoolId) {
      throw new BadRequestException('School ID is required');
    }

    return payloadSchoolId;
  }

  /**
   * Dated teaching-assignment scope: an explicit academic year wins,
   * otherwise the school's current active year; a school with no year
   * yet keeps the legacy undated row (academicYearId null). termId null
   * means the assignment spans the whole year.
   */
  private async resolveDatedScope(
    schoolId: string,
    academicYearId?: string,
    termId?: string | null,
  ): Promise<{ academicYearId: string | null; termId: string | null }> {
    let yearId: string | null = academicYearId ?? null;
    if (yearId) {
      const year = await this.prisma.academicYears.findFirst({
        where: { id: yearId, schoolId, deletedAt: null },
        select: { id: true },
      });
      if (!year) {
        throw new NotFoundException('السنة الدراسية غير موجودة في هذه المدرسة');
      }
    } else {
      const current = await this.prisma.academicYears.findFirst({
        where: { schoolId, status: 'active', deletedAt: null },
        orderBy: { startDate: 'desc' },
        select: { id: true },
      });
      yearId = current?.id ?? null;
    }
    if (termId) {
      if (!yearId) {
        throw new BadRequestException('لا يمكن تحديد ترم بلا سنة دراسية');
      }
      const term = await this.prisma.academicTerms.findFirst({
        where: { id: termId, schoolId, academicYearId: yearId, isDeleted: false },
        select: { id: true },
      });
      if (!term) {
        throw new NotFoundException('الترم غير موجود في هذه المدرسة أو لا يتبع السنة المحددة');
      }
    }
    return { academicYearId: yearId, termId: termId ?? null };
  }

  /** Weekly periods default from the grade curriculum, when defined. */
  private async curriculumDefaultPeriods(
    schoolId: string,
    classId: string,
    subjectId: string,
    academicYearId: string | null,
  ): Promise<number | null> {
    if (!academicYearId) return null;
    const cls = await this.prisma.classes.findFirst({
      where: { id: classId, schoolId },
      select: { gradeLevelId: true },
    });
    if (!cls) return null;
    const curriculum = await this.prisma.gradeLevelCurriculum.findFirst({
      where: { schoolId, gradeLevelId: cls.gradeLevelId, academicYearId, subjectId },
      select: { weeklyPeriods: true },
    });
    return curriculum?.weeklyPeriods ?? null;
  }

  private async ensureAssistantsExist(
    schoolId: string,
    assistantTeacherIds?: string[],
  ): Promise<void> {
    for (const teacherId of assistantTeacherIds ?? []) {
      await this.ensureTeacherExists(teacherId, schoolId);
    }
  }

  private async syncAssistants(
    tx: any,
    schoolId: string,
    classSubjectId: string,
    primaryTeacherId: string,
    assistantTeacherIds?: string[],
  ): Promise<void> {
    if (assistantTeacherIds === undefined) return;
    const assistants = [...new Set(assistantTeacherIds)].filter((id) => id !== primaryTeacherId);
    await tx.classSubjectAssistants.deleteMany({ where: { classSubjectId } });
    if (assistants.length) {
      await tx.classSubjectAssistants.createMany({
        data: assistants.map((teacherId) => ({ schoolId, classSubjectId, teacherId })),
      });
    }
  }

  /**
   * Create a single class-subject assignment
   */
  async create(
    dto: CreateClassSubjectDto,
    requestSchoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity> {
    const effectiveSchoolId = this.resolveSchoolScope(requestSchoolId, dto.schoolId);

    // Verify all entities exist
    await this.ensureSchoolExists(effectiveSchoolId);
    await this.ensureClassExists(dto.classId, effectiveSchoolId);
    await this.ensureSubjectExists(dto.subjectId, effectiveSchoolId);
    await this.ensureTeacherExists(dto.teacherId, effectiveSchoolId);
    await this.ensureAssistantsExist(effectiveSchoolId, dto.assistantTeacherIds);

    const dated = await this.resolveDatedScope(effectiveSchoolId, dto.academicYearId, dto.termId);
    const weeklyPeriods =
      dto.weeklyPeriods !== undefined
        ? dto.weeklyPeriods
        : await this.curriculumDefaultPeriods(
            effectiveSchoolId,
            dto.classId,
            dto.subjectId,
            dated.academicYearId,
          );

    // Check for duplicate assignment in the same year/term scope
    await this.ensureDuplicateNotExists(dto.classId, dto.subjectId, dated);

    const classSubject = await this.prisma.$transaction(async (tx) => {
      // Adopt a legacy undated row into the current year instead of
      // leaving two covering assignments behind.
      const legacy =
        dated.academicYearId && !dated.termId
          ? await tx.classSubjects.findFirst({
              where: {
                classId: dto.classId,
                subjectId: dto.subjectId,
                academicYearId: null,
                termId: null,
              },
            })
          : null;
      const created = legacy
        ? await tx.classSubjects.update({
            where: { id: legacy.id },
            data: {
              teacherId: dto.teacherId,
              academicYearId: dated.academicYearId,
              termId: null,
              weeklyPeriods,
            },
            include: {
              classes: { select: { id: true, name: true, nameAr: true } },
              subjects: { select: { id: true, name: true, nameAr: true, code: true } },
              users: { select: { id: true, fullName: true, nameAr: true, email: true } },
            },
          })
        : await tx.classSubjects.create({
            data: {
              classId: dto.classId,
              schoolId: effectiveSchoolId,
              subjectId: dto.subjectId,
              teacherId: dto.teacherId,
              academicYearId: dated.academicYearId,
              termId: dated.termId,
              weeklyPeriods,
            },
            include: {
              classes: {
                select: {
                  id: true,
                  name: true,
                  nameAr: true,
                },
              },
              subjects: {
                select: {
                  id: true,
                  name: true,
                  nameAr: true,
                  code: true,
                },
              },
              users: {
                select: {
                  id: true,
                  fullName: true,
                  nameAr: true,
                  email: true,
                },
              },
            },
          });

      await this.syncAssistants(
        tx,
        effectiveSchoolId,
        created.id,
        dto.teacherId,
        dto.assistantTeacherIds,
      );

      if (!legacy) {
        await this.countersService.incrementCounters(
          effectiveSchoolId,
          'class-subjects',
          { total: 1 },
          'list',
          tx as any,
        );
      }

      return created;
    });

    return classSubject as ClassSubjectWithRelationsEntity;
  }

  /**
   * Bulk assign subjects to a class
   */
  async bulkAssign(
    dto: BulkAssignSubjectsDto,
    requestSchoolId?: string,
  ): Promise<BulkAssignResultEntity> {
    const effectiveSchoolId = this.resolveSchoolScope(requestSchoolId, dto.schoolId);

    // Verify class and school exist
    await this.ensureSchoolExists(effectiveSchoolId);
    await this.ensureClassExists(dto.classId, effectiveSchoolId);
    const dated = await this.resolveDatedScope(effectiveSchoolId, dto.academicYearId, dto.termId);

    const created: ClassSubjectWithRelationsEntity[] = [];
    const skipped: Array<{ subjectId: string; teacherId: string; reason: string }> = [];

    for (const assignment of dto.assignments) {
      try {
        // Check if subject exists
        await this.ensureSubjectExists(assignment.subjectId, effectiveSchoolId);

        // Check if teacher exists
        await this.ensureTeacherExists(assignment.teacherId, effectiveSchoolId);

        await this.ensureAssistantsExist(effectiveSchoolId, assignment.assistantTeacherIds);

        // Check if assignment already exists in this year/term scope
        const existing = await this.prisma.classSubjects.findFirst({
          where: {
            classId: dto.classId,
            subjectId: assignment.subjectId,
            academicYearId: dated.academicYearId,
            termId: dated.termId,
          },
        });

        if (existing) {
          skipped.push({
            subjectId: assignment.subjectId,
            teacherId: assignment.teacherId,
            reason: 'Subject already assigned to this class',
          });
          continue;
        }

        const weeklyPeriods =
          assignment.weeklyPeriods !== undefined
            ? assignment.weeklyPeriods
            : await this.curriculumDefaultPeriods(
                effectiveSchoolId,
                dto.classId,
                assignment.subjectId,
                dated.academicYearId,
              );

        // Adopt a legacy undated row into the year when year-wide.
        const legacy =
          dated.academicYearId && !dated.termId
            ? await this.prisma.classSubjects.findFirst({
                where: {
                  classId: dto.classId,
                  subjectId: assignment.subjectId,
                  academicYearId: null,
                  termId: null,
                },
              })
            : null;

        // Create (or adopt) the assignment
        const classSubject = legacy
          ? await this.prisma.classSubjects.update({
              where: { id: legacy.id },
              data: {
                teacherId: assignment.teacherId,
                academicYearId: dated.academicYearId,
                termId: null,
                weeklyPeriods,
              },
              include: {
                classes: { select: { id: true, name: true, nameAr: true } },
                subjects: { select: { id: true, name: true, nameAr: true, code: true } },
                users: { select: { id: true, fullName: true, nameAr: true, email: true } },
              },
            })
          : await this.prisma.classSubjects.create({
              data: {
                classId: dto.classId,
                schoolId: effectiveSchoolId,
                subjectId: assignment.subjectId,
                teacherId: assignment.teacherId,
                academicYearId: dated.academicYearId,
                termId: dated.termId,
                weeklyPeriods,
              },
              include: {
                classes: {
                  select: {
                    id: true,
                    name: true,
                    nameAr: true,
                  },
                },
                subjects: {
                  select: {
                    id: true,
                    name: true,
                    nameAr: true,
                    code: true,
                  },
                },
                users: {
                  select: {
                    id: true,
                    fullName: true,
                    nameAr: true,
                    email: true,
                  },
                },
              },
            });

        await this.syncAssistants(
          this.prisma,
          effectiveSchoolId,
          classSubject.id,
          assignment.teacherId,
          assignment.assistantTeacherIds,
        );

        created.push(classSubject as ClassSubjectWithRelationsEntity);
      } catch (error) {
        skipped.push({
          subjectId: assignment.subjectId,
          teacherId: assignment.teacherId,
          reason: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    if (created.length > 0) {
      await this.countersService.incrementCounters(
        effectiveSchoolId,
        'class-subjects',
        { total: created.length },
        'list',
      );
    }

    return {
      successCount: created.length,
      created,
      skipped,
    };
  }

  /**
   * Find all class subjects with pagination and filtering
   */
  async findAll(
    query: QueryClassSubjectsDto,
    requestSchoolId?: string,
  ): Promise<PaginatedClassSubjectsResponse> {
    const {
      schoolId,
      classId,
      subjectId,
      teacherId,
      academicYearId,
      termId,
      page = 1,
      limit = 10,
      sortBy,
      sortOrder,
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    const effectiveSchoolId = requestSchoolId ?? schoolId;

    if (effectiveSchoolId) {
      where.schoolId = effectiveSchoolId;
    }

    if (classId) {
      where.classId = classId;
    }

    if (subjectId) {
      where.subjectId = subjectId;
    }

    if (teacherId) {
      where.teacherId = teacherId;
    }

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    if (termId) {
      where.termId = termId;
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder || 'desc';
    }

    // Execute queries
    const [classSubjects, total] = await Promise.all([
      this.prisma.classSubjects.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          classes: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
          subjects: {
            select: {
              id: true,
              name: true,
              nameAr: true,
              code: true,
            },
          },
          users: {
            select: {
              id: true,
              fullName: true,
              nameAr: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.classSubjects.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: classSubjects as ClassSubjectWithRelationsEntity[],
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one class subject by ID
   */
  async findOne(id: string, requestSchoolId?: string): Promise<ClassSubjectWithRelationsEntity> {
    const classSubject = await this.prisma.classSubjects.findUnique({
      where: { id },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
    });

    if (!classSubject) {
      throw new NotFoundException(`Class subject with ID "${id}" not found`);
    }

    if (requestSchoolId && classSubject.classes?.schoolId !== requestSchoolId) {
      throw new NotFoundException(`Class subject with ID "${id}" not found`);
    }

    return classSubject as ClassSubjectWithRelationsEntity;
  }

  /**
   * Update teacher assignment for a class subject
   */
  async update(
    id: string,
    dto: UpdateClassSubjectDto,
    requestSchoolId?: string,
  ): Promise<ClassSubjectEntity> {
    // Ensure class subject exists
    const existing = await this.findOne(id, requestSchoolId);

    // Verify new teacher exists and belongs to school
    await this.ensureTeacherExists(dto.teacherId, existing.schoolId);
    await this.ensureAssistantsExist(existing.schoolId, dto.assistantTeacherIds);

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.classSubjects.update({
        where: { id },
        data: {
          teacherId: dto.teacherId,
          ...(dto.weeklyPeriods !== undefined ? { weeklyPeriods: dto.weeklyPeriods } : {}),
        },
      });
      await this.syncAssistants(tx, existing.schoolId, id, dto.teacherId, dto.assistantTeacherIds);
      return row;
    });

    return updated;
  }

  /**
   * Remove a class subject assignment
   */
  async remove(id: string, requestSchoolId?: string): Promise<ClassSubjectEntity> {
    // Ensure class subject exists
    await this.findOne(id, requestSchoolId);

    const deleted = await this.prisma.$transaction(async (tx) => {
      const removed = await tx.classSubjects.delete({
        where: { id },
      });

      await this.countersService.incrementCounters(
        removed.schoolId,
        'class-subjects',
        { total: -1 },
        'list',
        tx as any,
      );

      return removed;
    });

    return deleted;
  }

  /**
   * Get subjects for a specific class
   */
  async getSubjectsForClass(
    classId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureClassExists(classId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: { classId },
      include: {
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
      orderBy: {
        subjects: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Get classes for a specific subject
   */
  async getClassesForSubject(
    subjectId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureSubjectExists(subjectId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: {
        subjectId,
        ...(schoolId && { schoolId }),
      },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
      orderBy: {
        classes: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Get classes for a specific teacher
   */
  async getClassesForTeacher(
    teacherId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureTeacherExists(teacherId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: {
        teacherId,
        ...(schoolId && { schoolId }),
      },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
      },
      orderBy: {
        classes: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Check if teacher teaches a specific subject in a class
   */
  async teacherTeachesSubject(
    teacherId: string,
    classId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<boolean> {
    if (schoolId) {
      try {
        await this.ensureClassExists(classId, schoolId);
        await this.ensureSubjectExists(subjectId, schoolId);
        await this.ensureTeacherExists(teacherId, schoolId);
      } catch {
        return false;
      }
    }

    const count = await this.prisma.classSubjects.count({
      where: {
        teacherId,
        classId,
        subjectId,
        ...(schoolId && { schoolId }),
      },
    });

    return count > 0;
  }

  /**
   * Assert that the authenticated teacher owns the given class in the school.
   *
   * Returns 404 when the class or teacher record does not exist in the school.
   * Returns 403 when the teacher is valid but not assigned to the class.
   */
  async assertTeacherOwnsClass(
    teacherId: string,
    classId: string,
    schoolId: string,
  ): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher record not found for current user in this school`);
    }

    const classEntity = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found in this school`);
    }

    const ownsClass = await this.prisma.classSubjects.count({
      where: {
        teacherId,
        classId,
        schoolId,
      },
    });

    if (!ownsClass) {
      throw new ForbiddenException(`Teacher does not have access to class "${classId}"`);
    }
  }

  // ========== Private Helper Methods ==========

  /**
   * Ensure school exists
   */
  private async ensureSchoolExists(schoolId: string): Promise<void> {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, isDeleted: true },
    });

    if (!school || school.isDeleted) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }
  }

  /**
   * Ensure class exists and belongs to school
   */
  private async ensureClassExists(classId: string, schoolId: string): Promise<void> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { id: true, schoolId: true, isDeleted: true },
    });

    if (!classEntity || classEntity.isDeleted) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    if (classEntity.schoolId !== schoolId) {
      throw new BadRequestException(`Class "${classId}" does not belong to school "${schoolId}"`);
    }
  }

  /**
   * Ensure subject exists and belongs to school
   */
  private async ensureSubjectExists(subjectId: string, schoolId: string): Promise<void> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { id: true, schoolId: true, isDeleted: true },
    });

    if (!subject || subject.isDeleted) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }

    if (subject.schoolId !== schoolId) {
      throw new BadRequestException(
        `Subject "${subjectId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Ensure teacher exists and belongs to school
   */
  private async ensureTeacherExists(teacherId: string, schoolId: string): Promise<void> {
    // Check if user exists
    const user = await this.prisma.users.findUnique({
      where: { id: teacherId },
      select: { id: true, isDeleted: true },
    });

    if (!user || user.isDeleted) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }

    // Check if user is a teacher at this school
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherId,
        schoolId,
        isDeleted: false,
      },
    });

    if (!teacher) {
      throw new BadRequestException(
        `User "${teacherId}" is not registered as a teacher at school "${schoolId}"`,
      );
    }
  }

  /**
   * Ensure no duplicate class-subject assignment exists
   */
  private async ensureDuplicateNotExists(
    classId: string,
    subjectId: string,
    dated: { academicYearId: string | null; termId: string | null },
  ): Promise<void> {
    const existing = await this.prisma.classSubjects.findFirst({
      where: {
        classId,
        subjectId,
        academicYearId: dated.academicYearId,
        termId: dated.termId,
      },
    });

    if (existing) {
      throw new ConflictException(
        'هذه المادة مسندة بالفعل لهذه الشعبة في نفس السنة/الترم — عدّل الإسناد الموجود بدل إضافته مرة أخرى',
      );
    }
  }
}
