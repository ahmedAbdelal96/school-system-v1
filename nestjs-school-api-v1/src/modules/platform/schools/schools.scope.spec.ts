import { ForbiddenException } from '@nestjs/common';
import { SchoolsController } from './schools.controller';
import { SchoolsService } from './schools.service';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';

describe('school administration scope', () => {
  const actor = (schoolId: string | null, roles: string[]): AuthUserContext => ({
    sub: 'user', schoolId, roles, personas: [], activePersona: '', tokenVersion: 0,
  });
  const mockService = {
    findAll: jest.fn(), findOne: jest.fn(), getStats: jest.fn(),
  };
  let controller: SchoolsController;
  beforeEach(() => {
    jest.clearAllMocks();
    controller = new SchoolsController(mockService as any, {} as any);
  });

  it('restricts a school administrator list to their school', () => {
    controller.findAll({} as any, actor('school-a', ['Admin']));
    expect(mockService.findAll).toHaveBeenCalledWith({}, 'school-a');
  });
  it('allows a company operator to list schools', () => {
    controller.findAll({} as any, actor(null, ['ITSupport']));
    expect(mockService.findAll).toHaveBeenCalledWith({}, undefined);
  });
  it.each(['findOne', 'getStats'] as const)('prevents %s for another school', (method) => {
    expect(() => controller[method]('school-b', actor('school-a', ['Admin']))).toThrow(ForbiddenException);
    expect(mockService[method]).not.toHaveBeenCalled();
    controller[method]('school-a', actor('school-a', ['Admin']));
    expect(mockService[method]).toHaveBeenCalledWith('school-a');
  });
  it('does not treat a school-scoped platform role as company-wide', () => {
    expect(() => controller.findOne('school-b', actor('school-a', ['ITSupport']))).toThrow(ForbiddenException);
  });
  it('rejects an account without a school or platform role', () => {
    expect(() => controller.findAll({} as any, actor(null, ['Admin']))).toThrow(ForbiddenException);
  });

  it('applies school scope to both list and count queries', async () => {
    const prisma = { schools: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
    const logger = { setContext: jest.fn(), log: jest.fn() };
    const service = new SchoolsService(prisma as any, logger as any);
    await service.findAll({} as any, 'school-a');
    expect(prisma.schools.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'school-a' }) }));
    expect(prisma.schools.count).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'school-a' }) }));
  });
});
