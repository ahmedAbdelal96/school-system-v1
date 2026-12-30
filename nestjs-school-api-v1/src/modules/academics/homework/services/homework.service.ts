import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { UploadsService } from '../../../operations/uploads/uploads.service';
import { FileAccessLevel, FileCategory } from '../../../operations/uploads/dto/upload-file.dto';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { HomeworkRepository, HomeworkWithRelations } from '../repositories/homework.repository';
import { HomeworkValidationService } from './homework-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { CreateHomeworkDto, UpdateHomeworkDto } from '../dto';
import { HomeworkEntity } from '../entities';
import { Decimal } from '@prisma/client/runtime/library';
import { CountersService } from '../../../platform/counters/counters.service';
import { GradeFlowService } from '../../assessment/services/grade-flow.service';

@Injectable()
export class HomeworkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly homeworkRepository: HomeworkRepository,
    private readonly validationService: HomeworkValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly countersService: CountersService,
    private readonly uploadsService: UploadsService,
    @Optional() gradeFlow?: GradeFlowService,
  ) {
    this.logger.setContext(HomeworkService.name);
    this.gradeFlow = gradeFlow ?? new GradeFlowService(prisma);
  }

  private readonly gradeFlow: GradeFlowService;

  /**
   * Create a new homework assignment
   */
  async create(
    createHomeworkDto: CreateHomeworkDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkEntity> {
    this.logger.log(`Creating homework: ${createHomeworkDto.title}`, 'create');

    // Validate teacher
    const teacher = await this.validationService.validateTeacher(
      currentUserId,
      currentUserSchoolId,
    );

    // Validate due date
    const dueDate = this.validationService.validateDueDate(createHomeworkDto.dueDate);

    // Validate class and subject exist
    await Promise.all([
      this.validationService.validateClassExists(createHomeworkDto.classId, teacher.schoolId),
      this.validationService.validateSubjectExists(createHomeworkDto.subjectId, teacher.schoolId),
    ]);

    // Validate teacher is assigned to teach this subject/class
    await this.validationService.validateTeacherAssignment(
      currentUserId,
      createHomeworkDto.classId,
      createHomeworkDto.subjectId,
      teacher.schoolId,
    );

    // Assessment link (term/assignment/component) must be coherent.
    await this.gradeFlow.validateComponentLink(teacher.schoolId, {
      componentId: createHomeworkDto.componentId,
      classSubjectId: createHomeworkDto.classSubjectId,
      termId: createHomeworkDto.termId,
      classId: createHomeworkDto.classId,
      subjectId: createHomeworkDto.subjectId,
    });

    // Create homework with transaction
    const homework = await this.prisma.$transaction(async (tx) => {
      const createdHomework = await this.homeworkRepository.create(
        {
          schoolId: teacher.schoolId,
          subjectId: createHomeworkDto.subjectId,
          classId: createHomeworkDto.classId,
          teacherId: teacher.id,
          title: createHomeworkDto.title,
          titleAr: createHomeworkDto.titleAr,
          description: createHomeworkDto.description,
          attachmentUrl: createHomeworkDto.attachmentUrl,
          dueDate,
          totalMarks:
            createHomeworkDto.totalMarks != null ? new Decimal(createHomeworkDto.totalMarks) : null,
          termId: createHomeworkDto.termId ?? null,
          classSubjectId: createHomeworkDto.classSubjectId ?? null,
          componentId: createHomeworkDto.componentId ?? null,
        },
        tx,
      );
      await this.countersService.incrementCounters(
        teacher.schoolId,
        'homework',
        { total: 1 },
        'list',
        tx as any,
      );

      return createdHomework;
    });

    this.logger.log(`Homework created successfully: ${homework.id}`, 'create');

    // Send notification to students in the class (non-blocking)
    this.sendHomeworkAssignedNotification(homework, currentUserId, teacher.schoolId).catch(
      (error) => {
        this.logger.warn(`Failed to send homework notification: ${error.message}`, 'create');
      },
    );

    return this.mapToEntity(homework);
  }

  /**
   * Send homework assigned notification to students and parents
   */
  private async sendHomeworkAssignedNotification(
    homework: HomeworkWithRelations,
    teacherId: string,
    schoolId?: string,
  ): Promise<void> {
    // Fetch teacher and class info
    const [teacher, classInfo, subject] = await Promise.all([
      this.prisma.teachers.findFirst({
        where: {
          userId: teacherId,
          ...(schoolId && { schoolId }),
        },
        include: { users: { select: { fullName: true } } },
      }),
      this.prisma.classes.findUnique({
        where: { id: homework.classId },
        select: { name: true },
      }),
      this.prisma.subjects.findUnique({
        where: { id: homework.subjectId },
        select: { name: true },
      }),
    ]);

    await this.notificationEvents.onHomeworkAssigned({
      homeworkId: homework.id,
      title: homework.title,
      subjectName: subject?.name || 'Subject',
      className: classInfo?.name || 'Class',
      classId: homework.classId,
      dueDate: homework.dueDate,
      teacherName: teacher?.users?.fullName || 'Teacher',
    });
  }

  async attachTeacherFile(
    id: string,
    file: Express.Multer.File,
    user: AuthUserContext,
    schoolId: string,
  ) {
    const { homework } = await this.validationService.validateHomeworkOwner(id, user.sub, schoolId);
    if (!file) throw new BadRequestException('No file provided');
    const upload = await this.uploadsService.uploadFile(
      file,
      {
        category: FileCategory.Document,
        accessLevel: FileAccessLevel.Authorized,
        relatedEntity: 'homeworkAttachment',
        relatedEntityId: id,
        generateThumbnail: false,
        compress: false,
      },
      user.sub,
      schoolId,
    );
    try {
      const result = await this.prisma.homework.updateMany({
        where: { id, schoolId, teacherId: homework.teacherId },
        data: { attachmentUrl: `upload:${upload.id}` },
      });
      if (result.count !== 1) throw new NotFoundException('Homework no longer available');
      return { data: { id: upload.id, name: upload.originalName } };
    } catch (error) {
      await this.uploadsService.remove(upload.id, user, schoolId).catch(() => undefined);
      throw error;
    }
  }

  /**
   * Update homework
   */
  async update(
    id: string,
    updateHomeworkDto: UpdateHomeworkDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkEntity> {
    this.logger.log(`Updating homework ${id}`, 'update');

    // Validate ownership
    const { homework: existingHomework } = await this.validationService.validateHomeworkOwner(
      id,
      currentUserId,
      currentUserSchoolId,
    );

    // Assessment link stays coherent when it changes.
    if (
      updateHomeworkDto.termId !== undefined ||
      updateHomeworkDto.classSubjectId !== undefined ||
      updateHomeworkDto.componentId !== undefined
    ) {
      await this.gradeFlow.validateComponentLink(existingHomework.schoolId, {
        componentId:
          updateHomeworkDto.componentId !== undefined
            ? updateHomeworkDto.componentId
            : existingHomework.componentId,
        classSubjectId:
          updateHomeworkDto.classSubjectId !== undefined
            ? updateHomeworkDto.classSubjectId
            : existingHomework.classSubjectId,
        termId:
          updateHomeworkDto.termId !== undefined
            ? updateHomeworkDto.termId
            : existingHomework.termId,
        classId: existingHomework.classId,
        subjectId: existingHomework.subjectId,
      });
    }

    // Validate due date if provided
    let dueDate: Date | undefined;
    if (updateHomeworkDto.dueDate) {
      dueDate = this.validationService.validateDueDate(updateHomeworkDto.dueDate);
    }

    // Update with transaction
    const homework = await this.prisma.$transaction(async (tx) => {
      return this.homeworkRepository.update(
        id,
        {
          ...(updateHomeworkDto.title && { title: updateHomeworkDto.title }),
          ...(updateHomeworkDto.titleAr !== undefined && { titleAr: updateHomeworkDto.titleAr }),
          ...(updateHomeworkDto.description && { description: updateHomeworkDto.description }),
          ...(updateHomeworkDto.attachmentUrl !== undefined && {
            attachmentUrl: updateHomeworkDto.attachmentUrl,
          }),
          ...(dueDate && { dueDate }),
          ...(updateHomeworkDto.totalMarks !== undefined && {
            totalMarks:
              updateHomeworkDto.totalMarks != null
                ? new Decimal(updateHomeworkDto.totalMarks)
                : null,
          }),
          ...(updateHomeworkDto.termId !== undefined && { termId: updateHomeworkDto.termId }),
          ...(updateHomeworkDto.classSubjectId !== undefined && {
            classSubjectId: updateHomeworkDto.classSubjectId,
          }),
          ...(updateHomeworkDto.componentId !== undefined && {
            componentId: updateHomeworkDto.componentId,
          }),
        },
        tx,
      );
    });

    this.logger.log(`Homework updated successfully: ${homework.id}`, 'update');

    return this.mapToEntity(homework);
  }

  /**
   * Delete homework (hard delete - soft delete not supported in current schema)
   */
  async remove(id: string, currentUserId: string, currentUserSchoolId?: string): Promise<void> {
    this.logger.log(`Deleting homework ${id}`, 'remove');

    // Validate ownership
    await this.validationService.validateHomeworkOwner(id, currentUserId, currentUserSchoolId);
    const homework = await this.homeworkRepository.findById(id);

    await this.prisma.$transaction(async (tx) => {
      await this.homeworkRepository.delete(id, tx);
      if (homework?.schoolId) {
        await this.countersService.incrementCounters(
          homework.schoolId,
          'homework',
          { total: -1 },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Homework deleted successfully: ${id}`, 'remove');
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
}
