import { ForbiddenException } from '@nestjs/common';
import { ParentDashboardController } from './parent-dashboard.controller';

describe('parent child homework', () => {
  const validation = { validateParentHasChild: jest.fn() };
  const homework = { getHomework: jest.fn() };
  const controller = new ParentDashboardController({} as never, {} as never, {} as never, validation as never, {} as never, homework as never);
  beforeEach(() => jest.clearAllMocks());
  it('uses the same student homework service after validating the parent and school', async () => {
    validation.validateParentHasChild.mockResolvedValue(undefined);
    homework.getHomework.mockResolvedValue({ data: [], meta: { total: 0 } });
    const query = { page: 1, limit: 20 } as never;
    await controller.getChildHomework('student', 'parent', 'school', query);
    expect(validation.validateParentHasChild).toHaveBeenCalledWith('parent', 'student', 'school');
    expect(homework.getHomework).toHaveBeenCalledWith('student', 'school', query);
  });
  it('never fetches homework for an unrelated child', async () => {
    validation.validateParentHasChild.mockRejectedValue(new ForbiddenException());
    await expect(controller.getChildHomework('other', 'parent', 'school', { page: 1, limit: 20 } as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(homework.getHomework).not.toHaveBeenCalled();
  });
});

describe('parent child timetable', () => {
  const validation = { validateParentHasChild: jest.fn() };
  const studentSelf = { getTimetable: jest.fn() };
  const controller = new ParentDashboardController({} as never, {} as never, {} as never, validation as never, {} as never, studentSelf as never);
  beforeEach(() => jest.clearAllMocks());

  it('returns the linked child timetable in the data envelope after validation', async () => {
    validation.validateParentHasChild.mockResolvedValue(undefined);
    const timetable = { class: { id: 'class-1', name: '1A', nameAr: null }, academicYear: null, term: null, days: [] };
    studentSelf.getTimetable.mockResolvedValue(timetable);

    await expect(controller.getChildTimetable('student', 'parent', 'school')).resolves.toEqual({ data: timetable });
    expect(validation.validateParentHasChild).toHaveBeenCalledWith('parent', 'student', 'school');
    expect(studentSelf.getTimetable).toHaveBeenCalledWith('student', 'school');
  });

  it('rejects a timetable request for a child that is not theirs', async () => {
    validation.validateParentHasChild.mockRejectedValue(new ForbiddenException());
    await expect(controller.getChildTimetable('other', 'parent', 'school')).rejects.toBeInstanceOf(ForbiddenException);
    expect(studentSelf.getTimetable).not.toHaveBeenCalled();
  });
});
