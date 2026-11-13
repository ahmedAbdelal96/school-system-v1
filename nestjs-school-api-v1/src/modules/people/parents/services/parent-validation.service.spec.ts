import { ForbiddenException } from '@nestjs/common';
import { ParentValidationService } from './parent-validation.service';

describe('ParentValidationService school-scoped child access', () => {
  const createService = () => {
    const parentRepositoryMock = {
      findById: jest.fn(),
      schoolExists: jest.fn(),
      getUserWithRole: jest.fn(),
      findByUserAndSchool: jest.fn(),
      userExists: jest.fn(),
    };
    const parentStudentRepositoryMock = {
      findByParentAndStudent: jest.fn(),
      getStudent: jest.fn(),
      countByParentId: jest.fn(),
    };

    return {
      service: new ParentValidationService(
        parentRepositoryMock as any,
        parentStudentRepositoryMock as any,
      ),
      parentStudentRepositoryMock,
    };
  };

  it('validates parent-child access with school scope', async () => {
    const { service, parentStudentRepositoryMock } = createService();
    parentStudentRepositoryMock.findByParentAndStudent.mockResolvedValue({ id: 'link-1' });

    await expect(
      service.validateParentHasChild('parent-user-1', 'student-1', 'school-1'),
    ).resolves.toBeUndefined();

    expect(parentStudentRepositoryMock.findByParentAndStudent).toHaveBeenCalledWith(
      'parent-user-1',
      'student-1',
      'school-1',
    );
  });

  it('rejects parent-child access when school-scoped link is missing', async () => {
    const { service, parentStudentRepositoryMock } = createService();
    parentStudentRepositoryMock.findByParentAndStudent.mockResolvedValue(null);

    await expect(
      service.validateParentHasChild('parent-user-1', 'student-1', 'school-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
