/**
 * Cache Invalidation Strategy
 *
 * Defines when and how to invalidate cache entries
 * - Event-based invalidation
 * - Pattern-based invalidation
 * - Cascade invalidation
 */

import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CacheService } from '../cache.service';
import { CacheKeyService } from '../cache-key.service';
import { AppLoggerService } from '../../logger/logger.service';

/**
 * Cache invalidation events
 */
export enum CacheInvalidationEvent {
  // User events
  USER_CREATED = 'user.created',
  USER_UPDATED = 'user.updated',
  USER_DELETED = 'user.deleted',

  // School events
  SCHOOL_UPDATED = 'school.updated',

  // Student events
  STUDENT_CREATED = 'student.created',
  STUDENT_UPDATED = 'student.updated',
  STUDENT_DELETED = 'student.deleted',

  // Class events
  CLASS_CREATED = 'class.created',
  CLASS_UPDATED = 'class.updated',
  CLASS_DELETED = 'class.deleted',

  // Grade events
  GRADE_CREATED = 'grade.created',
  GRADE_UPDATED = 'grade.updated',

  // Exam events
  EXAM_CREATED = 'exam.created',
  EXAM_UPDATED = 'exam.updated',
  EXAM_DELETED = 'exam.deleted',

  // Attendance events
  ATTENDANCE_MARKED = 'attendance.marked',

  // Timetable events
  TIMETABLE_CREATED = 'timetable.created',
  TIMETABLE_UPDATED = 'timetable.updated',
  TIMETABLE_DELETED = 'timetable.deleted',

  // Academic Year events
  ACADEMIC_YEAR_CREATED = 'academic-year.created',
  ACADEMIC_YEAR_UPDATED = 'academic-year.updated',
  ACADEMIC_YEAR_SET_CURRENT = 'academic-year.set-current',

  // Role & Permission events
  ROLE_UPDATED = 'role.updated',
  PERMISSION_UPDATED = 'permission.updated',
}

@Injectable()
export class CacheInvalidationStrategy {
  constructor(
    private readonly cacheService: CacheService,
    private readonly cacheKeyService: CacheKeyService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(CacheInvalidationStrategy.name);
  }

  /**
   * Invalidate cache for user-related data
   */
  @OnEvent(CacheInvalidationEvent.USER_UPDATED)
  @OnEvent(CacheInvalidationEvent.USER_DELETED)
  async invalidateUser(payload: { userId: string }): Promise<void> {
    const { userId } = payload;

    await Promise.all([
      this.cacheService.del(this.cacheKeyService.user.one(userId)),
      this.cacheService.del(this.cacheKeyService.user.profile(userId)),
      this.cacheService.del(this.cacheKeyService.user.permissions(userId)),
    ]);

    this.logger.debug(`Invalidated cache for user ${userId}`);
  }

  /**
   * Invalidate cache for school-related data
   */
  @OnEvent(CacheInvalidationEvent.SCHOOL_UPDATED)
  async invalidateSchool(payload: { schoolId: string }): Promise<void> {
    const { schoolId } = payload;

    await Promise.all([
      this.cacheService.del(this.cacheKeyService.school.one(schoolId)),
      this.cacheService.del(this.cacheKeyService.school.settings(schoolId)),
      this.cacheService.del(this.cacheKeyService.school.stats(schoolId)),
      this.cacheService.del(this.cacheKeyService.school.all()),
    ]);

    this.logger.debug(`Invalidated cache for school ${schoolId}`);
  }

  /**
   * Invalidate cache for student-related data
   */
  @OnEvent(CacheInvalidationEvent.STUDENT_CREATED)
  @OnEvent(CacheInvalidationEvent.STUDENT_UPDATED)
  @OnEvent(CacheInvalidationEvent.STUDENT_DELETED)
  async invalidateStudent(payload: {
    studentId: string;
    schoolId: string;
    classId?: string;
  }): Promise<void> {
    const { studentId, schoolId, classId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.student.one(studentId)),
      this.cacheService.del(this.cacheKeyService.student.profile(studentId)),
      this.cacheService.del(this.cacheKeyService.student.all(schoolId)),
    ];

