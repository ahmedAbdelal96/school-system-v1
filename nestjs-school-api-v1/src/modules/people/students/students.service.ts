import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { UpdateStudentDto, QueryStudentsDto } from './dto';
import {
  BulkDeleteStudentsDto,
  BulkDeleteStudentsResponseDto,
} from './dto/bulk-delete-students.dto';
import { BulkUpdateStatusDto, BulkUpdateStatusResponseDto } from './dto/bulk-update-status.dto';
import { BulkPromoteDto, BulkPromoteResponseDto } from './dto/bulk-promote.dto';
import { StudentStatisticsDto, DashboardStatisticsDto } from './dto/student-statistics.dto';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import { StudentEntity } from './entities/student.entity';
import { Prisma, StudentStatus } from '@prisma/client';

@Injectable()
export class StudentsService {
  private readonly logger = new Logger(StudentsService.name);

  constructor(private readonly prisma: PrismaService) {}
  /**
   * Get all students with pagination and filters
   */
  async findAll(query: QueryStudentsDto) {
    const {
      page = 1,
      limit = 10,
      search,
      schoolId,
      classId,
      gradeLevelId,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.StudentsWhereInput = {
      isDeleted: false,
    };

    if (schoolId) {
      where.schoolId = schoolId;
    }

    if (classId) {
      where.classId = classId;
    }

    if (gradeLevelId) {
      where.gradeLevelId = gradeLevelId;
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        {
          users: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
        {
          users: {
            email: { contains: search, mode: 'insensitive' },
          },
        },
      ];
    }

    // Get total count
    const total = await this.prisma.students.count({ where });

    // Get students
    const students = await this.prisma.students.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatar: true,
            status: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            logo: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    const data = students.map(
      (student) =>
        new StudentEntity({
          ...student,
          user: student.users || undefined,
          school: student.schools || undefined,
          class: student.classes || undefined,
          gradeLevel: student.gradeLevels || undefined,
        }),
    );

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page < Math.ceil(total / limit),
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get a single student by ID
   */
  async findOne(id: string): Promise<StudentEntity> {
    const student = await this.prisma.students.findUnique({
      where: { id, isDeleted: false },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatar: true,
            status: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            logo: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }

    return new StudentEntity({
      ...student,
      user: student.users || undefined,
      school: student.schools || undefined,
      class: student.classes || undefined,
      gradeLevel: student.gradeLevels || undefined,
    });
  }

  /**
   * Update a student
   */
  async update(id: string, updateStudentDto: UpdateStudentDto): Promise<StudentEntity> {
    const existingStudent = await this.prisma.students.findUnique({
      where: { id, isDeleted: false },
    });

    if (!existingStudent) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }

    const { status, classId, gradeLevelId } = updateStudentDto;

    if (classId !== undefined || gradeLevelId !== undefined) {
      throw new BadRequestException(
        'Academic placement must be changed through the student placement workflow',
      );
    }

    // Update student
    const student = await this.prisma.students.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(classId !== undefined && { classId }),
        ...(gradeLevelId !== undefined && { gradeLevelId }),
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatar: true,
            status: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            logo: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    return new StudentEntity({
      ...student,
      user: student.users || undefined,
      school: student.schools || undefined,
      class: student.classes || undefined,
      gradeLevel: student.gradeLevels || undefined,
    });
  }

  /**
   * Soft delete a student
   */
  async remove(id: string, deletedBy?: string): Promise<{ message: string }> {
    const student = await this.prisma.students.findUnique({
      where: { id, isDeleted: false },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }

    await this.prisma.students.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    return { message: 'Student deleted successfully' };
  }

  /**
   * Restore a soft-deleted student
   */
  async restore(id: string): Promise<StudentEntity> {
    const student = await this.prisma.students.findUnique({
      where: { id },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }

    if (!student.isDeleted) {
      throw new BadRequestException('Student is not deleted');
    }

    const restoredStudent = await this.prisma.students.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatar: true,
            status: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            logo: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    return new StudentEntity({
      ...restoredStudent,
      user: restoredStudent.users || undefined,
      school: restoredStudent.schools || undefined,
      class: restoredStudent.classes || undefined,
      gradeLevel: restoredStudent.gradeLevels || undefined,
    });
  }

  /**
   * Bulk soft delete students
   *
   * Performance optimization:
   * - Uses findMany to validate existence before delete
   * - Uses updateMany for efficient batch operation
   * - Transaction ensures atomicity
   * - Limited to 100 students per request
   *
   * @param bulkDeleteDto - Contains array of student IDs
   * @param deletedBy - ID of user performing the delete
   * @returns Response with count and deleted IDs
   */
  async bulkDelete(
    bulkDeleteDto: BulkDeleteStudentsDto,
    deletedBy?: string,
  ): Promise<BulkDeleteStudentsResponseDto> {
    const { ids } = bulkDeleteDto;

    // Validate students exist and are not already deleted
    const students = await this.prisma.students.findMany({
      where: {
        id: { in: ids },
        isDeleted: false,
      },
      select: { id: true },
    });

    if (students.length === 0) {
      throw new NotFoundException('No students found to delete');
    }

    const validIds = students.map((s) => s.id);

    // Perform bulk soft delete using transaction for atomicity
    const result = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.students.updateMany({
        where: { id: { in: validIds } },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: deletedBy || null,
        },
      });

      return updateResult;
    });

    this.logger.log(`Bulk deleted ${result.count} students`);

    return {
      deleted: result.count,
      message: `${result.count} student${result.count > 1 ? 's' : ''} deleted successfully`,
      deletedIds: validIds,
    };
  }

  /**
   * Bulk update student status
   *
   * Use cases:
   * - Graduate entire class
   * - Suspend multiple students
   * - Mark students as transferred
   * - Activate/deactivate in bulk
   *
   * Performance:
   * - Uses updateMany for efficient batch operation
   * - Transaction-based for consistency
   * - Validates students exist before update
   *
   * @param bulkUpdateDto - Contains student IDs and new status
   * @returns Response with update count and details
   */
  async bulkUpdateStatus(bulkUpdateDto: BulkUpdateStatusDto): Promise<BulkUpdateStatusResponseDto> {
    const { ids, status } = bulkUpdateDto;

    // Validate students exist
    const students = await this.prisma.students.findMany({
      where: {
        id: { in: ids },
        isDeleted: false,
      },
      select: { id: true },
    });

    if (students.length === 0) {
      throw new NotFoundException('No students found to update');
    }

    const validIds = students.map((s) => s.id);

    // Perform bulk status update
    const result = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.students.updateMany({
        where: { id: { in: validIds } },
        data: { status },
      });

      return updateResult;
    });

