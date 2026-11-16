import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { HomeworkRepository, HomeworkWithRelations } from '../repositories/homework.repository';
import { HomeworkSubmissionRepository } from '../repositories/homework-submission.repository';
import { HomeworkValidationService } from './homework-validation.service';
import { QueryHomeworkDto } from '../dto';
import { HomeworkEntity, HomeworkStatsEntity, PaginatedHomeworkEntity } from '../entities';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';

@Injectable()
export class HomeworkQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly homeworkRepository: HomeworkRepository,
    private readonly submissionRepository: HomeworkSubmissionRepository,
    private readonly validationService: HomeworkValidationService,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
  ) {
    this.logger.setContext(HomeworkQueryService.name);
  }

  /**
   * Find one homework by ID
   */
  async findOne(id: string, currentUserSchoolId?: string): Promise<HomeworkEntity> {
    await this.validationService.validateHomeworkExists(id, currentUserSchoolId);

    const homework = await this.homeworkRepository.findById(id);

    return this.mapToEntity(homework!);
  }

  /**
   * Find all homework with pagination and filtering
   */
  async findAll(
    queryDto: QueryHomeworkDto,
    currentUserSchoolId?: string,
  ): Promise<PaginatedHomeworkEntity> {
    const { page = 1, limit = 10, sortBy, sortOrder, ...filters } = queryDto;
    const dueDateFrom = filters.dueDateFrom ? new Date(filters.dueDateFrom) : undefined;
    const dueDateTo = filters.dueDateTo ? new Date(filters.dueDateTo) : undefined;

    const { data, total } = await this.homeworkRepository.findMany({
      schoolId: currentUserSchoolId,
      subjectId: filters.subjectId,
      classId: filters.classId,
      teacherId: filters.teacherId,
      status: filters.status,
      search: filters.search,
      dueDateFrom,
      dueDateTo,
      page,
      limit,
      sortBy,
      sortOrder,
    });

    return new PaginatedHomeworkEntity(
      data.map((hw) => this.mapToEntity(hw)),
      total,
      page,
      limit,
    );
  }

  /**
   * Find homework for the authenticated teacher
   */
  async findTeacherHomework(
    queryDto: QueryHomeworkDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<PaginatedHomeworkEntity> {
    const teacher = await this.validationService.validateTeacher(
      currentUserId,
      currentUserSchoolId,
    );

    await this.validationService.validateTeacherHomeworkScope(
      currentUserId,
      teacher.schoolId,
      queryDto.classId,
      queryDto.subjectId,
    );

    const {
      page = 1,
      limit = 10,
      sortBy,
      sortOrder,
      teacherId: _ignoredTeacherId,
      ...filters
    } = queryDto;
    void _ignoredTeacherId;
    const dueDateFrom = filters.dueDateFrom ? new Date(filters.dueDateFrom) : undefined;
    const dueDateTo = filters.dueDateTo ? new Date(filters.dueDateTo) : undefined;

    const { data, total } = await this.homeworkRepository.findMany({
      schoolId: teacher.schoolId,
      teacherId: currentUserId,
      subjectId: filters.subjectId,
      classId: filters.classId,
      status: filters.status,
      search: filters.search,
      dueDateFrom,
      dueDateTo,
      page,
      limit,
      sortBy,
      sortOrder,
    });

    return new PaginatedHomeworkEntity(
      data.map((hw) => this.mapToEntity(hw)),
      total,
      page,
      limit,
    );
  }

  /**
   * Find homework by class
   */
  async findByClass(classId: string, currentUserSchoolId?: string): Promise<HomeworkEntity[]> {
    await this.validationService.validateClassExists(classId, currentUserSchoolId);

    const homework = await this.homeworkRepository.findByClass(classId, currentUserSchoolId);

    return homework.map((hw) => this.mapToEntity(hw));
  }

  /**
   * Find a single homework for the authenticated teacher
   */
  async findTeacherHomeworkById(
    id: string,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkEntity> {
    await this.validationService.validateHomeworkOwner(id, currentUserId, currentUserSchoolId);

    const homework = await this.homeworkRepository.findById(id);

    if (!homework) {
      throw new NotFoundException(`Homework with ID ${id} not found`);
    }

    return this.mapToEntity(homework);
  }

  /**
   * Find homework by student
   */
  async findByStudent(
    studentId: string,
    currentUserSchoolId?: string,
    user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    const student = await this.resolveAccessibleStudent(studentId, currentUserSchoolId, user);

    if (!student.classId) {
      return [];
    }

    const homework = await this.homeworkRepository.findByClass(student.classId, student.schoolId);

    return homework.map((hw) => this.mapToEntity(hw));
  }

  /**
   * Get upcoming homework for a student
   */
  async getUpcomingHomework(
    studentId: string,
    currentUserSchoolId?: string,
    user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    const student = await this.resolveAccessibleStudent(studentId, currentUserSchoolId, user);

    if (!student.classId) {
      return [];
    }

    const homework = await this.homeworkRepository.findUpcomingForStudent(
      student.classId,
      studentId,
      student.schoolId,
    );

    return homework.map((hw) => this.mapToEntity(hw));
  }

  /**
   * Get overdue homework for a student
   */
  async getOverdueHomework(
    studentId: string,
    currentUserSchoolId?: string,
    user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    const student = await this.resolveAccessibleStudent(studentId, currentUserSchoolId, user);

    if (!student.classId) {
      return [];
    }

    const homework = await this.homeworkRepository.findOverdueForStudent(
      student.classId,
      studentId,
      student.schoolId,
    );

    return homework.map((hw) => this.mapToEntity(hw));
  }

  /**
   * Get homework statistics
   */
  async getStats(currentUserSchoolId?: string): Promise<HomeworkStatsEntity> {
    const [homeworkStats, submissionStats, completionData] = await Promise.all([
      this.homeworkRepository.getStats(currentUserSchoolId),
      this.submissionRepository.getStats(currentUserSchoolId),
      this.homeworkRepository.findWithStudentCount(currentUserSchoolId),
    ]);

    // Calculate average completion rate
    let totalCompletionRate = 0;
    let homeworkCount = 0;

    for (const hw of completionData) {
      if (hw.studentCount > 0) {
        const completionRate = (hw.submissionCount / hw.studentCount) * 100;
        totalCompletionRate += completionRate;
        homeworkCount++;
      }
    }

    const averageCompletionRate = homeworkCount > 0 ? totalCompletionRate / homeworkCount : 0;

    return new HomeworkStatsEntity({
      totalHomework: homeworkStats.total,
      activeHomework: homeworkStats.active,
      overdueHomework: homeworkStats.overdue,
      completedHomework: homeworkStats.total - homeworkStats.active - homeworkStats.overdue,
      totalSubmissions: submissionStats.total,
      gradedSubmissions: submissionStats.graded,
      pendingGrading: submissionStats.pending,
      lateSubmissions: submissionStats.late,
      averageCompletionRate: Number(averageCompletionRate.toFixed(2)),
    });
  }

  /**
   * Get homework statistics for the authenticated teacher
   */
  async getTeacherStats(
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkStatsEntity> {
    const teacher = await this.validationService.validateTeacher(
      currentUserId,
      currentUserSchoolId,
    );

    const [homeworkStats, submissionStats, completionData] = await Promise.all([
      this.homeworkRepository.getStats(teacher.schoolId, currentUserId),
      this.submissionRepository.getStats(teacher.schoolId, currentUserId),
      this.homeworkRepository.findWithStudentCount(teacher.schoolId, currentUserId),
    ]);

    let totalCompletionRate = 0;
    let homeworkCount = 0;

    for (const hw of completionData) {
      if (hw.studentCount > 0) {
        const completionRate = (hw.submissionCount / hw.studentCount) * 100;
        totalCompletionRate += completionRate;
        homeworkCount++;
      }
    }

    const averageCompletionRate = homeworkCount > 0 ? totalCompletionRate / homeworkCount : 0;

    return new HomeworkStatsEntity({
      totalHomework: homeworkStats.total,
      activeHomework: homeworkStats.active,
      overdueHomework: homeworkStats.overdue,
      completedHomework: homeworkStats.total - homeworkStats.active - homeworkStats.overdue,
      totalSubmissions: submissionStats.total,
      gradedSubmissions: submissionStats.graded,
      pendingGrading: submissionStats.pending,
      lateSubmissions: submissionStats.late,
      averageCompletionRate: Number(averageCompletionRate.toFixed(2)),
    });
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(homework: HomeworkWithRelations): HomeworkEntity {
    return new HomeworkEntity({
      id: homework.id,
      schoolId: homework.schoolId,
      subjectId: homework.subjectId,
      classId: homework.classId,
      teacherId: homework.teacherId,
      title: homework.title,
      titleAr: homework.titleAr,
      description: homework.description,
      attachmentUrl: homework.attachmentUrl,
      dueDate: homework.dueDate,
      totalMarks: homework.totalMarks?.toNumber(),
      createdAt: homework.createdAt,
      updatedAt: homework.updatedAt,
      subjectName: homework.subject?.name || null,
      subjectNameAr: homework.subject?.nameAr || null,
      className: homework.class?.name || null,
      classNameAr: homework.class?.nameAr || null,
      teacherName: homework.teacher?.users?.fullName || null,
      teacherNameAr: homework.teacher?.users?.nameAr || null,
      submissionCount: homework._count?.submissions || 0,
      isOverdue: homework.dueDate < new Date(),
    });
  }

  private async resolveAccessibleStudent(
    studentId: string,
    schoolId?: string,
    user?: AuthUserContext,
  ): Promise<{ id: string; classId: string | null; schoolId: string }> {
    const student = await this.validationService.validateStudentExists(studentId, schoolId);

    if (!schoolId || !user?.sub || !user.roles?.length) {
      return this.resolveCurrentPlacement(studentId, student);
    }

    if (user.roles.includes('Student')) {
      const currentStudent = await this.prisma.students.findFirst({
        where: {
          userId: user.sub,
          schoolId,
          isDeleted: false,
        },
        select: { id: true },
      });

      if (!currentStudent) {
        throw new NotFoundException('Student profile not found for current user');
      }

      if (currentStudent.id !== studentId) {
        throw new ForbiddenException('Students can only access their own homework records');
      }
    }

    if (user.roles.includes('Parent')) {
      const link = await this.prisma.parentStudents.findFirst({
        where: {
          parentId: user.sub,
          studentId,
          OR: [{ schoolId }, { schoolId: null }],
          students: {
            schoolId,
            isDeleted: false,
          },
        },
        select: { id: true },
      });

      if (!link) {
        throw new ForbiddenException('Parents can only access homework for linked children');
      }
    }

    return this.resolveCurrentPlacement(studentId, student);
  }

  private async resolveCurrentPlacement(
    studentId: string,
    student: { classId: string | null; schoolId: string },
  ): Promise<{ id: string; classId: string | null; schoolId: string }> {
    if (!this.currentPlacement) return { id: studentId, ...student };

    const placement = await this.currentPlacement.getForStudent(studentId, student.schoolId);
    return { id: studentId, ...student, classId: placement?.classId ?? null };
  }
}
