import { ActivityAttendanceService } from './activity-attendance.service';

it('maps the student code with Arabic and English names', () => {
  const service = new ActivityAttendanceService({} as any, {} as any, {} as any, {} as any, { setContext: jest.fn() } as any, {} as any);
  const row = (service as any).mapToEntity({ students: { studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } });
  expect(row).toEqual(expect.objectContaining({ studentCode: 'ST-000001', studentName: 'Student', studentNameAr: 'الطالب' }));
});