    this.logger.log(`Bulk updated ${result.count} students to status: ${status}`);

    return {
      updated: result.count,
      message: `${result.count} student${result.count > 1 ? 's' : ''} updated to ${status} status`,
      newStatus: status,
      updatedIds: validIds,
    };
  }

  /**
   * Promote students to a new grade level.
   */
  async bulkPromote(bulkPromoteDto: BulkPromoteDto): Promise<BulkPromoteResponseDto> {
    const {
      ids,
      targetGradeLevelId,
      targetClassId,
      newStatus,
      checkEligibility = true,
      bypassRequirements = false,
    } = bulkPromoteDto;

    // Validate target grade level exists
    const targetGradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id: targetGradeLevelId },
      select: { id: true, name: true, nameAr: true },
    });

    if (!targetGradeLevel) {
      throw new NotFoundException(`Target grade level with ID ${targetGradeLevelId} not found`);
    }

    // Validate target class if provided
    if (targetClassId) {
      const targetClass = await this.prisma.classes.findUnique({
        where: { id: targetClassId },
      });

      if (!targetClass) {
        throw new NotFoundException(`Target class with ID ${targetClassId} not found`);
      }

      if (targetClass.gradeLevelId !== targetGradeLevelId) {
        throw new BadRequestException('Target class does not belong to target grade level');
      }
    }

    // Get students with related data for eligibility check
    const students = await this.prisma.students.findMany({
      where: {
        id: { in: ids },
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
          },
        },
        attendance: checkEligibility && !bypassRequirements,
        grades: checkEligibility && !bypassRequirements,
      },
    });

    if (students.length === 0) {
      throw new NotFoundException('No students found to promote');
    }

    const failed: Array<{ studentId: string; studentName: string; reason: string }> = [];
    const validIds: string[] = [];

    // Check eligibility for each student
    for (const student of students) {
      // Skip students already in target grade
      if (student.gradeLevelId === targetGradeLevelId) {
        failed.push({
          studentId: student.id,
          studentName: student.users?.fullName || 'Unknown',
          reason: 'Already in target grade level',
        });
        continue;
      }

      // Skip suspended students
      if (student.status === StudentStatus.Suspended) {
        failed.push({
          studentId: student.id,
          studentName: student.users?.fullName || 'Unknown',
          reason: 'Student is currently suspended',
        });
        continue;
      }

      // Check eligibility criteria if enabled and not bypassed
      if (checkEligibility && !bypassRequirements) {
        // Check attendance (minimum 75%)
        if (student.attendance && Array.isArray(student.attendance)) {
          const totalDays = student.attendance.length;
          const presentDays = student.attendance.filter((a: any) => a.status === 'Present').length;
          const attendancePercentage = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;

          if (attendancePercentage < 75) {
            failed.push({
              studentId: student.id,
              studentName: student.users?.fullName || 'Unknown',
              reason: `Insufficient attendance (${attendancePercentage.toFixed(1)}%, required: 75%)`,
            });
            continue;
          }
        }

        // Check grades (minimum average 60%)
        if (student.grades && Array.isArray(student.grades)) {
          const grades = student.grades
            .map((g: any) => g.grade)
            .filter((g: any) => g !== null && g !== undefined);

          if (grades.length > 0) {
            const averageGrade = grades.reduce((a: number, b: number) => a + b, 0) / grades.length;

            if (averageGrade < 60) {
              failed.push({
                studentId: student.id,
                studentName: student.users?.fullName || 'Unknown',
                reason: `Insufficient grade average (${averageGrade.toFixed(1)}%, required: 60%)`,
              });
              continue;
            }
          }
        }
      }

      validIds.push(student.id);
    }

    if (validIds.length === 0) {
      throw new BadRequestException('No students eligible for promotion');
    }

    // Perform bulk promotion
    const result = await this.prisma.$transaction(async (tx) => {
      const updateData: any = {
        gradeLevelId: targetGradeLevelId,
      };

      if (targetClassId) {
        updateData.classId = targetClassId;
      }

      if (newStatus) {
        updateData.status = newStatus;
      }

      const updateResult = await tx.students.updateMany({
        where: { id: { in: validIds } },
        data: updateData,
      });

      return updateResult;
    });

    this.logger.log(
      `Bulk promoted ${result.count} students to grade: ${targetGradeLevel.name || targetGradeLevel.nameAr}`,
    );

    return {
      promoted: result.count,
      message: `${result.count} student${result.count > 1 ? 's' : ''} promoted to ${targetGradeLevel.name || targetGradeLevel.nameAr} successfully`,
      targetGradeLevelId,
      targetGradeLevelName: targetGradeLevel.name || targetGradeLevel.nameAr || 'Unknown',
      promotedIds: validIds,
      ...(failed.length > 0 && { failed }),
      eligibilityChecked: checkEligibility && !bypassRequirements,
    };
  }

  /**
   * Get comprehensive statistics for a student
   *
   * Aggregates data from multiple sources:
   * - Attendance records
   * - Grades/exams
   * - Fee payments
   * - Wallet balance
   * - Behavioral notes
   * - Activity participation
   * - Parent engagement
   *
   * Performance optimization:
   * - Uses database aggregation where possible
   * - Results are cacheable
   * - Lazy loads detailed breakdowns
   *
   * @param studentId - Student ID
   * @returns Comprehensive statistics object
   */
  async getStudentStatistics(studentId: string): Promise<StudentStatisticsDto> {
    const student = await this.prisma.students.findUnique({
      where: { id: studentId, isDeleted: false },
      include: {
        users: {
          select: { fullName: true },
        },
        attendance: {
          select: { status: true },
        },
        grades: {
          select: { score: true },
        },
        studentFees: {
          select: { amount: true, status: true, dueDate: true },
        },
        studentWallets: {
          select: { balance: true },
        },
        teacherNotes: {
          select: { note: true, isPrivate: true },
        },
        activityRegistrations: {
          select: { status: true },
        },
        parentStudents: true,
      },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    const schoolCurrency = await resolveSchoolCurrency(this.prisma, student.schoolId);

    // Calculate attendance statistics
    const totalDays = student.attendance?.length || 0;
    const presentDays = student.attendance?.filter((a) => a.status === 'Present').length || 0;
    const absentDays = student.attendance?.filter((a) => a.status === 'Absent').length || 0;
    const lateDays = student.attendance?.filter((a) => a.status === 'Late').length || 0;
    const attendancePercentage = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;

    // Calculate academic statistics
    const scores =
      student.grades?.map((g) => Number(g.score)).filter((g) => g !== null && !isNaN(g)) || [];
    const totalExams = scores.length;
    const averageGrade = totalExams > 0 ? scores.reduce((a, b) => a + b, 0) / totalExams : null;
    const highestGrade = totalExams > 0 ? Math.max(...scores) : null;
    const lowestGrade = totalExams > 0 ? Math.min(...scores) : null;

    // Calculate financial statistics
    const totalFees = student.studentFees?.reduce((sum, f) => sum + Number(f.amount), 0) || 0;
    const paidFees =
      student.studentFees
        ?.filter((f) => f.status === 'Paid')
        .reduce((sum, f) => sum + Number(f.amount), 0) || 0;
    const pendingFees = totalFees - paidFees;
    const now = new Date();
    const overdueFees =
      student.studentFees
        ?.filter((f) => f.status === 'Pending' && f.dueDate && new Date(f.dueDate) < now)
        .reduce((sum, f) => sum + Number(f.amount), 0) || 0;

    // Calculate behavioral statistics
    const totalNotes = student.teacherNotes?.length || 0;
    // TODO: TeacherNotes model doesn't have noteType field - needs schema update to track positive/negative
    const positiveNotes = 0;
    const negativeNotes = 0;

    // Calculate activity statistics
    const totalActivities = student.activityRegistrations?.length || 0;
    const activeEnrollments =
      student.activityRegistrations?.filter((a: any) => a.status === 'Active').length || 0;
    const completedActivities =
      student.activityRegistrations?.filter((a: any) => a.status === 'Completed').length || 0;

    return {
      studentId: student.id,
      studentName: student.users?.fullName || 'Unknown',
      attendance: {
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        excusedAbsences: 0, // TODO: Track excused vs unexcused
        unexcusedAbsences: absentDays,
        attendancePercentage: Number(attendancePercentage.toFixed(2)),
      },
      academic: {
        totalExams,
        averageGrade: averageGrade ? Number(averageGrade.toFixed(2)) : null,
        highestGrade,
        lowestGrade,
        gradePointAverage: null, // TODO: Calculate GPA based on grading system
        rank: null, // TODO: Calculate rank among peers
        totalStudentsInGrade: 0, // TODO: Get from grade level
      },
      financial: {
        totalFees: Number(totalFees),
        paidFees: Number(paidFees),
        pendingFees: Number(pendingFees),
        overdueFees: Number(overdueFees),
        walletBalance: Number(student.studentWallets?.balance || 0),
        totalTransactions: student.studentFees?.length || 0,
        currency: schoolCurrency,
      },
      behavior: {
        totalNotes,
        positiveNotes,
        negativeNotes,
        warnings: 0, // TODO: Track warnings separately
        suspensions: student.status === 'Suspended' ? 1 : 0,
        achievements: 0, // TODO: Track achievements
      },
      activities: {
        totalActivities,
        activeEnrollments,
        completedActivities,
        participationRate: totalActivities > 0 ? (activeEnrollments / totalActivities) * 100 : 0,
      },
      parentEngagement: {
        linkedParents: student.parentStudents?.length || 0,
        parentMeetings: 0, // TODO: Track parent meetings
        lastParentContact: null, // TODO: Track last parent contact
      },
    };
  }

  /**
   * Get dashboard-level statistics for all students
   *
   * Provides high-level overview metrics:
   * - Total counts by status
   * - Gender distribution
   * - Grade level distribution
   * - Attendance overview
   * - Academic performance summary
   * - Financial overview
   * - Pending actions
   *
   * Performance:
   * - Uses efficient aggregation queries
   * - Results should be cached (TTL: 5-10 minutes)
   * - Can be computed asynchronously for large datasets
   *
   * @returns Dashboard statistics
   */
  async getDashboardStatistics(): Promise<DashboardStatisticsDto> {
    // Get student counts by status
    const statusCounts = await this.prisma.students.groupBy({
      by: ['status'],
      where: { isDeleted: false },
      _count: true,
    });

    const total = statusCounts.reduce((sum, item) => sum + item._count, 0);
    const active = statusCounts.find((s) => s.status === 'Active')?._count || 0;
    const inactive = statusCounts.find((s) => s.status === 'Inactive')?._count || 0;
    const graduated = statusCounts.find((s) => s.status === 'Graduated')?._count || 0;
    const suspended = statusCounts.find((s) => s.status === 'Suspended')?._count || 0;
    const transferred = statusCounts.find((s) => s.status === 'Transferred')?._count || 0;

    // Get gender distribution
    // TODO: Users model doesn't have gender field - needs schema update to track gender
    const male = 0;
    const female = 0;

    // Get students by grade level
    const gradeLevelCounts = await this.prisma.students.groupBy({
      by: ['gradeLevelId'],
      where: { isDeleted: false },
      _count: true,
    });

    const byGradeLevel = await Promise.all(
      gradeLevelCounts
        .filter((item) => item.gradeLevelId)
        .map(async (item) => {
          const gradeLevel = await this.prisma.gradeLevels.findUnique({
            where: { id: item.gradeLevelId as string },
            select: { name: true, nameAr: true },
          });

          return {
            gradeLevelId: item.gradeLevelId as string,
            gradeLevelName: gradeLevel?.name || gradeLevel?.nameAr || 'Unknown',
            count: item._count,
          };
        }),
    );

    // TODO: Calculate real attendance, academic, and financial metrics
    // For now, returning placeholder data
    const attendance = {
      averageAttendanceRate: 0,
      totalAbsencesToday: 0,
      totalLateToday: 0,
    };

    const academic = {
      averageGrade: 0,
      studentsAbove90: 0,
      studentsBelow60: 0,
    };

    const financial = {
      totalFeesCollected: 0,
      totalFeesPending: 0,
      totalFeesOverdue: 0,
      collectionRate: 0,
    };

    // Get new enrollments this month
    const firstDayOfMonth = new Date();
    firstDayOfMonth.setDate(1);
    firstDayOfMonth.setHours(0, 0, 0, 0);

    const newEnrollmentsThisMonth = await this.prisma.students.count({
      where: {
        isDeleted: false,
        createdAt: {
          gte: firstDayOfMonth,
        },
      },
    });

    return {
      studentCounts: {
        total,
        active,
        inactive,
        graduated,
        suspended,
        transferred,
      },
      byGender: {
        male,
        female,
      },
      byGradeLevel,
      attendance,
      academic,
      financial,
      newEnrollmentsThisMonth,
      pendingActions: {
        pendingAdmissions: 0, // TODO: Track pending admissions
        pendingDocuments: 0, // TODO: Track pending documents
        pendingFees: 0, // TODO: Get from financial stats
      },
    };
  }
}
