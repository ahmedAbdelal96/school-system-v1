import { ForbiddenException } from '@nestjs/common';
import { AnnouncementService } from './announcement.service';

describe('AnnouncementService management permissions', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const prismaMock = {
      $transaction: jest.fn(async (cb: any) => cb({})),
    };
    const repositoryMock = {
      update: jest.fn(),
      create: jest.fn(),
      softDelete: jest.fn(),
      restore: jest.fn(),
      setPinned: jest.fn(),
      hardDelete: jest.fn(),
    };
    const validationServiceMock = {
      validateUpdate: jest.fn(),
      validateExists: jest.fn(),
      validateCanDelete: jest.fn(),
      validatePriorityForType: jest.fn(),
      validateCreate: jest.fn(),
    };

    const service = new AnnouncementService(
      prismaMock as any,
      repositoryMock as any,
      validationServiceMock as any,
      loggerMock as any,
    );

    return { service, repositoryMock, validationServiceMock };
  };

  it('rejects teacher update when announcement belongs to another creator', async () => {
    const { service, validationServiceMock } = createService();
    validationServiceMock.validateUpdate.mockResolvedValue({
      id: 'ann-1',
      createdBy: 'owner-user-1',
    });

    await expect(
      service.update(
        'ann-1',
        'school-1',
        { title: 'Updated' },
        { id: 'teacher-user-2', roles: ['Teacher'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows admin update regardless of creator', async () => {
    const { service, repositoryMock, validationServiceMock } = createService();
    validationServiceMock.validateUpdate.mockResolvedValue({
      id: 'ann-1',
      createdBy: 'owner-user-1',
    });
    repositoryMock.update.mockResolvedValue({ id: 'ann-1', title: 'Updated' });

    const result = await service.update(
      'ann-1',
      'school-1',
      { title: 'Updated' },
      { id: 'admin-user-1', roles: ['Admin'] },
    );

    expect(result.id).toBe('ann-1');
    expect(repositoryMock.update).toHaveBeenCalled();
  });
});
