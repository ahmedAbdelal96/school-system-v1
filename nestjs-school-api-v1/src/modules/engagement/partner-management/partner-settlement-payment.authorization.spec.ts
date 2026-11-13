import 'reflect-metadata';
import { PartnerManagementController } from './partner-management.controller';

describe('Partner settlement payment authorization', () => {
  it('requires the Finance settlement-pay permission and school scope', () => {
    const handler = PartnerManagementController.prototype.paySettlement;
    const permissions = Reflect.getMetadata('auth:permissions', handler) as string[] | undefined;
    const schoolScoped = Reflect.getMetadata('auth:schoolScoped', handler) as boolean | undefined;

    expect(permissions).toEqual(['partners:settlements:pay']);
    expect(schoolScoped).toBe(true);
    expect(permissions).not.toContain('partners:self:settlements:view');
  });
});
