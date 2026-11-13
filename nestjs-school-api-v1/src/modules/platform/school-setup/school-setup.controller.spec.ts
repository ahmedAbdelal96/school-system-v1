import { ForbiddenException } from '@nestjs/common';
import { SchoolSetupController } from './school-setup.controller';

describe('SchoolSetupController', () => {
  const service = { get: jest.fn(), save: jest.fn(), complete: jest.fn() } as any;
  const controller = new SchoolSetupController(service);

  it('rejects a school user targeting another school', async () => {
    await expect(controller.get('school-b', 'school-a')).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.get).not.toHaveBeenCalled();
  });

  it('passes the authenticated school to the setup service', async () => {
    service.get.mockResolvedValue({ ready: false });
    await expect(controller.get('school-a', 'school-a')).resolves.toEqual({ ready: false });
    expect(service.get).toHaveBeenCalledWith('school-a');
  });
});
