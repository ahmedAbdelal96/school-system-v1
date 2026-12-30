import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Decimal } from '@prisma/client/runtime/library';
import { AttendanceLocationType, AttendanceEventType } from '@prisma/client';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { ParentStudentRepository } from '../../repositories/parent-student.repository';
import { ParentValidationService } from '../parent-validation.service';
import { StudentCurrentPlacementService } from '../../../students/services/student-current-placement.service';

// Helper to convert Decimal to number
function toNumber(value: Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  return value.toNumber();
}

export interface ChildOverview {
  studentId: string;
  studentCode: string;
  studentName: string;
  studentNameAr: string | null;
  avatar: string | null;
  studentEmail: string | null;
  studentPhone: string | null;
  className: string | null;
  classNameAr: string | null;
  gradeLevelName: string | null;
  gradeLevelNameAr: string | null;
  relationship: string | null;
  status: string;
  // Statistics
  attendanceRate: number;
  averageGrade: number | null;
  pendingHomework: number;
  upcomingExams: number;
  // Last attendance
  lastAttendance: {
    date: string;
    status: string;
  } | null;
  // Bus status
  busStatus: {
    isOnBus: boolean;
    routeName: string | null;
    lastCheckIn: string | null;
  } | null;
}

export interface ChildrenOverviewResponse {
  parentName: string;
  parentNameAr: string | null;
  totalChildren: number;
  children: ChildOverview[];
}

@Injectable()
export class ChildrenOverviewService {
  private readonly CACHE_PREFIX = 'parent_dashboard_student_code_v2';
  private readonly CACHE_TTL = 60000; // 1 minute (real-time data)

  constructor(
    private readonly prisma: PrismaService,
    private readonly parentStudentRepository: ParentStudentRepository,
    private readonly validationService: ParentValidationService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly currentPlacement: StudentCurrentPlacementService,
  ) {}

