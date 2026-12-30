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

  it('distinguishes no context from an explicit system bypass', async () => {
    expect(service.hasContext()).toBe(false);
    expect(service.isBypassed()).toBe(false);

    await service.runAsSystem(async () => {
      expect(service.hasContext()).toBe(true);
      expect(service.getSchoolId()).toBeNull();
      expect(service.isBypassed()).toBe(true);
    });

    await service.runWithoutEnforcement(async () => {
      expect(service.hasContext()).toBe(true);
      expect(service.isBypassed()).toBe(true);
    });
  });

  it('binds a lazy thenable (PrismaPromise-like) to the context it was created under', async () => {
    // Mimics PrismaPromise: not a Promise instance, work runs on then().
    const lazyQuery = () => ({
      then: (onFulfilled: (value: string | null) => unknown) =>
        Promise.resolve().then(() => onFulfilled(service.getSchoolId())),
    });

    const pending = service.run('school-1', () => lazyQuery());
    // Awaited outside the context scope: must still execute as school-1.
    await expect(pending).resolves.toBe('school-1');
    // And the context must not leak into the caller after the await.
    expect(service.hasContext()).toBe(false);
  });

  it('binds a lazy thenable returned from a bypass to that bypass', async () => {
    const lazyQuery = () => ({
      then: (onFulfilled: (value: boolean) => unknown) =>
        Promise.resolve().then(() => onFulfilled(service.isBypassed())),
    });

    const pending = service.runWithoutEnforcement(() => lazyQuery(), 'test');
    await expect(pending).resolves.toBe(true);
    expect(service.isBypassed()).toBe(false);
    expect(service.hasContext()).toBe(false);
  });
});
