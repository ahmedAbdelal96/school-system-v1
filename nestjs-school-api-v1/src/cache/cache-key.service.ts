/**
 * Cache Key Service
 *
 * Centralized cache key generation and management
 * - Consistent key naming
 * - Type-safe key generation
 * - Pattern-based invalidation
 */

import { Injectable } from '@nestjs/common';

@Injectable()
export class CacheKeyService {
  private readonly prefix = 'school';
  private readonly separator = ':';

  /**
   * Generate cache key from parts
   */
  private generateKey(...parts: (string | number)[]): string {
    return [this.prefix, ...parts].join(this.separator);
  }

  /**
   * Academic Years Keys
   */
  academicYear = {
    all: (schoolId: string) => this.generateKey('academic-years', 'school', schoolId),
    one: (id: string) => this.generateKey('academic-years', id),
    current: (schoolId: string) => this.generateKey('academic-years', 'current', schoolId),
    pattern: () => this.generateKey('academic-years', '*'),
  };

  /**
   * Grade Levels Keys
   */
  gradeLevel = {
    all: (schoolId: string) => this.generateKey('grade-levels', 'school', schoolId),
    one: (id: string) => this.generateKey('grade-levels', id),
    byStage: (schoolId: string, stage: string) =>
      this.generateKey('grade-levels', 'school', schoolId, 'stage', stage),
    pattern: () => this.generateKey('grade-levels', '*'),
  };

  /**
   * Subjects Keys
   */
  subject = {
    all: (schoolId: string) => this.generateKey('subjects', 'school', schoolId),
    one: (id: string) => this.generateKey('subjects', id),
    byGradeLevel: (gradeLevelId: string) =>
      this.generateKey('subjects', 'grade-level', gradeLevelId),
    pattern: () => this.generateKey('subjects', '*'),
  };

  /**
   * Classes Keys
   */
  class = {
    all: (schoolId: string) => this.generateKey('classes', 'school', schoolId),
    one: (id: string) => this.generateKey('classes', id),
    byGradeLevel: (gradeLevelId: string) =>
      this.generateKey('classes', 'grade-level', gradeLevelId),
    byAcademicYear: (academicYearId: string) =>
      this.generateKey('classes', 'academic-year', academicYearId),
    capacity: (id: string) => this.generateKey('classes', id, 'capacity'),
    pattern: () => this.generateKey('classes', '*'),
  };

  /**
   * Students Keys
   */
  student = {
    all: (schoolId: string) => this.generateKey('students', 'school', schoolId),
    one: (id: string) => this.generateKey('students', id),
    byClass: (classId: string) => this.generateKey('students', 'class', classId),
    byGradeLevel: (gradeLevelId: string) =>
      this.generateKey('students', 'grade-level', gradeLevelId),
    profile: (id: string) => this.generateKey('students', id, 'profile'),
    pattern: () => this.generateKey('students', '*'),
  };

  /**
   * Teachers Keys
   */
  teacher = {
    all: (schoolId: string) => this.generateKey('teachers', 'school', schoolId),
    one: (id: string) => this.generateKey('teachers', id),
    byUser: (userId: string) => this.generateKey('teachers', 'user', userId),
    subjects: (teacherId: string) => this.generateKey('teachers', teacherId, 'subjects'),
    pattern: () => this.generateKey('teachers', '*'),
  };

  /**
   * Users Keys
   */
  user = {
    one: (id: string) => this.generateKey('users', id),
    byEmail: (email: string) => this.generateKey('users', 'email', email),
    profile: (id: string) => this.generateKey('users', id, 'profile'),
    permissions: (id: string) => this.generateKey('users', id, 'permissions'),
    pattern: () => this.generateKey('users', '*'),
  };

  /**
   * Roles Keys
   */
  role = {
    all: () => this.generateKey('roles', 'all'),
    one: (id: string) => this.generateKey('roles', id),
    byName: (name: string) => this.generateKey('roles', 'name', name),
    permissions: (id: string) => this.generateKey('roles', id, 'permissions'),
    pattern: () => this.generateKey('roles', '*'),
  };

