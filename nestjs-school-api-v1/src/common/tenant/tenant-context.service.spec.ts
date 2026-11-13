import { TenantContextService } from './tenant-context.service';

describe('TenantContextService', () => {
  let service: TenantContextService;

  beforeEach(() => {
    service = new TenantContextService();
  });

  it('stores and exposes school context for the current async flow', async () => {
    await service.run('school-1', async () => {
      expect(service.getSchoolId()).toBe('school-1');
      expect(service.isBypassed()).toBe(false);
    });
  });

  it('can temporarily bypass enforcement within the same async flow', async () => {
    await service.run('school-1', async () => {
      await service.runWithoutEnforcement(async () => {
        expect(service.getSchoolId()).toBe('school-1');
        expect(service.isBypassed()).toBe(true);
      });

      expect(service.isBypassed()).toBe(false);
    });
  });
});
