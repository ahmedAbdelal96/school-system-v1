import { ForbiddenException } from '@nestjs/common';
import { TimetableQueryService } from './timetable-query.service';

describe('TimetableQueryService class-week access', () => {
  const repository = {
    findClassWeekly: jest.fn(),
    findStudentIdsByUserId: jest.fn(),
    findChildStudentIdsByParentUserId: jest.fn(),
    findCurrentAcademicYearId: jest.fn(),
    findAssignedClassIds: jest.fn(),
  };
  const cache = { get: jest.fn(), set: jest.fn() };
  const service = new TimetableQueryService(
    repository as never,
    {} as never,
    cache as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    cache.get.mockResolvedValue(undefined);
    repository.findClassWeekly.mockResolvedValue([]);
    repository.findCurrentAcademicYearId.mockResolvedValue('year-1');
  });

  it('rejects a student asking for another class timetable', async () => {
    repository.findStudentIdsByUserId.mockResolvedValue(['student-1']);
    repository.findAssignedClassIds.mockResolvedValue(['class-own']);

    await expect(
      service.getClassWeeklyTimetable('class-other', undefined, undefined, {
        id: 'user-student',
        schoolId: 'school-1',
        roles: ['Student'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findStudentIdsByUserId).toHaveBeenCalledWith('user-student', 'school-1');
    expect(repository.findAssignedClassIds).toHaveBeenCalledWith(
      ['student-1'],
      'school-1',
      'year-1',
    );
    expect(repository.findClassWeekly).not.toHaveBeenCalled();
  });

  it('allows a student their own class, scoped to their school', async () => {
    repository.findStudentIdsByUserId.mockResolvedValue(['student-1']);
    repository.findAssignedClassIds.mockResolvedValue(['class-own']);

    await expect(
      service.getClassWeeklyTimetable('class-own', undefined, undefined, {
        id: 'user-student',
        schoolId: 'school-1',
        roles: ['Student'],
      }),
    ).resolves.toEqual([]);
    expect(repository.findClassWeekly).toHaveBeenCalledWith(
      'class-own',
      undefined,
      undefined,
      'school-1',
    );
  });

  it('rejects a parent asking for a class none of their children are in', async () => {
    repository.findChildStudentIdsByParentUserId.mockResolvedValue(['child-1', 'child-2']);
    repository.findAssignedClassIds.mockResolvedValue(['class-a', 'class-b']);

    await expect(
      service.getClassWeeklyTimetable('class-other', undefined, undefined, {
        id: 'user-parent',
        schoolId: 'school-1',
        roles: ['Parent'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findClassWeekly).not.toHaveBeenCalled();
  });

  it('allows a parent the class of one of their children', async () => {
    repository.findChildStudentIdsByParentUserId.mockResolvedValue(['child-1']);
    repository.findAssignedClassIds.mockResolvedValue(['class-a']);

    await expect(
      service.getClassWeeklyTimetable('class-a', undefined, undefined, {
        id: 'user-parent',
        schoolId: 'school-1',
        roles: ['Parent'],
      }),
    ).resolves.toEqual([]);
    expect(repository.findClassWeekly).toHaveBeenCalledWith(
      'class-a',
      undefined,
      undefined,
      'school-1',
    );
  });

  it('keeps teachers inside their own school scope', async () => {
    await service.getClassWeeklyTimetable('class-any', undefined, undefined, {
      id: 'user-teacher',
      schoolId: 'school-1',
      roles: ['Teacher'],
    });
    expect(repository.findClassWeekly).toHaveBeenCalledWith(
      'class-any',
      undefined,
      undefined,
      'school-1',
    );
    expect(repository.findStudentIdsByUserId).not.toHaveBeenCalled();
  });

  it('fails closed without an actor or school context', async () => {
    await expect(service.getClassWeeklyTimetable('class-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.getClassWeeklyTimetable('class-1', undefined, undefined, {
        id: 'user-student',
        schoolId: null,
        roles: ['Student'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findClassWeekly).not.toHaveBeenCalled();
  });
});