  /**
   * Get overview of all children for a parent
   */
  async getChildrenOverview(
    parentUserId: string,
    schoolId: string,
  ): Promise<ChildrenOverviewResponse> {
    const currentAcademicYearId = await this.currentPlacement.getCurrentAcademicYearId(schoolId);
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${parentUserId}:overview:${currentAcademicYearId || 'no-current-year'}`;

    const cached = await this.cacheManager.get<ChildrenOverviewResponse>(cacheKey);
    if (cached) return cached;

    // Get parent info
    const parentUser = await this.prisma.users.findUnique({
      where: { id: parentUserId },
      select: { fullName: true, nameAr: true },
    });

    // Get all linked students with details
    const parentStudents = await this.parentStudentRepository.findStudentsByParentId(
      parentUserId,
      schoolId,
    );
    const placementMap = await this.currentPlacement.getForStudents(
      parentStudents.map((item) => item.studentId).filter((id): id is string => Boolean(id)),
      schoolId,
    );

    const children: ChildOverview[] = [];

    for (const ps of parentStudents) {
      if (!ps.students || !ps.studentId) continue;

      const student = ps.students;
      const studentId = ps.studentId;
      const placement = placementMap.get(studentId);

      // Get statistics in parallel
      const [
        attendanceStats,
        gradeStats,
        pendingHomework,
        upcomingExams,
        lastAttendance,
        busStatus,
      ] = await Promise.all([
        this.getAttendanceRate(studentId, schoolId),
        this.getAverageGrade(studentId, schoolId),
        this.getPendingHomeworkCount(studentId, schoolId, placement?.classId),
        this.getUpcomingExamsCount(studentId, schoolId, placement?.classId),
        this.getLastAttendance(studentId, schoolId),
        this.getBusStatus(studentId, schoolId),
      ]);

      children.push({
        studentId,
        studentCode: student.studentCode,
        studentName: student.users?.fullName || '',
        studentNameAr: student.users?.nameAr || null,
        avatar: student.users?.avatar || null,
        studentEmail: student.users?.email || null,
        studentPhone: student.users?.phone || null,
        className: placement?.class?.name || null,
        classNameAr: placement?.class?.nameAr || null,
        gradeLevelName: placement?.gradeLevel?.name || null,
        gradeLevelNameAr: placement?.gradeLevel?.nameAr || null,
        relationship: ps.relationship,
        status: student.status,
        attendanceRate: attendanceStats,
        averageGrade: gradeStats,
        pendingHomework,
        upcomingExams,
        lastAttendance,
        busStatus,
      });
    }

    const result: ChildrenOverviewResponse = {
      parentName: parentUser?.fullName || '',
      parentNameAr: parentUser?.nameAr || null,
      totalChildren: children.length,
      children,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL);

    return result;
  }

  /**
   * Get single child overview (with validation)
   */
  async getChildOverview(
    parentUserId: string,
    studentId: string,
    schoolId: string,
  ): Promise<ChildOverview> {
    // Validate parent has access to this child
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      include: {
        users: {
          select: { fullName: true, nameAr: true, avatar: true, email: true, phone: true },
        },
        classes: {
          select: { name: true, nameAr: true },
        },
        gradeLevels: {
          select: { name: true, nameAr: true },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }
    const placement = await this.currentPlacement.getForStudent(studentId, schoolId);

    // Get relationship
    const link = await this.parentStudentRepository.findByParentAndStudent(
      parentUserId,
      studentId,
      schoolId,
    );

    // Get statistics
    const [attendanceStats, gradeStats, pendingHomework, upcomingExams, lastAttendance, busStatus] =
      await Promise.all([
        this.getAttendanceRate(studentId, schoolId),
        this.getAverageGrade(studentId, schoolId),
        this.getPendingHomeworkCount(studentId, schoolId, placement?.classId),
        this.getUpcomingExamsCount(studentId, schoolId, placement?.classId),
        this.getLastAttendance(studentId, schoolId),
        this.getBusStatus(studentId, schoolId),
      ]);

    return {
      studentId,
      studentCode: student.studentCode,
      studentName: student.users?.fullName || '',
      studentNameAr: student.users?.nameAr || null,
      avatar: student.users?.avatar || null,
      studentEmail: student.users?.email || null,
      studentPhone: student.users?.phone || null,
      className: placement?.class?.name || null,
      classNameAr: placement?.class?.nameAr || null,
      gradeLevelName: placement?.gradeLevel?.name || null,
      gradeLevelNameAr: placement?.gradeLevel?.nameAr || null,
      relationship: link?.relationship || null,
      status: student.status,
      attendanceRate: attendanceStats,
      averageGrade: gradeStats,
      pendingHomework,
      upcomingExams,
      lastAttendance,
      busStatus,
    };
  }

  /**
   * Calculate attendance rate for a student
   */
  private async getAttendanceRate(studentId: string, schoolId: string): Promise<number> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [totalDays, presentDays] = await Promise.all([
      this.prisma.attendance.count({
        where: {
          studentId,
          schoolId,
          timestamp: { gte: thirtyDaysAgo },
          locationType: AttendanceLocationType.SchoolGate,
          isDeleted: false,
        },
      }),
      this.prisma.attendance.count({
        where: {
          studentId,
          schoolId,
          status: 'Present',
          timestamp: { gte: thirtyDaysAgo },
          locationType: AttendanceLocationType.SchoolGate,
          isDeleted: false,
        },
      }),
    ]);

    if (totalDays === 0) return 100;
    return Math.round((presentDays / totalDays) * 100);
  }

  /**
   * Get average grade for a student
   */
  private async getAverageGrade(studentId: string, schoolId: string): Promise<number | null> {
    const grades = await this.prisma.grades.findMany({
      where: {
        studentId,
        schoolId,
        isDeleted: false,
        status: 'published',
      },
      select: { score: true },
    });

    if (grades.length === 0) return null;

    const sum = grades.reduce((acc, g) => acc + toNumber(g.score), 0);
    return Math.round((sum / grades.length) * 10) / 10;
  }

  /**
   * Get pending homework count
   */
  private async getPendingHomeworkCount(
    studentId: string,
    schoolId: string,
    currentClassId?: string | null,
  ): Promise<number> {
    if (!currentClassId) return 0;

    const now = new Date();

    // Get homework for this class that is due and not submitted
    const homework = await this.prisma.homework.findMany({
      where: {
        classId: currentClassId,
        schoolId,
        dueDate: { gte: now },
      },
      select: { id: true },
    });

    // Check which ones are not submitted
    let pending = 0;
    for (const hw of homework) {
      const submission = await this.prisma.homeworkSubmissions.findFirst({
        where: {
          homeworkId: hw.id,
          studentId,
          schoolId,
        },
      });
      if (!submission) pending++;
    }

    return pending;
  }

  /**
   * Get upcoming exams count
   */
  private async getUpcomingExamsCount(
    studentId: string,
    schoolId: string,
    currentClassId?: string | null,
  ): Promise<number> {
    if (!currentClassId) return 0;

    const now = new Date();
    const twoWeeksLater = new Date();
    twoWeeksLater.setDate(twoWeeksLater.getDate() + 14);

    return this.prisma.exams.count({
      where: {
        classId: currentClassId,
        schoolId,
        examDate: {
          gte: now,
          lte: twoWeeksLater,
        },
      },
    });
  }

  /**
   * Get last attendance record
   */
  private async getLastAttendance(
    studentId: string,
    schoolId: string,
  ): Promise<{ date: string; status: string } | null> {
    const last = await this.prisma.attendance.findFirst({
      where: {
        studentId,
        schoolId,
        isDeleted: false,
      },
      orderBy: { timestamp: 'desc' },
      select: { timestamp: true, status: true },
    });

    if (!last) return null;

    return {
      date: last.timestamp.toISOString().split('T')[0],
      status: last.status || 'Unknown',
    };
  }

  /**
   * Get bus status for student
   */
  private async getBusStatus(
    studentId: string,
    schoolId: string,
  ): Promise<{ isOnBus: boolean; routeName: string | null; lastCheckIn: string | null } | null> {
    // Get student's bus route assignment
    const busRoute = await this.prisma.studentBusRoutes.findFirst({
      where: {
        studentId,
        schoolId,
        isDeleted: false,
      },
      include: {
        busRoutes: {
          select: { name: true },
        },
      },
    });

    if (!busRoute) return null;

    // Get today's bus attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get last bus check-in
    const lastCheckIn = await this.prisma.attendance.findFirst({
      where: {
        studentId,
        schoolId,
        locationType: AttendanceLocationType.Bus,
        eventType: AttendanceEventType.CheckIn,
        timestamp: { gte: today },
        isDeleted: false,
      },
      orderBy: { timestamp: 'desc' },
    });

    // Get last bus check-out
    const lastCheckOut = await this.prisma.attendance.findFirst({
      where: {
        studentId,
        schoolId,
        locationType: AttendanceLocationType.Bus,
        eventType: AttendanceEventType.CheckOut,
        timestamp: { gte: today },
        isDeleted: false,
      },
      orderBy: { timestamp: 'desc' },
    });

    // Student is on bus if checked in but not checked out (or check-in is more recent)
    const isOnBus =
      !!lastCheckIn && (!lastCheckOut || lastCheckIn.timestamp > lastCheckOut.timestamp);

    return {
      isOnBus,
      routeName: busRoute.busRoutes?.name || null,
      lastCheckIn: lastCheckIn?.timestamp?.toISOString() || null,
    };
  }
}
