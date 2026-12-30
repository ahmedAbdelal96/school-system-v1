import { AttendanceRealtimeGateway } from './attendance-realtime.gateway';

describe('AttendanceRealtimeGateway student subscription isolation', () => {
  const studentsFindFirst = jest.fn();
  const gateway = new AttendanceRealtimeGateway(
    {} as any,
    {} as any,
    {} as any,
    { students: { findFirst: studentsFindFirst }, parentStudents: { findFirst: jest.fn() } } as any,
    {} as any,
  );

  const staffClient = {
    auth: { sub: 'staff-a' },
    schoolId: 'school-a',
    roles: ['Teacher'],
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('refuses staff subscribing to a student of another school', async () => {
    studentsFindFirst.mockResolvedValue(null);
    await expect(
      (gateway as any).canSubscribeToStudent(staffClient, 'student-of-school-b'),
    ).resolves.toBe(false);
    expect(studentsFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'student-of-school-b',
          schoolId: 'school-a',
        }),
      }),
    );
  });

  it('allows staff subscribing to a student of their own school', async () => {
    studentsFindFirst.mockResolvedValue({ id: 'student-a' });
    await expect(
      (gateway as any).canSubscribeToStudent(staffClient, 'student-a'),
    ).resolves.toBe(true);
  });
});
