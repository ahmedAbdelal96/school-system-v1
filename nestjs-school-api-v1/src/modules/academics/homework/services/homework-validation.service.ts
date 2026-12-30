import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { HomeworkRepository } from '../repositories/homework.repository';
import { HomeworkSubmissionRepository } from '../repositories/homework-submission.repository';
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';

export interface TeacherInfo {
  id: string;
  userId: string;
  schoolId: string;
}

export interface StudentInfo {
  id: string;
  userId: string;
  schoolId: string;
  classId: string | null;
}

export interface HomeworkValidationResult {
  homework: {
    id: string;
    schoolId: string;
    classId: string;
    subjectId: string;
    teacherId: string;
    termId: string | null;
    classSubjectId: string | null;
    componentId: string | null;
    dueDate: Date;
    totalMarks: number | null;
  };
}

export interface SubmissionValidationResult {
  submission: {
    id: string;
    homeworkId: string;
    studentId: string;
    teacherId: string;
    totalMarks: number | null;
  };
}

@Injectable()
export class HomeworkValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly homeworkRepository: HomeworkRepository,
    private readonly submissionRepository: HomeworkSubmissionRepository,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
  ) {}

  /**
   * Validate that the user is a teacher and get teacher info
   */
  async validateTeacher(userId: string, schoolId?: string): Promise<TeacherInfo> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId,
        isDeleted: false,
        ...(schoolId && { schoolId }),
      },
      select: { id: true, userId: true, schoolId: true },
    });

    if (!teacher) {
      throw new ForbiddenException('Only teachers can perform this action');
    }

    return teacher;
  }

  /**
   * Validate that the user is a student and get student info
   */
  async validateStudent(userId: string, schoolId?: string): Promise<StudentInfo> {
    const student = await this.prisma.students.findUnique({
      where: { userId },
      select: { id: true, userId: true, schoolId: true, classId: true },
    });

    if (!student || (schoolId && student.schoolId !== schoolId)) {
      throw new ForbiddenException('Only students can perform this action');
    }

    if (!this.currentPlacement) return student;

    const placement = await this.currentPlacement.getForStudent(student.id, student.schoolId);
    return { ...student, classId: placement?.classId ?? null };
  }

  /**
   * Validate that teacher teaches the specified subject in the specified class
   */
  async validateTeacherAssignment(
    teacherUserId: string,
    classId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<void> {
    if (schoolId) {
      await Promise.all([
        this.validateClassExists(classId, schoolId),
        this.validateSubjectExists(subjectId, schoolId),
      ]);
    }

    const classSubject = await this.prisma.classSubjects.findFirst({
      where: {
        classId,
        subjectId,
        teacherId: teacherUserId,
        ...(schoolId && { schoolId }),
      },
    });

    if (!classSubject) {
      throw new ForbiddenException('You are not assigned to teach this subject in this class');
    }
  }

  /**
   * Validate due date is in the future
   */
  validateDueDate(dueDate: Date | string): Date {
    const parsedDate = new Date(dueDate);

    if (isNaN(parsedDate.getTime())) {
      throw new BadRequestException('Invalid due date format');
    }

    if (parsedDate <= new Date()) {
      throw new BadRequestException('Due date must be in the future');
    }

    return parsedDate;
  }

  /**
   * Validate homework exists and user has access
   */
  async validateHomeworkExists(
    homeworkId: string,
    schoolId?: string,
  ): Promise<HomeworkValidationResult> {
    const homework = await this.homeworkRepository.findByIdSimple(homeworkId);

    if (!homework) {
      throw new NotFoundException(`Homework with ID ${homeworkId} not found`);
    }

    if (schoolId && homework.schoolId !== schoolId) {
      throw new ForbiddenException('Access denied to this homework');
    }

    return {
      homework: {
        id: homework.id,
        schoolId: homework.schoolId,
        classId: homework.classId,
        subjectId: homework.subjectId,
        teacherId: homework.teacherId,
        termId: homework.termId,
        classSubjectId: homework.classSubjectId,
        componentId: homework.componentId,
        dueDate: homework.dueDate,
        totalMarks: homework.totalMarks?.toNumber() ?? null,
      },
    };
  }

  /**
   * Validate that user is the teacher who created the homework
   */
  async validateHomeworkOwner(
    homeworkId: string,
    userId: string,
    schoolId?: string,
  ): Promise<HomeworkValidationResult> {
    const { homework } = await this.validateHomeworkExists(homeworkId, schoolId);

    const teacher = await this.validateTeacher(userId, homework.schoolId);
    if (homework.teacherId !== teacher.id) {
      throw new ForbiddenException(
        'Only the teacher who created this homework can perform this action',
      );
    }

    return { homework };
  }

  /**
   * Validate that the authenticated teacher is assigned to the requested
   * class/subject scope.
   *
   * If classId or subjectId is omitted, the other dimension still determines
   * whether the teacher has access to the filter context.
   */
  async validateTeacherHomeworkScope(
    teacherUserId: string,
    schoolId: string,
    classId?: string,
    subjectId?: string,
  ): Promise<void> {
    await this.validateTeacher(teacherUserId, schoolId);

    if (classId) {
      await this.validateClassExists(classId, schoolId);
    }

    if (subjectId) {
      await this.validateSubjectExists(subjectId, schoolId);
    }

    if (!classId && !subjectId) {
      return;
    }

    const assignment = await this.prisma.classSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        schoolId,
        ...(classId && { classId }),
        ...(subjectId && { subjectId }),
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException('You are not assigned to this class or subject');
    }
  }

  /**
   * Validate student can submit homework
   */
  async validateStudentCanSubmit(
    homeworkId: string,
    studentInfo: StudentInfo,
  ): Promise<{ homework: HomeworkValidationResult['homework']; isLate: boolean }> {
    const { homework } = await this.validateHomeworkExists(homeworkId, studentInfo.schoolId);

    // Check if student is in the class
    if (studentInfo.classId !== homework.classId) {
      throw new ForbiddenException('You are not enrolled in this class');
    }

    // Check if already submitted
    const hasSubmitted = await this.submissionRepository.hasSubmitted(homeworkId, studentInfo.id);

    if (hasSubmitted) {
      throw new ConflictException('You have already submitted this homework');
    }

    const isLate = new Date() > homework.dueDate;

    return { homework, isLate };
  }

  /**
   * Validate submission for grading
   */
  async validateSubmissionForGrading(
    submissionId: string,
    teacherUserId: string,
    schoolId?: string,
  ): Promise<SubmissionValidationResult> {
    const submission = await this.submissionRepository.findById(submissionId);

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (!submission.homework) {
      throw new NotFoundException('Homework for this submission not found');
    }

    if (
      submission.homework.schoolId !== submission.schoolId ||
      (schoolId && submission.schoolId !== schoolId)
    ) {
      throw new NotFoundException('Submission not found');
    }
    const teacher = await this.validateTeacher(teacherUserId, submission.schoolId);
    if (submission.homework.teacherId !== teacher.id) {
      throw new ForbiddenException('Only the assigned teacher can grade this submission');
    }

    return {
      submission: {
        id: submission.id,
        homeworkId: submission.homeworkId,
        studentId: submission.studentId,
        teacherId: submission.homework.teacherId,
        totalMarks: submission.homework.totalMarks?.toNumber() ?? null,
      },
    };
  }

  /**
   * Validate marks are within allowed range
   */
  validateMarks(marksObtained: number, totalMarks: number | null): void {
    const maxMarks = totalMarks ?? 100;

    if (marksObtained < 0) {
      throw new BadRequestException('Marks cannot be negative');
    }

    if (marksObtained > maxMarks) {
      throw new BadRequestException(`Marks cannot exceed ${maxMarks}`);
    }
  }

  /**
   * Validate school access
   */
  validateSchoolAccess(resourceSchoolId: string, userSchoolId?: string): void {
    if (userSchoolId && resourceSchoolId !== userSchoolId) {
      throw new ForbiddenException('Access denied to this resource');
    }
  }

  /**
   * Validate class exists
   */
  async validateClassExists(classId: string, schoolId?: string): Promise<void> {
    const classRecord = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        ...(schoolId && { schoolId }),
      },
    });

    if (!classRecord) {
      throw new NotFoundException(`Class with ID ${classId} not found`);
    }
  }

  /**
   * Validate subject exists
   */
  async validateSubjectExists(subjectId: string, schoolId?: string): Promise<void> {
    const subject = await this.prisma.subjects.findFirst({
      where: {
        id: subjectId,
        ...(schoolId && { schoolId }),
      },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found`);
    }
  }

  /**
   * Validate student exists
   */
  async validateStudentExists(
    studentId: string,
    schoolId?: string,
  ): Promise<{ classId: string | null; schoolId: string }> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        ...(schoolId && { schoolId }),
      },
      select: { classId: true, schoolId: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    if (schoolId && student.schoolId !== schoolId) {
      throw new ForbiddenException('Access denied to this student');
    }

    return student;
  }
}
