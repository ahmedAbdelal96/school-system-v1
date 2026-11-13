import { AttendanceReportsService } from './attendance-reports.service';

describe('AttendanceReportsService placement context', () => {
  it('uses timetable class context for historical class-session filters', () => {
    const service = new AttendanceReportsService({} as any, { setContext: jest.fn() } as any);

    const where = (service as any).buildAttendanceWhere({
      schoolId: 'school-1',
      academicYearId: 'year-1',
      gradeLevelId: 'grade-1',
      classId: 'class-old',
      contextType: 'CLASS_SESSION',
      dateFrom: new Date('2025-01-01'),
      dateTo: new Date('2025-01-31'),
    });

    expect(where.students).toEqual({ schoolId: 'school-1', isDeleted: false });
    expect(where.timetables).toEqual({
      academicYearId: 'year-1',
      classId: 'class-old',
      classes: { gradeLevelId: 'grade-1' },
    });
  });

  it('keeps daily movement filters explicitly current-placement based', () => {
    const service = new AttendanceReportsService({} as any, { setContext: jest.fn() } as any);

    const where = (service as any).buildAttendanceWhere({
      schoolId: 'school-1',
      classId: 'current-class',
      contextType: 'DAILY_MOVEMENT',
      dateFrom: new Date('2025-01-01'),
      dateTo: new Date('2025-01-31'),
    });

    expect(where.students.classId).toBe('current-class');
    expect(where.contextType).toBe('DAILY_MOVEMENT');
  });
});