  /**
   * Schools Keys
   */
  school = {
    one: (id: string) => this.generateKey('schools', id),
    all: () => this.generateKey('schools', 'all'),
    settings: (id: string) => this.generateKey('schools', id, 'settings'),
    stats: (id: string) => this.generateKey('schools', id, 'stats'),
    pattern: () => this.generateKey('schools', '*'),
  };

  /**
   * Grading Scales Keys
   */
  gradingScale = {
    all: (schoolId: string) => this.generateKey('grading-scales', 'school', schoolId),
    one: (id: string) => this.generateKey('grading-scales', id),
    default: (schoolId: string) => this.generateKey('grading-scales', 'default', schoolId),
    items: (scaleId: string) => this.generateKey('grading-scales', scaleId, 'items'),
    pattern: () => this.generateKey('grading-scales', '*'),
  };

  /**
   * Exams Keys
   */
  exam = {
    all: (schoolId: string) => this.generateKey('exams', 'school', schoolId),
    one: (id: string) => this.generateKey('exams', id),
    byClass: (classId: string) => this.generateKey('exams', 'class', classId),
    upcoming: (classId: string) => this.generateKey('exams', 'upcoming', classId),
    results: (examId: string) => this.generateKey('exams', examId, 'results'),
    stats: (examId: string) => this.generateKey('exams', examId, 'stats'),
    pattern: () => this.generateKey('exams', '*'),
  };

  /**
   * Grades Keys
   */
  grade = {
    byStudent: (studentId: string, subjectId?: string) =>
      subjectId
        ? this.generateKey('grades', 'student', studentId, 'subject', subjectId)
        : this.generateKey('grades', 'student', studentId),
    byClass: (classId: string) => this.generateKey('grades', 'class', classId),
    transcript: (studentId: string, academicYearId: string) =>
      this.generateKey('grades', 'transcript', studentId, academicYearId),
    pattern: () => this.generateKey('grades', '*'),
  };

  /**
   * Timetables Keys
   */
  timetable = {
    all: (schoolId: string) => this.generateKey('timetables', 'school', schoolId),
    byClass: (classId: string) => this.generateKey('timetables', 'class', classId),
    byTeacher: (teacherId: string) => this.generateKey('timetables', 'teacher', teacherId),
    weekly: (classId: string) => this.generateKey('timetables', 'weekly', classId),
    pattern: () => this.generateKey('timetables', '*'),
  };

  /**
   * Attendance Keys
   */
  attendance = {
    daily: (studentId: string, date: string) =>
      this.generateKey('attendance', 'daily', studentId, date),
    byStudent: (studentId: string) => this.generateKey('attendance', 'student', studentId),
    byClass: (classId: string, date: string) =>
      this.generateKey('attendance', 'class', classId, date),
    summary: (studentId: string, period: string) =>
      this.generateKey('attendance', 'summary', studentId, period),
    pattern: () => this.generateKey('attendance', '*'),
  };

  /**
   * Permissions Keys
   */
  permission = {
    all: () => this.generateKey('permissions', 'all'),
    one: (id: string) => this.generateKey('permissions', id),
    byRole: (roleId: string) => this.generateKey('permissions', 'role', roleId),
    byUser: (userId: string) => this.generateKey('permissions', 'user', userId),
    pattern: () => this.generateKey('permissions', '*'),
  };

  /**
   * Statistics Keys
   */
  stats = {
    school: (schoolId: string, type: string) => this.generateKey('stats', 'school', schoolId, type),
    class: (classId: string, type: string) => this.generateKey('stats', 'class', classId, type),
    student: (studentId: string, type: string) =>
      this.generateKey('stats', 'student', studentId, type),
    pattern: () => this.generateKey('stats', '*'),
  };

  /**
   * Generic method to create custom cache key
   */
  custom(...parts: (string | number)[]): string {
    return this.generateKey(...parts);
  }

  /**
   * Get pattern for bulk invalidation
   */
  pattern(...parts: (string | number)[]): string {
    return this.generateKey(...parts, '*');
  }
}
