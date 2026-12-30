import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ExamRepository } from '../repositories/exam.repository';
import { ExamResultRepository } from '../repositories/exam-result.repository';

export interface ExamValidationResult {
  exam: {
    id: string;
    schoolId: string;
    subjectId: string;
    classId: string;
    academicYearId: string;
    totalMarks: number;
    passingMarks: number;
    examType: string;
    gradingScaleId?: string | null;
    termId?: string | null;
    classSubjectId?: string | null;
    componentId?: string | null;
  };
}

export interface StudentInfo {
  id: string;
  userId: string;
  schoolId: string;
  classId: string | null;
}

export interface GradeCalculationResult {
  grade: string;
  gradeAr?: string;
  gpaValue?: number;
  passing: boolean;
}

@Injectable()
export class ExamValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly examRepository: ExamRepository,
    private readonly resultRepository: ExamResultRepository,
  ) {}

  /**
   * Validate that exam exists and user has access
   */
  async validateExamExists(examId: string, schoolId?: string): Promise<ExamValidationResult> {
    const exam = await this.prisma.exams.findUnique({
      where: { id: examId },
      include: {
        gradingScales: {
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(`Exam with ID ${examId} not found`);
    }

    if (schoolId && exam.schoolId !== schoolId) {
      throw new ForbiddenException('Access denied to this exam');
    }

    // Get first grading scale if exists
    const gradingScaleId = exam.gradingScales?.[0]?.id || null;

    return {
      exam: {
        id: exam.id,
        schoolId: exam.schoolId,
        subjectId: exam.subjectId,
        classId: exam.classId,
        academicYearId: exam.academicYearId,
        totalMarks: exam.totalMarks ? Number(exam.totalMarks) : 0,
        passingMarks: exam.passingMarks ? Number(exam.passingMarks) : 0,
        examType: exam.type,
        gradingScaleId,
        termId: exam.termId,
        classSubjectId: exam.classSubjectId,
        componentId: exam.componentId,
      },
    };
  }

  /**
   * Validate that the authenticated teacher has a teacher record in this school.
   */
  async validateTeacherRecord(teacherUserId: string, schoolId?: string): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherUserId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher record not found for current user in this school');
    }
  }

  /**
   * Validate that a teacher owns a specific class/subject pair in this school.
   */
  async validateTeacherOwnsClassSubjectPair(
    teacherUserId: string,
    classId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<void> {
    await this.validateTeacherRecord(teacherUserId, schoolId);

    const classRecord = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!classRecord) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    const subjectRecord = await this.prisma.subjects.findFirst({
      where: {
        id: subjectId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!subjectRecord) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }

    const pair = await this.prisma.classSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        classId,
        subjectId,
        ...(schoolId && { schoolId }),
      },
      select: { id: true },
    });

    if (!pair) {
      throw new ForbiddenException('Access denied: class/subject is not assigned to this teacher');
    }
  }

  /**
   * Validate that the teacher may query exams within the provided scope.
   */
  async validateTeacherExamQueryScope(
    teacherUserId: string,
    scope: { classId?: string; subjectId?: string },
    schoolId?: string,
  ): Promise<void> {
    if (!scope.classId && !scope.subjectId) {
      return;
    }

    await this.validateTeacherRecord(teacherUserId, schoolId);

    const where: any = {
      teacherId: teacherUserId,
      ...(schoolId && { schoolId }),
    };

    if (scope.classId) {
      const classRecord = await this.prisma.classes.findFirst({
        where: {
          id: scope.classId,
          ...(schoolId && { schoolId }),
          isDeleted: false,
        },
        select: { id: true },
      });

      if (!classRecord) {
        throw new NotFoundException(`Class with ID "${scope.classId}" not found`);
      }

      where.classId = scope.classId;
    }

    if (scope.subjectId) {
      const subjectRecord = await this.prisma.subjects.findFirst({
        where: {
          id: scope.subjectId,
          ...(schoolId && { schoolId }),
          isDeleted: false,
        },
        select: { id: true },
      });

      if (!subjectRecord) {
        throw new NotFoundException(`Subject with ID "${scope.subjectId}" not found`);
      }

      where.subjectId = scope.subjectId;
    }

    const assignment = await this.prisma.classSubjects.findFirst({
      where,
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException('Access denied: class/subject is not assigned to this teacher');
    }
  }

  /**
   * Validate that the teacher owns the exam scope being accessed.
   */
  async validateTeacherExamOwnership(
    teacherUserId: string,
    examId: string,
    schoolId?: string,
  ): Promise<ExamValidationResult['exam']> {
    await this.validateTeacherRecord(teacherUserId, schoolId);

    const exam = await this.prisma.exams.findFirst({
      where: {
        id: examId,
        ...(schoolId && { schoolId }),
      },
      include: {
        gradingScales: {
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(`Exam with ID ${examId} not found`);
    }

    const assignment = await this.prisma.classSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        classId: exam.classId,
        subjectId: exam.subjectId,
        ...(schoolId && { schoolId }),
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException('Access denied: exam is not assigned to this teacher');
    }

    return {
      id: exam.id,
      schoolId: exam.schoolId,
      subjectId: exam.subjectId,
      classId: exam.classId,
      academicYearId: exam.academicYearId,
      totalMarks: exam.totalMarks ? Number(exam.totalMarks) : 0,
      passingMarks: exam.passingMarks ? Number(exam.passingMarks) : 0,
      examType: exam.type,
      gradingScaleId: exam.gradingScales?.[0]?.id || null,
    };
  }

  /**
   * Validate passing marks <= total marks
   */
  validateMarks(passingMarks: number, totalMarks: number): void {
    if (passingMarks > totalMarks) {
      throw new BadRequestException('Passing marks cannot exceed total marks');
    }
  }

  /**
   * Validate score is within range
   */
  validateScore(score: number, totalMarks: number): void {
    if (score < 0) {
      throw new BadRequestException('Score cannot be negative');
    }
    if (score > totalMarks) {
      throw new BadRequestException(`Score cannot exceed total marks (${totalMarks})`);
    }
  }

  /**
   * Validate subject exists and belongs to school
   */
  async validateSubjectExists(subjectId: string, schoolId: string): Promise<void> {
    const subject = await this.prisma.subjects.findFirst({
      where: {
        id: subjectId,
        schoolId,
        deletedAt: null,
      },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found in this school`);
    }
  }

  /**
   * Validate class exists and belongs to school
   */
  async validateClassExists(classId: string, schoolId: string): Promise<void> {
    const classRecord = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        schoolId,
        deletedAt: null,
      },
    });

    if (!classRecord) {
      throw new NotFoundException(`Class with ID ${classId} not found in this school`);
    }
  }

  /**
   * Validate grading scale exists and belongs to school
   */
  async validateGradingScaleExists(gradingScaleId: string, schoolId: string): Promise<void> {
    const gradingScale = await this.prisma.gradingScales.findFirst({
      where: {
        id: gradingScaleId,
        schoolId,
      },
    });

    if (!gradingScale) {
      throw new NotFoundException(
        `Grading scale with ID ${gradingScaleId} not found in this school`,
      );
    }
  }

  /**
   * Validate student exists and belongs to class
   */
  async validateStudentInClass(
    studentId: string,
    classId: string,
    schoolId: string,
  ): Promise<StudentInfo> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        classId,
        schoolId,
        deletedAt: null,
      },
      select: {
        id: true,
        userId: true,
        schoolId: true,
        classId: true,
      },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found in class ${classId}`);
    }

    return {
      id: student.id,
      userId: student.userId,
      schoolId: student.schoolId,
      classId: student.classId,
    };
  }

  /**
   * Validate student exists
   */
  async validateStudentExists(
    studentId: string,
    schoolId?: string,
  ): Promise<{ classId: string | null }> {
    const where: any = {
      id: studentId,
      deletedAt: null,
    };
    if (schoolId) where.schoolId = schoolId;

    const student = await this.prisma.students.findFirst({
      where,
      select: { classId: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    return { classId: student.classId };
  }

  /**
   * Get current active academic year
   */
  async getCurrentAcademicYear(schoolId: string): Promise<string> {
    const currentYear = await this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
      },
      orderBy: { startDate: 'desc' },
    });

    if (!currentYear) {
      throw new BadRequestException(
        'No active academic year found. Please provide academicYearId.',
      );
    }

    return currentYear.id;
  }

  /**
   * Validate exam can be deleted (no results)
   */
  async validateExamCanBeDeleted(examId: string): Promise<void> {
    const resultsCount = await this.resultRepository.countByExam(examId);

    if (resultsCount > 0) {
      throw new BadRequestException(
        `Cannot delete exam with recorded results. Please delete ${resultsCount} result(s) first.`,
      );
    }
  }

  /**
   * Calculate grade using grading scale
   */
  async calculateGrade(
    gradingScaleId: string,
    percentage: number,
  ): Promise<GradeCalculationResult> {
    const scale = await this.prisma.gradingScales.findUnique({
      where: { id: gradingScaleId },
      include: {
        gradingScaleItems: {
          orderBy: { minScore: 'desc' },
        },
      },
    });

    if (!scale) {
      throw new NotFoundException(`Grading scale with ID ${gradingScaleId} not found`);
    }

    // Find matching grade
    const matchingGrade = scale.gradingScaleItems.find((grade) => {
      const min = grade.minScore ? Number(grade.minScore) : 0;
      const max = grade.maxScore ? Number(grade.maxScore) : 100;
      return percentage >= min && percentage <= max;
    });

    if (!matchingGrade) {
      throw new BadRequestException(
        `No grade found for score ${percentage}% in grading scale "${scale.name}"`,
      );
    }

    return {
      grade: matchingGrade.grade || '',
      gradeAr: matchingGrade.gradeAr || undefined,
      gpaValue: matchingGrade.gpaValue ? Number(matchingGrade.gpaValue) : undefined,
      passing: matchingGrade.passingGrade || false,
    };
  }

  /**
   * Validate school access
   */
  validateSchoolAccess(resourceSchoolId: string, userSchoolId?: string): void {
    if (userSchoolId && resourceSchoolId !== userSchoolId) {
      throw new ForbiddenException('Access denied to this resource');
    }
  }
}
