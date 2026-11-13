import { ParentLinkService } from './parent-link.service';

describe('ParentLinkService', () => {
  it('links a primary guardian using the server school scope', async () => {
    const tx = {
      parentStudents: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const repository = {
      create: jest.fn().mockResolvedValue({ id: 'link-1', isPrimary: true }),
    };
    const validation = {
      validateParentUserExists: jest.fn(),
      validateParentUserBelongsToSchool: jest.fn(),
      validateStudentExists: jest.fn(),
      validateLinkNotExists: jest.fn(),
      validateRelationshipNotExists: jest.fn(),
    };
    const queryService = {
      invalidateStudentParentsCache: jest.fn().mockResolvedValue(undefined),
    };

    const service = new ParentLinkService(
      prisma as any,
      repository as any,
      validation as any,
      queryService as any,
    );
    const result = await service.linkStudent({
      parentId: 'parent-1',
      studentId: 'student-1',
      relationship: 'MOTHER',
      isPrimary: true,
      schoolId: 'school-1',
    });

    expect(result).toEqual({ id: 'link-1', isPrimary: true });
    expect(validation.validateStudentExists).toHaveBeenCalledWith('student-1', 'school-1');
    expect(tx.parentStudents.updateMany).toHaveBeenCalledWith({
      where: { studentId: 'student-1', schoolId: 'school-1', isPrimary: true },
      data: { isPrimary: false },
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        parentId: 'parent-1',
        studentId: 'student-1',
        schoolId: 'school-1',
        isPrimary: true,
      }),
      tx,
    );
    expect(queryService.invalidateStudentParentsCache).toHaveBeenCalledWith(
      'student-1',
      'school-1',
    );
  });

  it('rejects a relationship slot already used by the student', async () => {
    const prisma = { $transaction: jest.fn() };
    const repository = { create: jest.fn() };
    const validation = {
      validateParentUserExists: jest.fn(),
      validateParentUserBelongsToSchool: jest.fn(),
      validateStudentExists: jest.fn(),
      validateLinkNotExists: jest.fn(),
      validateRelationshipNotExists: jest.fn().mockRejectedValue(new Error('duplicate relationship')),
    };
    const queryService = { invalidateStudentParentsCache: jest.fn() };
    const service = new ParentLinkService(
      prisma as any,
      repository as any,
      validation as any,
      queryService as any,
    );

    await expect(
      service.linkStudent({
        parentId: 'parent-1',
        studentId: 'student-1',
        relationship: 'FATHER',
        schoolId: 'school-1',
      }),
    ).rejects.toThrow('duplicate relationship');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
