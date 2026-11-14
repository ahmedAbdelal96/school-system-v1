import { UserStatus } from '@prisma/client';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import { UserManagementAuthorizationService } from './user-management-authorization.service';

const actor = (overrides: Partial<AuthUserContext> = {}): AuthUserContext => ({
  sub: 'actor-id',
  schoolId: 'school-a',
  roles: ['Admin'],
  personas: [],
  activePersona: '',
  permissions: ['VIEW_USERS', 'CREATE_USERS', 'UPDATE_USERS', 'DELETE_USERS', 'MANAGE_USERS'],
  tokenVersion: 0,
  ...overrides,
});

const target = (
  overrides: Partial<
    Parameters<UserManagementAuthorizationService['assertCanManageTarget']>[1]
  > = {},
) => ({
  id: 'target-id',
  schoolId: 'school-a',
  roleName: 'Teacher',
  status: UserStatus.Active,
  isDeleted: false,
  ...overrides,
});

describe('UserManagementAuthorizationService', () => {
  let service: UserManagementAuthorizationService;

  beforeEach(() => {
    service = new UserManagementAuthorizationService();
  });

  it('allows safe self-profile changes without granting management capabilities', () => {
    expect(() =>
      service.assertCanManageTarget(
        actor({ sub: 'target-id', permissions: [] }),
        target(),
        'profile-update',
      ),
    ).not.toThrow();
  });

  it('rejects self role changes and cross-school management', () => {
    expect(() =>
      service.assertCanManageTarget(actor({ sub: 'target-id' }), target(), 'role-assign'),
    ).toThrow('authorized administrator');

    expect(() =>
      service.assertCanManageTarget(actor(), target({ schoolId: 'school-b' }), 'profile-update'),
    ).toThrow('Cross-school');
  });

  it('requires the effective command permission even when the actor has an Admin role', () => {
    expect(() =>
      service.assertCanManageTarget(
        actor({ permissions: ['VIEW_USERS'] }),
        target(),
        'profile-update',
      ),
    ).toThrow('UPDATE_USERS');
  });

  it('rejects equal-or-higher authority and allows a lower same-school target', () => {
    expect(() =>
      service.assertCanManageTarget(actor(), target({ roleName: 'Admin' }), 'status-update'),
    ).toThrow('equal or higher');

    expect(() => service.assertCanManageTarget(actor(), target(), 'status-update')).not.toThrow();
  });

  it('honors an explicit company-operator permission restriction', () => {
    expect(() =>
      service.assertCanManageTarget(
        actor({ schoolId: null, roles: ['Superadmin'], permissions: ['VIEW_USERS'] }),
        target({ schoolId: 'school-b' }),
        'delete',
      ),
    ).toThrow('DELETE_USERS');
  });

  it('keeps hard-delete behind the same explicit destructive permission', () => {
    expect(() =>
      service.assertCanManageTarget(
        actor({ permissions: ['VIEW_USERS', 'UPDATE_USERS', 'MANAGE_USERS'] }),
        target({ isDeleted: true }),
        'hard-delete',
      ),
    ).toThrow('DELETE_USERS');
  });

  it('requires a school for ordinary account creation but permits explicit company provisioning', () => {
    expect(() => service.assertCanCreate(actor(), undefined, 'Teacher')).toThrow('school context');
    expect(() =>
      service.assertCanCreate(
        actor({ schoolId: null, roles: ['Superadmin'], permissions: ['CREATE_USERS'] }),
        undefined,
        'ITSupport',
      ),
    ).not.toThrow();
  });

  it('keeps current-password changes self-service and active-only', () => {
    expect(() =>
      service.assertCanChangePassword(actor(), target()),
    ).toThrow('self-service only');
    expect(() =>
      service.assertCanChangePassword(
        actor({ sub: 'target-id' }),
        target({ status: UserStatus.Inactive }),
      ),
    ).toThrow('active accounts');
    expect(() =>
      service.assertCanChangePassword(
        actor({ sub: 'target-id' }),
        target({ isDeleted: true }),
      ),
    ).toThrow('active accounts');
  });

  it('keeps administrative password reset behind target lifecycle and management policy', () => {
    expect(() =>
      service.assertCanResetPassword(actor(), target({ status: UserStatus.Inactive })),
    ).toThrow('active accounts');
    expect(() =>
      service.assertCanResetPassword(actor(), target({ roleName: 'Admin' })),
    ).toThrow('equal or higher');
    expect(() =>
      service.assertCanResetPassword(actor(), target({ schoolId: 'school-b' })),
    ).toThrow('Cross-school');
  });
});
