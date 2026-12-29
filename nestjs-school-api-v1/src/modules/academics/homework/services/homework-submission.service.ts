import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  HomeworkSubmissionRepository,
  SubmissionWithRelations,
} from '../repositories/homework-submission.repository';
import { HomeworkValidationService } from './homework-validation.service';
import { SubmitHomeworkDto, QuerySubmissionDto } from '../dto';
import { HomeworkSubmissionEntity, PaginatedSubmissionEntity } from '../entities';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';

@Injectable()
export class HomeworkSubmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly submissionRepository: HomeworkSubmissionRepository,
    private readonly validationService: HomeworkValidationService,
  ) {
    this.logger.setContext(HomeworkSubmissionService.name);
  }

  /**
   * Submit homework (student only)
   */
  async submit(
    homeworkId: string,
    submitDto: SubmitHomeworkDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    this.logger.log(`Student ${currentUserId} submitting homework ${homeworkId}`, 'submit');

    if (!submitDto.submittedText?.trim() && !submitDto.submissionUrl?.trim() && !submitDto.submissionUploadId) {
      throw new BadRequestException('An answer or submission URL is required');
    }

    // Validate student
    const student = await this.validationService.validateStudent(
      currentUserId,
      currentUserSchoolId,
    );

    // Validate can submit
    const { isLate } = await this.validationService.validateStudentCanSubmit(homeworkId, student);

    if (submitDto.submissionUploadId && submitDto.submissionUrl?.trim()) {
      throw new BadRequestException('Choose an uploaded file or an external link');
    }
    if (submitDto.submissionUploadId) {
      const upload = await this.prisma.uploads.findFirst({
        where: { id: submitDto.submissionUploadId, schoolId: student.schoolId, uploadedBy: currentUserId, isDeleted: false, relatedEntity: 'homework', relatedEntityId: homeworkId, accessLevel: 'Authorized' },
        select: { id: true },
      });
      if (!upload) throw new ForbiddenException('Answer file is not available');
    }

    // Create submission with transaction
    const submission = await this.prisma.$transaction(async (tx) => {
      return this.submissionRepository.create(
        {
          schoolId: student.schoolId,
          homeworkId,
          studentId: student.id,
          submissionUrl: submitDto.submissionUploadId ? `upload:${submitDto.submissionUploadId}` : submitDto.submissionUrl,
          submittedText: submitDto.submittedText,
          isLate,
        },
        tx,
      );
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already submitted this homework');
      }
      throw error;
    });

    this.logger.log(
      `Homework submitted successfully: ${submission.id}${isLate ? ' (late)' : ''}`,
      'submit',
    );

    return this.mapToEntity(submission);
  }

  /**
   * Get all submissions for a homework (teacher only)
   */
  async getByHomework(
    homeworkId: string,
    queryDto: QuerySubmissionDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<PaginatedSubmissionEntity> {
    // Validate homework owner
    await this.validationService.validateHomeworkOwner(
      homeworkId,
      currentUserId,
      currentUserSchoolId,
    );

    const { page = 1, limit = 50, isGraded } = queryDto;

    const { data, total } = await this.submissionRepository.findByHomework(homeworkId, {
      isGraded,
      page,
      limit,
    });

    return new PaginatedSubmissionEntity(
      data.map((sub) => this.mapToEntity(sub)),
      total,
      page,
      limit,
    );
  }

  /**
   * Get submissions by student
   */
  async getByStudent(
    studentId: string,
    currentUserSchoolId?: string,
    user?: AuthUserContext,
  ): Promise<HomeworkSubmissionEntity[]> {
    await this.assertStudentSubmissionAccess(studentId, currentUserSchoolId, user);

    const submissions = await this.submissionRepository.findByStudent(
      studentId,
      currentUserSchoolId,
    );

    return submissions.map((sub) => this.mapToEntity(sub));
  }

  /**
   * Get ungraded submissions for a teacher
   */
  async getUngraded(
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkSubmissionEntity[]> {
    const teacher = await this.validationService.validateTeacher(currentUserId, currentUserSchoolId);
    const submissions = await this.submissionRepository.findUngradedByTeacher(
      teacher.id,
      teacher.schoolId,
    );

    return submissions.map((sub) => this.mapToEntity(sub));
  }

  /**
   * Get submission by ID
   */
  async findOne(submissionId: string): Promise<HomeworkSubmissionEntity> {
    const submission = await this.submissionRepository.findById(submissionId);

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    return this.mapToEntity(submission);
  }

  async findOneForStudent(
    submissionId: string,
    currentUserId: string,
    currentUserSchoolId: string,
  ): Promise<HomeworkSubmissionEntity> {
    const student = await this.validationService.validateStudent(
      currentUserId,
      currentUserSchoolId,
    );
    const submission = await this.submissionRepository.findById(submissionId);

    if (
      !submission ||
      submission.schoolId !== currentUserSchoolId ||
      submission.studentId !== student.id
    ) {
      throw new NotFoundException('Submission not found');
    }

    return this.mapToEntity(submission);
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(submission: SubmissionWithRelations): HomeworkSubmissionEntity {
    return new HomeworkSubmissionEntity({
      id: submission.id,
      schoolId: submission.schoolId,
      homeworkId: submission.homeworkId,
      studentId: submission.studentId,
      submissionUrl: submission.submissionUrl,
      submittedText: submission.submittedText,
      submittedAt: submission.submittedAt,
      marksObtained: submission.marksObtained?.toNumber(),
      feedback: submission.feedback,
      gradedBy: submission.gradedBy,
      gradedAt: submission.gradedAt,
      isLate: submission.isLate,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      studentName: submission.student?.users?.fullName || undefined,
      studentNameAr: submission.student?.users?.nameAr || undefined,
      studentCode: submission.student?.studentCode || undefined,
      graderName: submission.grader?.fullName || undefined,
      homeworkTitle: submission.homework?.title || undefined,
    });
  }

  private async assertStudentSubmissionAccess(
    studentId: string,
    schoolId?: string,
    user?: AuthUserContext,
  ): Promise<void> {
    await this.validationService.validateStudentExists(studentId, schoolId);

    if (!schoolId || !user?.sub || !user.roles?.length) {
      return;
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
        throw new ForbiddenException('Students can only access their own homework submissions');
      }

      return;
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
        throw new ForbiddenException('Parents can only access submissions for linked children');
      }
    }
  }
}
