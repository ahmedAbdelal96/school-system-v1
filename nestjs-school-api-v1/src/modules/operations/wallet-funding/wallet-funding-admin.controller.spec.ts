import 'reflect-metadata';
import { WalletFundingAdminController } from './wallet-funding-admin.controller';

describe('WalletFundingAdminController', () => {
  it('uses admin-only school-scoped auth metadata', () => {
    const roles = Reflect.getMetadata('auth:roles', WalletFundingAdminController) as string[] | undefined;
    const schoolScoped = Reflect.getMetadata('auth:schoolScoped', WalletFundingAdminController) as boolean | undefined;

    expect(roles).toEqual(expect.arrayContaining(['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager']));
    expect(roles).not.toContain('PARENT');
    expect(schoolScoped).toBe(true);
  });
});
