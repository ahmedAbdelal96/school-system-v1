import { HomeworkNotificationHandler } from './homework-notification.handler';

describe('homework notification links', () => {
  const prisma = { students: { findMany: jest.fn() }, parentStudents: { findMany: jest.fn() } };
  const sender = { notifyUserAsync: jest.fn(), notifyUsersAsync: jest.fn() };
  const logger = { setContext: jest.fn(), log: jest.fn(), error: jest.fn() };
  const handler = new HomeworkNotificationHandler(prisma as never, sender as never, logger as never);
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.students.findMany.mockResolvedValue([{ id: 'child', userId: 'student-user', users: { fullName: 'Student' } }]);
    prisma.parentStudents.findMany.mockResolvedValue([{ parentId: 'parent-user' }]);
    sender.notifyUserAsync.mockResolvedValue(undefined);
    sender.notifyUsersAsync.mockResolvedValue(undefined);
  });
  it('links assignment notices to the student assignment and the linked child profile', async () => {
    await handler.onHomeworkAssigned({ homeworkId: 'hw', title: 'Test', subjectName: 'Math', className: 'A', classId: 'class', dueDate: new Date(), teacherName: 'Teacher' });
    expect(sender.notifyUserAsync).toHaveBeenCalledWith('student-user', expect.anything(), expect.anything(), expect.anything(), expect.objectContaining({ actionUrl: '/student/homework/hw' }));
    expect(sender.notifyUsersAsync).toHaveBeenCalledWith(['parent-user'], expect.anything(), expect.anything(), expect.anything(), expect.objectContaining({ actionUrl: '/parent/children/child/homework' }));
  });
  it('links graded and deadline notices to the actual student assignment', async () => {
    await handler.onHomeworkGraded({ homeworkId: 'hw', studentId: 'child', studentUserId: 'student-user', studentName: 'Student', homeworkTitle: 'Test', subjectName: 'Math', marks: 1, totalMarks: 2, submissionId: 'sub' });
    await handler.onHomeworkDeadlineApproaching({ homeworkId: 'hw', studentId: 'child', studentUserId: 'student-user', title: 'Test', subjectName: 'Math', dueDate: new Date(), hoursRemaining: 5 });
    expect(sender.notifyUserAsync).toHaveBeenCalledTimes(2);
    for (const call of sender.notifyUserAsync.mock.calls) expect(call[4].actionUrl).toBe('/student/homework/hw');
    for (const call of sender.notifyUsersAsync.mock.calls) expect(call[4].actionUrl).toBe('/parent/children/child/homework');
  });
});
