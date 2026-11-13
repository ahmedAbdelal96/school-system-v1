import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  CreateGradeDto,
  UpdateGradeDto,
  QueryGradesDto,
  GradeAggregationDto,
  BulkGradesDto,
} from './dto';
import {
  GradeEntity,
  StudentGradeAggregationEntity,
  ClassGradeAggregationEntity,
  GradeStatisticsEntity,
  TranscriptEntity,
  TranscriptSubjectEntity,
  SubjectGradeEntity,
} from './entities';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class GradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(GradesService.name);
  }

  /**
   * Create a new grade with automatic GPA calculation
   * @param createGradeDto - The data for creating the grade
   * @param currentUserId - The ID of the user creating the grade
   * @returns The created grade
   */
  async create(createGradeDto: CreateGradeDto, currentUserId: string): Promise<GradeEntity> {
    this.logger.log(`Creating grade for student ${createGradeDto.studentId}`, 'create');

    // Validate dependencies
    await this.validateGradeDependencies(createGradeDto);

    // Get school ID from student
    const student = await this.prisma.students.findUnique({
      where: { id: createGradeDto.studentId },
      select: { schoolId: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Calculate grade label and GPA if grading scale is provided
    let gradeLabel = createGradeDto.gradeLabel;
    let gradeLabelAr = createGradeDto.gradeLabelAr;
    let gpaValue = createGradeDto.gpaValue;

    if (createGradeDto.gradingScaleId) {
      const gradeInfo = await this.calculateGradeFromScale(
        createGradeDto.score,
        createGradeDto.gradingScaleId,
      );
      gradeLabel = gradeInfo.gradeLabel;
      gradeLabelAr = gradeInfo.gradeLabelAr;
      gpaValue = gradeInfo.gpaValue;
    }

    // Create the grade
    const grade = await this.prisma.grades.create({
      data: {
        studentId: createGradeDto.studentId,
        subjectId: createGradeDto.subjectId,
        classId: createGradeDto.classId,
        examId: createGradeDto.examId,
        academicYearId: createGradeDto.academicYearId,
        teacherId: createGradeDto.teacherId,
        gradingScaleId: createGradeDto.gradingScaleId,
        gradeType: createGradeDto.gradeType,
        gradeTypeAr: createGradeDto.gradeTypeAr,
        score: new Decimal(createGradeDto.score),
        maxScore: new Decimal(createGradeDto.maxScore || 100),
        gradeLabel,
        gradeLabelAr,
        gpaValue: gpaValue ? new Decimal(gpaValue) : null,
        remarks: createGradeDto.remarks,
        remarksAr: createGradeDto.remarksAr,
      },
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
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
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    this.logger.log(`Grade created successfully: ${grade.id}`, 'create');

    return new GradeEntity({
      id: grade.id,
      studentId: grade.studentId,
      subjectId: grade.subjectId,
      classId: grade.classId,
      examId: grade.examId,
      academicYearId: grade.academicYearId,
      teacherId: grade.teacherId,
      gradingScaleId: grade.gradingScaleId,
      gradeType: grade.gradeType,
      gradeTypeAr: grade.gradeTypeAr,
      score: grade.score?.toNumber(),
      maxScore: grade.maxScore?.toNumber(),
      gradeLabel: grade.gradeLabel,
      gradeLabelAr: grade.gradeLabelAr,
      gpaValue: grade.gpaValue?.toNumber(),
      remarks: grade.remarks,
      remarksAr: grade.remarksAr,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    });
  }

  /**
   * @desc Create multiple grades at once
   * @param bulkGradesDto - The data for creating the bulk grades
   * @param currentUserId - The ID of the user creating the bulk grades
   * @returns The created bulk grades
   */
  async createBulk(bulkGradesDto: BulkGradesDto, currentUserId: string): Promise<GradeEntity[]> {
    this.logger.log(`Creating ${bulkGradesDto.grades.length} grades in bulk`, 'createBulk');

    const createdGrades: GradeEntity[] = [];
    const errors: string[] = [];

    for (let i = 0; i < bulkGradesDto.grades.length; i++) {
      try {
        const grade = await this.create(bulkGradesDto.grades[i], currentUserId);
        createdGrades.push(grade);
      } catch (error) {
        errors.push(`Grade ${i + 1}: ${error.message}`);
      }
    }

    if (errors.length > 0) {
      this.logger.warn(
        `Bulk creation completed with ${errors.length} errors: ${errors.join(', ')}`,
        'createBulk',
      );
    }

    return createdGrades;
  }

  /**
   * @desc Get all grades with pagination and filtering
   * @param queryDto - The query parameters
   * @param currentUserSchoolId - The ID of the school
   * @returns The grades
   */
  async findAll(
    queryDto: QueryGradesDto,
    currentUserSchoolId?: string,
  ): Promise<{
    data: GradeEntity[];
    total: number;
    page: number;
    limit: number;
  }> {
    const {
      page = 1,
      limit = 10,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      ...filters
    } = queryDto;

    // Build where clause
    const where: any = {};

    // Filter by school ID (multi-tenancy)
    if (currentUserSchoolId) {
      where.students = { is: { schoolId: currentUserSchoolId } };
    }

    if (filters.studentId) where.studentId = filters.studentId;
    if (filters.subjectId) where.subjectId = filters.subjectId;
    if (filters.classId) where.classId = filters.classId;
    if (filters.examId) where.examId = filters.examId;
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.teacherId) where.teacherId = filters.teacherId;
    if (filters.gradeType) where.gradeType = filters.gradeType;

    // Search
    if (search) {
      where.OR = [
        { gradeType: { contains: search, mode: 'insensitive' } },
        { gradeTypeAr: { contains: search, mode: 'insensitive' } },
        { students: { users: { fullName: { contains: search, mode: 'insensitive' } } } },
        { students: { users: { nameAr: { contains: search, mode: 'insensitive' } } } },
        { subjects: { name: { contains: search, mode: 'insensitive' } } },
        { subjects: { nameAr: { contains: search, mode: 'insensitive' } } },
      ];
    }

    // Count total
    const total = await this.prisma.grades.count({ where });

    // Fetch grades
    const grades = await this.prisma.grades.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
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
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: this.buildOrderByClause(sortBy, sortOrder),
    });

    return {
      data: grades.map(
        (grade) =>
          new GradeEntity({
            id: grade.id,
            studentId: grade.studentId,
            subjectId: grade.subjectId,
            classId: grade.classId,
            examId: grade.examId,
            academicYearId: grade.academicYearId,
            teacherId: grade.teacherId,
            gradingScaleId: grade.gradingScaleId,
            gradeType: grade.gradeType,
            gradeTypeAr: grade.gradeTypeAr,
            score: grade.score?.toNumber(),
            maxScore: grade.maxScore?.toNumber(),
            gradeLabel: grade.gradeLabel,
            gradeLabelAr: grade.gradeLabelAr,
            gpaValue: grade.gpaValue?.toNumber(),
            remarks: grade.remarks,
            remarksAr: grade.remarksAr,
            createdAt: grade.createdAt,
            updatedAt: grade.updatedAt,
          }),
      ),
      total,
      page,
      limit,
    };
  }

  /**
   * @desc Get a single grade by ID
   * @param id - The ID of the grade
   * @param currentUserSchoolId - The ID of the school
   * @returns The grade
   */
  async findOne(id: string, currentUserSchoolId?: string): Promise<GradeEntity> {
    const grade = await this.prisma.grades.findUnique({
      where: { id },
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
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
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    if (!grade) {
      throw new NotFoundException(`Grade with ID ${id} not found`);
    }

    // Check school access
    if (currentUserSchoolId && grade.students?.schoolId !== currentUserSchoolId) {
      throw new ForbiddenException('Access denied to this grade');
    }

    return new GradeEntity({
      id: grade.id,
      studentId: grade.studentId,
      subjectId: grade.subjectId,
      classId: grade.classId,
      examId: grade.examId,
      academicYearId: grade.academicYearId,
      teacherId: grade.teacherId,
      gradingScaleId: grade.gradingScaleId,
      gradeType: grade.gradeType,
      gradeTypeAr: grade.gradeTypeAr,
      score: grade.score?.toNumber(),
      maxScore: grade.maxScore?.toNumber(),
      gradeLabel: grade.gradeLabel,
      gradeLabelAr: grade.gradeLabelAr,
      gpaValue: grade.gpaValue?.toNumber(),
      remarks: grade.remarks,
      remarksAr: grade.remarksAr,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    });
  }

  /**
   * @desc Update an existing grade
   * @param id - The ID of the grade
   * @param updateGradeDto - The data for updating the grade
   * @param currentUserSchoolId - The ID of the school
   * @returns The updated grade
   */
  async update(
    id: string,
    updateGradeDto: UpdateGradeDto,
    currentUserSchoolId?: string,
  ): Promise<GradeEntity> {
    this.logger.log(`Updating grade ${id}`, 'update');

    // Check if grade exists and validate access
    const existingGrade = await this.findOne(id, currentUserSchoolId);

    // Calculate grade label and GPA if grading scale is provided
    let gradeLabel = updateGradeDto.gradeLabel ?? existingGrade.gradeLabel;
    let gradeLabelAr = updateGradeDto.gradeLabelAr ?? existingGrade.gradeLabelAr;
    let gpaValue = updateGradeDto.gpaValue ?? existingGrade.gpaValue;

    if (updateGradeDto.gradingScaleId || existingGrade.gradingScaleId) {
      const gradingScaleId = updateGradeDto.gradingScaleId || existingGrade.gradingScaleId;
      const score = updateGradeDto.score ?? existingGrade.score;
      if (gradingScaleId && score !== null && score !== undefined) {
        const gradeInfo = await this.calculateGradeFromScale(score, gradingScaleId);
        gradeLabel = gradeInfo.gradeLabel;
        gradeLabelAr = gradeInfo.gradeLabelAr;
        gpaValue = gradeInfo.gpaValue;
      }
    }

    // Update the grade
    const grade = await this.prisma.grades.update({
      where: { id },
      data: {
        ...(updateGradeDto.subjectId && { subjectId: updateGradeDto.subjectId }),
        ...(updateGradeDto.classId && { classId: updateGradeDto.classId }),
        ...(updateGradeDto.examId !== undefined && { examId: updateGradeDto.examId }),
        ...(updateGradeDto.academicYearId && { academicYearId: updateGradeDto.academicYearId }),
        ...(updateGradeDto.teacherId && { teacherId: updateGradeDto.teacherId }),
        ...(updateGradeDto.gradingScaleId !== undefined && {
          gradingScaleId: updateGradeDto.gradingScaleId,
        }),
        ...(updateGradeDto.gradeType && { gradeType: updateGradeDto.gradeType }),
        ...(updateGradeDto.gradeTypeAr !== undefined && {
          gradeTypeAr: updateGradeDto.gradeTypeAr,
        }),
        ...(updateGradeDto.score !== undefined && { score: new Decimal(updateGradeDto.score) }),
        ...(updateGradeDto.maxScore !== undefined && {
          maxScore: new Decimal(updateGradeDto.maxScore),
        }),
        ...(gradeLabel !== undefined && { gradeLabel }),
        ...(gradeLabelAr !== undefined && { gradeLabelAr }),
        ...(gpaValue !== undefined && { gpaValue: gpaValue ? new Decimal(gpaValue) : null }),
        ...(updateGradeDto.remarks !== undefined && { remarks: updateGradeDto.remarks }),
        ...(updateGradeDto.remarksAr !== undefined && { remarksAr: updateGradeDto.remarksAr }),
      },
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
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
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    this.logger.log(`Grade updated successfully: ${grade.id}`, 'update');

    return new GradeEntity({
      id: grade.id,
      studentId: grade.studentId,
      subjectId: grade.subjectId,
      classId: grade.classId,
      examId: grade.examId,
      academicYearId: grade.academicYearId,
      teacherId: grade.teacherId,
      gradingScaleId: grade.gradingScaleId,
      gradeType: grade.gradeType,
      gradeTypeAr: grade.gradeTypeAr,
      score: grade.score?.toNumber(),
      maxScore: grade.maxScore?.toNumber(),
      gradeLabel: grade.gradeLabel,
      gradeLabelAr: grade.gradeLabelAr,
      gpaValue: grade.gpaValue?.toNumber(),
      remarks: grade.remarks,
      remarksAr: grade.remarksAr,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    });
  }

  /**
   * @desc Delete a grade
   * @param id - The ID of the grade
   * @param currentUserSchoolId - The ID of the school
   * @returns The deleted grade
   */
  async remove(id: string, currentUserSchoolId?: string): Promise<void> {
    this.logger.log(`Deleting grade ${id}`, 'remove');

    // Check if grade exists and validate access
    await this.findOne(id, currentUserSchoolId);

    await this.prisma.grades.delete({
      where: { id },
    });

    this.logger.log(`Grade deleted successfully: ${id}`, 'remove');
  }

  /**
   * @desc Get student grade aggregation
   * @param aggregationDto - The data for getting the student grade aggregation
   * @param currentUserSchoolId - The ID of the school
   * @returns The student grade aggregation
   */
  async getStudentAggregation(
    aggregationDto: GradeAggregationDto,
    currentUserSchoolId?: string,
  ): Promise<StudentGradeAggregationEntity> {
    if (!aggregationDto.studentId) {
      throw new BadRequestException('Student ID is required for student aggregation');
    }

    this.logger.log(
      `Getting grade aggregation for student ${aggregationDto.studentId}`,
      'getStudentAggregation',
    );

    // Build where clause
    const where: any = { studentId: aggregationDto.studentId };

    if (aggregationDto.academicYearId) {
      where.academicYearId = aggregationDto.academicYearId;
    }
    if (aggregationDto.subjectId) {
      where.subjectId = aggregationDto.subjectId;
    }
    if (aggregationDto.gradeType) {
      where.gradeType = aggregationDto.gradeType;
    }

    // Verify school access
    if (currentUserSchoolId) {
      where.students = { is: { schoolId: currentUserSchoolId } };
    }

    // Get all grades for the student
    const grades = await this.prisma.grades.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    if (grades.length === 0) {
      throw new NotFoundException('No grades found for this student');
    }

    // Group grades by subject
    const subjectMap = new Map<string, any[]>();
    grades.forEach((grade) => {
      if (grade.subjectId) {
        if (!subjectMap.has(grade.subjectId)) {
          subjectMap.set(grade.subjectId, []);
        }
        subjectMap.get(grade.subjectId)!.push(grade);
      }
    });

    // Calculate subject-wise statistics
    const subjectGrades: SubjectGradeEntity[] = [];
    let totalScore = 0;
    let maxPossibleScore = 0;

    for (const [subjectId, subjectGradesList] of subjectMap) {
      const subject = subjectGradesList[0].subjects;
      const avgScore =
        subjectGradesList.reduce((sum, g) => sum + (g.score?.toNumber() || 0), 0) /
        subjectGradesList.length;
      const avgGPA =
        subjectGradesList.reduce((sum, g) => sum + (g.gpaValue?.toNumber() || 0), 0) /
        subjectGradesList.length;

      // Get the latest grade label and GPA for this subject
      const latestGrade = subjectGradesList.sort(
        (a, b) => b.createdAt!.getTime() - a.createdAt!.getTime(),
      )[0];

      subjectGrades.push({
        subjectId,
        subjectName: subject?.name || 'N/A',
        subjectNameAr: subject?.nameAr || undefined,
        totalGrades: subjectGradesList.length,
        averageScore: Number(avgScore.toFixed(2)),
        averageGPA: Number(avgGPA.toFixed(2)),
        latestGrade: latestGrade.gradeLabel || undefined,
      });

      // Add to overall totals
      totalScore += avgScore * subjectGradesList.length;
      maxPossibleScore += 100 * subjectGradesList.length;
    }

    const overallAverage = totalScore / grades.length;
    const overallGPA =
      subjectGrades.reduce((sum, sg) => sum + sg.averageGPA, 0) / subjectGrades.length;

    const student = grades[0].students;

    return {
      studentId: aggregationDto.studentId,
      studentName: student?.users?.fullName || 'N/A',
      studentNameAr: student?.users?.nameAr || undefined,
      totalGrades: grades.length,
      overallAverage: Number(overallAverage.toFixed(2)),
      overallGPA: Number(overallGPA.toFixed(2)),
      subjectGrades,
      academicYearId: aggregationDto.academicYearId,
      classId: aggregationDto.classId,
    };
  }

  /**
   * @desc Get class grade aggregation
   * @param aggregationDto - The data for getting the class grade aggregation
   * @param currentUserSchoolId - The ID of the school
   * @returns The class grade aggregation
   */
  async getClassAggregation(
    aggregationDto: GradeAggregationDto,
    currentUserSchoolId?: string,
  ): Promise<ClassGradeAggregationEntity> {
    if (!aggregationDto.classId) {
      throw new BadRequestException('Class ID is required for class aggregation');
    }

    this.logger.log(
      `Getting grade aggregation for class ${aggregationDto.classId}`,
      'getClassAggregation',
    );

    // Build where clause
    const where: any = { classId: aggregationDto.classId };

    if (aggregationDto.academicYearId) {
      where.academicYearId = aggregationDto.academicYearId;
    }
    if (aggregationDto.subjectId) {
      where.subjectId = aggregationDto.subjectId;
    }
    if (aggregationDto.gradeType) {
      where.gradeType = aggregationDto.gradeType;
    }

    // Verify school access
    if (currentUserSchoolId) {
      where.students = { is: { schoolId: currentUserSchoolId } };
    }

    // Get all grades for the class
    const grades = await this.prisma.grades.findMany({
      where,
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    if (grades.length === 0) {
      throw new NotFoundException('No grades found for this class');
    }

    // Calculate statistics
    const uniqueStudents = new Set(grades.map((g) => g.studentId));
    const totalStudents = uniqueStudents.size;

    const scores = grades.map((g) => g.score?.toNumber() || 0);
    const classAverage = scores.reduce((a, b) => a + b, 0) / scores.length;
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);

    const gradesWithGPA = grades.filter((g) => g.gpaValue !== null);
    const gpas = gradesWithGPA.map((g) => g.gpaValue?.toNumber() || 0);
    const classAverageGPA = gpas.length > 0 ? gpas.reduce((a, b) => a + b, 0) / gpas.length : 0;

    // Calculate performance distribution
    const studentGPAs = new Map<string, number[]>();
    gradesWithGPA.forEach((grade) => {
      if (grade.studentId && !studentGPAs.has(grade.studentId)) {
        studentGPAs.set(grade.studentId, []);
      }
      const gpas = grade.studentId ? studentGPAs.get(grade.studentId) : undefined;
      if (gpas && grade.gpaValue) {
        gpas.push(grade.gpaValue.toNumber());
      }
    });

    let highPerformers = 0;
    let lowPerformers = 0;

    studentGPAs.forEach((gpas) => {
      const avgGPA = gpas.reduce((a, b) => a + b, 0) / gpas.length;
      if (avgGPA >= 3.5) highPerformers++;
      if (avgGPA < 2.0) lowPerformers++;
    });

    const classInfo = grades[0].classes;

    return {
      classId: aggregationDto.classId,
      className: classInfo?.name || 'N/A',
      classNameAr: classInfo?.nameAr || undefined,
      totalStudents,
      totalGrades: grades.length,
      classAverage: Number(classAverage.toFixed(2)),
      classGPA: Number(classAverageGPA.toFixed(2)),
      highPerformers,
      lowPerformers,
      academicYearId: aggregationDto.academicYearId,
      subjectId: aggregationDto.subjectId,
    };
  }

  /**
   * @desc Get overall grade statistics
   * @param aggregationDto - The data for getting the overall grade statistics
   * @param currentUserSchoolId - The ID of the school
   * @returns The overall grade statistics
   */
  async getStatistics(
    aggregationDto: GradeAggregationDto,
    currentUserSchoolId?: string,
  ): Promise<GradeStatisticsEntity> {
    this.logger.log('Getting overall grade statistics', 'getStatistics');

    // Build where clause
    const where: any = {};

    if (currentUserSchoolId) {
      where.students = { is: { schoolId: currentUserSchoolId } };
    }

    if (aggregationDto.academicYearId) {
      where.academicYearId = aggregationDto.academicYearId;
    }
    if (aggregationDto.classId) {
      where.classId = aggregationDto.classId;
    }
    if (aggregationDto.subjectId) {
      where.subjectId = aggregationDto.subjectId;
    }
    if (aggregationDto.gradeType) {
      where.gradeType = aggregationDto.gradeType;
    }

    // Get all grades
    const grades = await this.prisma.grades.findMany({
      where,
    });

    const totalGrades = grades.length;
    const scores = grades.map((g) => g.score?.toNumber() || 0);
    const averageScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

    const gradesWithGPA = grades.filter((g) => g.gpaValue !== null);
    const gpas = gradesWithGPA.map((g) => g.gpaValue?.toNumber() || 0);
    const averageGPA = gpas.length > 0 ? gpas.reduce((a, b) => a + b, 0) / gpas.length : 0;

    // Grade distribution
    const gradeDistribution: Record<string, number> = {};
    grades.forEach((grade) => {
      if (grade.gradeLabel) {
        gradeDistribution[grade.gradeLabel] = (gradeDistribution[grade.gradeLabel] || 0) + 1;
      }
    });

    return {
      totalGrades,
      averageScore: Number(averageScore.toFixed(2)),
      averageGPA: Number(averageGPA.toFixed(2)),
      gradeDistribution,
      academicYearId: aggregationDto.academicYearId,
      classId: aggregationDto.classId,
      subjectId: aggregationDto.subjectId,
    };
  }

  /**
   * @desc Generate a student transcript
   * @param studentId - The ID of the student
   * @param academicYearId - The ID of the academic year
   * @param currentUserSchoolId - The ID of the school
   * @returns The student transcript
   */
  async generateTranscript(
    studentId: string,
    academicYearId: string,
    currentUserSchoolId?: string,
  ): Promise<TranscriptEntity> {
    this.logger.log(`Generating transcript for student ${studentId}`, 'generateTranscript');

    // Get student information
    const student = await this.prisma.students.findUnique({
      where: { id: studentId },
      include: {
        users: true,
        schools: true,
        gradeLevels: true,
        classes: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Check school access
    if (currentUserSchoolId && student.schoolId !== currentUserSchoolId) {
      throw new ForbiddenException('Access denied to this student');
    }

    // Get academic year information
    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id: academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Get all grades for the student in this academic year
    const grades = await this.prisma.grades.findMany({
      where: {
        studentId,
        academicYearId,
      },
      include: {
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    // Group grades by subject
    const subjectMap = new Map<string, any[]>();
    grades.forEach((grade) => {
      if (grade.subjectId) {
        if (!subjectMap.has(grade.subjectId)) {
          subjectMap.set(grade.subjectId, []);
        }
        subjectMap.get(grade.subjectId)!.push(grade);
      }
    });

    // Calculate subject-wise statistics
    const subjects: TranscriptSubjectEntity[] = [];
    let totalScore = 0;
    let maxPossibleScore = 0;

    for (const [subjectId, subjectGradesList] of subjectMap) {
      const subject = subjectGradesList[0].subjects;

      const gradesBreakdown = subjectGradesList.map((g) => ({
        gradeType: g.gradeType || 'N/A',
        score: g.score?.toNumber() || 0,
        maxScore: g.maxScore?.toNumber() || 100,
        gradeLabel: g.gradeLabel || undefined,
        gpaValue: g.gpaValue?.toNumber() || undefined,
      }));

      const subjectTotal = subjectGradesList.reduce(
        (sum, g) => sum + (g.score?.toNumber() || 0),
        0,
      );
      const subjectMaxTotal = subjectGradesList.reduce(
        (sum, g) => sum + (g.maxScore?.toNumber() || 100),
        0,
      );
      const percentage = (subjectTotal / subjectMaxTotal) * 100;
      const averageGPA =
        subjectGradesList.reduce((sum, g) => sum + (g.gpaValue?.toNumber() || 0), 0) /
        subjectGradesList.length;

      subjects.push({
        subjectId,
        subjectName: subject?.name || 'N/A',
        subjectNameAr: subject?.nameAr || undefined,
        grades: gradesBreakdown,
        totalScore: Number(subjectTotal.toFixed(2)),
        maxPossibleScore: Number(subjectMaxTotal.toFixed(2)),
        percentage: Number(percentage.toFixed(2)),
        averageGPA: Number(averageGPA.toFixed(2)),
      });

      totalScore += subjectTotal;
      maxPossibleScore += subjectMaxTotal;
    }

    // Calculate overall statistics
    const overallPercentage = (totalScore / maxPossibleScore) * 100;
    const subjectGPAs = subjects.filter((s) => s.averageGPA > 0).map((s) => s.averageGPA);
    const overallGPA =
      subjectGPAs.length > 0 ? subjectGPAs.reduce((a, b) => a + b, 0) / subjectGPAs.length : 0;

    return {
      studentId,
      studentName: student.users?.fullName || 'N/A',
      studentNameAr: student.users?.nameAr || undefined,
      schoolName: student.schools?.name || 'N/A',
      schoolNameAr: student.schools?.nameAr || undefined,
      academicYear: `${academicYear.startDate.getFullYear()}/${academicYear.endDate.getFullYear()}`,
      className: student.classes?.name || 'N/A',
      classNameAr: student.classes?.nameAr || undefined,
      gradeLevelName: student.gradeLevels?.name || 'N/A',
      gradeLevelNameAr: student.gradeLevels?.nameAr || undefined,
      overallGPA: Number(overallGPA.toFixed(2)),
      overallPercentage: Number(overallPercentage.toFixed(2)),
      totalScore: Number(totalScore.toFixed(2)),
      maxPossibleScore: Number(maxPossibleScore.toFixed(2)),
      subjects,
      generatedAt: new Date(),
      remarks: overallPercentage >= 85 ? 'Excellent Performance' : undefined,
      remarksAr: overallPercentage >= 85 ? 'أداء ممتاز' : undefined,
    };
  }

  // ==================== Private Helper Methods ====================

  /**
   * @desc Validate all dependencies for a grade
   * @param dto - The data for validating the grade dependencies
   * @returns The validated grade dependencies
   */
  private async validateGradeDependencies(dto: CreateGradeDto): Promise<void> {
    // Validate student
    const student = await this.prisma.students.findUnique({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student with ID ${dto.studentId} not found`);
    }

    // Validate subject
    const subject = await this.prisma.subjects.findUnique({
      where: { id: dto.subjectId },
    });
    if (!subject) {
      throw new NotFoundException(`Subject with ID ${dto.subjectId} not found`);
    }

    // Validate class
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: dto.classId },
    });
    if (!classEntity) {
      throw new NotFoundException(`Class with ID ${dto.classId} not found`);
    }

    // Validate exam if provided
    if (dto.examId) {
      const exam = await this.prisma.exams.findUnique({
        where: { id: dto.examId },
      });
      if (!exam) {
        throw new NotFoundException(`Exam with ID ${dto.examId} not found`);
      }
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException(`Academic Year with ID ${dto.academicYearId} not found`);
    }

    // Validate teacher
    const teacher = await this.prisma.teachers.findUnique({
      where: { id: dto.teacherId },
    });
    if (!teacher) {
      throw new NotFoundException(`Teacher with ID ${dto.teacherId} not found`);
    }

    // Validate grading scale if provided
    if (dto.gradingScaleId) {
      const gradingScale = await this.prisma.gradingScales.findUnique({
        where: { id: dto.gradingScaleId },
      });
      if (!gradingScale) {
        throw new NotFoundException(`Grading Scale with ID ${dto.gradingScaleId} not found`);
      }
    }

    // Validate score range
    const maxScore = dto.maxScore || 100;
    if (dto.score < 0 || dto.score > maxScore) {
      throw new BadRequestException(`Score must be between 0 and ${maxScore}`);
    }
  }

  /**
   * @desc Calculate grade label and GPA from grading scale
   * @param score - The score to calculate the grade label and GPA from
   * @param gradingScaleId - The ID of the grading scale
   * @returns The grade label and GPA
   */
  private async calculateGradeFromScale(
    score: number,
    gradingScaleId: string,
  ): Promise<{ gradeLabel: string; gradeLabelAr: string; gpaValue: number }> {
    const gradingScale = await this.prisma.gradingScales.findUnique({
      where: { id: gradingScaleId },
      include: {
        gradingScaleItems: true,
      },
    });

    if (!gradingScale || gradingScale.gradingScaleItems.length === 0) {
      throw new BadRequestException('Invalid grading scale');
    }

    // Find the appropriate grade item
    const gradeItem = gradingScale.gradingScaleItems.find(
      (item) => score >= item.minScore.toNumber() && score <= item.maxScore.toNumber(),
    );

    if (!gradeItem) {
      throw new BadRequestException('Score does not fit any grade range in the scale');
    }

    return {
      gradeLabel: gradeItem.grade,
      gradeLabelAr: gradeItem.gradeAr || gradeItem.grade,
      gpaValue: gradeItem.gpaValue?.toNumber() || 0,
    };
  }

  /**
   * @desc Build order by clause for queries
   * @param sortBy - The field to sort by
   * @param sortOrder - The order to sort by
   * @returns The order by clause
   */
  private buildOrderByClause(sortBy: string, sortOrder: 'asc' | 'desc'): any {
    const orderByMap: any = {
      createdAt: { createdAt: sortOrder },
      score: { score: sortOrder },
      gradeType: { gradeType: sortOrder },
      studentName: { students: { users: { fullName: sortOrder } } },
    };

    return orderByMap[sortBy] || { createdAt: sortOrder };
  }
}