    if (classId) {
      promises.push(
        this.cacheService.del(this.cacheKeyService.student.byClass(classId)),
        this.cacheService.del(this.cacheKeyService.class.capacity(classId)),
      );
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for student ${studentId}`);
  }

  /**
   * Invalidate cache for class-related data
   */
  @OnEvent(CacheInvalidationEvent.CLASS_CREATED)
  @OnEvent(CacheInvalidationEvent.CLASS_UPDATED)
  @OnEvent(CacheInvalidationEvent.CLASS_DELETED)
  async invalidateClass(payload: {
    classId: string;
    schoolId: string;
    gradeLevelId?: string;
  }): Promise<void> {
    const { classId, schoolId, gradeLevelId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.class.one(classId)),
      this.cacheService.del(this.cacheKeyService.class.capacity(classId)),
      this.cacheService.del(this.cacheKeyService.class.all(schoolId)),
    ];

    if (gradeLevelId) {
      promises.push(this.cacheService.del(this.cacheKeyService.class.byGradeLevel(gradeLevelId)));
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for class ${classId}`);
  }

  /**
   * Invalidate cache for grade-related data
   */
  @OnEvent(CacheInvalidationEvent.GRADE_CREATED)
  @OnEvent(CacheInvalidationEvent.GRADE_UPDATED)
  async invalidateGrade(payload: {
    studentId: string;
    classId?: string;
    subjectId?: string;
  }): Promise<void> {
    const { studentId, classId, subjectId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.grade.byStudent(studentId, subjectId)),
      this.cacheService.delPattern(this.cacheKeyService.grade.pattern()),
    ];

    if (classId) {
      promises.push(this.cacheService.del(this.cacheKeyService.grade.byClass(classId)));
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for grade of student ${studentId}`);
  }

  /**
   * Invalidate cache for exam-related data
   */
  @OnEvent(CacheInvalidationEvent.EXAM_CREATED)
  @OnEvent(CacheInvalidationEvent.EXAM_UPDATED)
  @OnEvent(CacheInvalidationEvent.EXAM_DELETED)
  async invalidateExam(payload: {
    examId: string;
    classId?: string;
    schoolId: string;
  }): Promise<void> {
    const { examId, classId, schoolId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.exam.one(examId)),
      this.cacheService.del(this.cacheKeyService.exam.results(examId)),
      this.cacheService.del(this.cacheKeyService.exam.stats(examId)),
      this.cacheService.del(this.cacheKeyService.exam.all(schoolId)),
    ];

    if (classId) {
      promises.push(
        this.cacheService.del(this.cacheKeyService.exam.byClass(classId)),
        this.cacheService.del(this.cacheKeyService.exam.upcoming(classId)),
      );
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for exam ${examId}`);
  }

  /**
   * Invalidate cache for attendance-related data
   */
  @OnEvent(CacheInvalidationEvent.ATTENDANCE_MARKED)
  async invalidateAttendance(payload: {
    studentId: string;
    date: string;
    classId?: string;
  }): Promise<void> {
    const { studentId, date, classId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.attendance.daily(studentId, date)),
      this.cacheService.del(this.cacheKeyService.attendance.byStudent(studentId)),
      this.cacheService.delPattern(this.cacheKeyService.attendance.pattern()),
    ];

    if (classId) {
      promises.push(this.cacheService.del(this.cacheKeyService.attendance.byClass(classId, date)));
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for attendance of student ${studentId} on ${date}`);
  }

  /**
   * Invalidate cache for timetable-related data
   */
  @OnEvent(CacheInvalidationEvent.TIMETABLE_CREATED)
  @OnEvent(CacheInvalidationEvent.TIMETABLE_UPDATED)
  @OnEvent(CacheInvalidationEvent.TIMETABLE_DELETED)
  async invalidateTimetable(payload: {
    classId?: string;
    teacherId?: string;
    schoolId: string;
  }): Promise<void> {
    const { classId, teacherId, schoolId } = payload;

    const promises = [this.cacheService.del(this.cacheKeyService.timetable.all(schoolId))];

    if (classId) {
      promises.push(
        this.cacheService.del(this.cacheKeyService.timetable.byClass(classId)),
        this.cacheService.del(this.cacheKeyService.timetable.weekly(classId)),
      );
    }

    if (teacherId) {
      promises.push(this.cacheService.del(this.cacheKeyService.timetable.byTeacher(teacherId)));
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for timetable in school ${schoolId}`);
  }

  /**
   * Invalidate cache for academic year
   */
  @OnEvent(CacheInvalidationEvent.ACADEMIC_YEAR_CREATED)
  @OnEvent(CacheInvalidationEvent.ACADEMIC_YEAR_UPDATED)
  @OnEvent(CacheInvalidationEvent.ACADEMIC_YEAR_SET_CURRENT)
  async invalidateAcademicYear(payload: { schoolId: string; yearId?: string }): Promise<void> {
    const { schoolId, yearId } = payload;

    const promises = [
      this.cacheService.del(this.cacheKeyService.academicYear.all(schoolId)),
      this.cacheService.del(this.cacheKeyService.academicYear.current(schoolId)),
    ];

    if (yearId) {
      promises.push(this.cacheService.del(this.cacheKeyService.academicYear.one(yearId)));
    }

    await Promise.all(promises);

    this.logger.debug(`Invalidated cache for academic years in school ${schoolId}`);
  }

  /**
   * Invalidate cache for roles and permissions
   */
  @OnEvent(CacheInvalidationEvent.ROLE_UPDATED)
  async invalidateRole(payload: { roleId: string }): Promise<void> {
    const { roleId } = payload;

    await Promise.all([
      this.cacheService.del(this.cacheKeyService.role.one(roleId)),
      this.cacheService.del(this.cacheKeyService.role.permissions(roleId)),
      this.cacheService.del(this.cacheKeyService.role.all()),
      this.cacheService.delPattern(this.cacheKeyService.user.pattern()), // All user caches
    ]);

    this.logger.debug(`Invalidated cache for role ${roleId}`);
  }

  @OnEvent(CacheInvalidationEvent.PERMISSION_UPDATED)
  async invalidatePermission(): Promise<void> {
    await Promise.all([
      this.cacheService.delPattern(this.cacheKeyService.permission.pattern()),
      this.cacheService.delPattern(this.cacheKeyService.user.pattern()),
    ]);

    this.logger.debug('Invalidated all permission caches');
  }

  /**
   * Invalidate all cache (use with caution!)
   */
  async invalidateAll(): Promise<void> {
    await this.cacheService.reset();
    this.logger.warn('Invalidated ALL cache');
  }
}
