import { ConflictException } from '@nestjs/common';
import { PartnerStatus, PersonaType, RoleType } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuditLogsService } from '../../platform/audit-logs/audit-logs.service';
import { OutboxService } from '../notifications/services/outbox.service';
import { LedgerService } from '../../operations/ledger/ledger.service';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { PartnerManagementService } from './partner-management.service';

const user: AuthUserContext = {
  sub: 'actor-1',
  schoolId: 'school-a',
  roles: ['Admin'],
  personas: ['Staff'],
  activePersona: 'Staff',
  permissions: ['partners:create'],
  tokenVersion: 1,
};

describe('PartnerManagementService', () => {
  it('rejects a duplicate business identity inside the effective school', async () => {
    const prisma = {
      partners: { findFirst: jest.fn().mockResolvedValue({ id: 'existing' }) },
    } as unknown as PrismaService;
    const service = new PartnerManagementService(
      prisma,
      {} as AuditLogsService,
      {} as OutboxService,
      {} as LedgerService,
    );

    await expect(
      service.createPartner({ businessName: 'Same', businessType: 'Bookstore' }, 'school-a', user),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates a school-scoped prospect without requiring a user account', async () => {
    const created = { id: 'partner-1', schoolId: 'school-a', status: PartnerStatus.PROSPECT };
    const tx = {
      partners: { create: jest.fn().mockResolvedValue(created) },
      partnerHistory: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      partners: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(created),
      },
      $transaction: jest.fn(async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
    } as unknown as PrismaService;
    const audit = {
      logUserAction: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditLogsService;
    const service = new PartnerManagementService(
      prisma,
      audit,
      {} as OutboxService,
      {} as LedgerService,
    );

    await service.createPartner(
      { businessName: 'New Partner', businessType: 'Bookstore' },
      'school-a',
      user,
    );

    expect(tx.partners.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          schoolId: 'school-a',
          status: PartnerStatus.PROSPECT,
        }),
      }),
    );
    expect(tx.partners.create.mock.calls[0][0].data).not.toHaveProperty('userId');
  });

  it('links only a same-school Partner-role account and makes its Partner persona primary', async () => {
    const partner = {
      id: 'partner-1',
      schoolId: 'school-a',
      userId: null,
      status: PartnerStatus.ACTIVE,
    };
    const updated = { ...partner, userId: 'partner-user' };
    const tx = {
      userPersonas: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        upsert: jest.fn().mockResolvedValue({}),
      },
      partners: { update: jest.fn().mockResolvedValue(updated) },
      partnerHistory: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      partners: {
        findFirst: jest.fn().mockResolvedValueOnce(partner).mockResolvedValueOnce(null),
      },
      users: {
        findFirst: jest.fn().mockResolvedValue({ roles: { name: RoleType.Partner } }),
      },
      $transaction: jest.fn(async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
    } as unknown as PrismaService;
    const audit = {
      logUserAction: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditLogsService;
    const service = new PartnerManagementService(
      prisma,
      audit,
      {} as OutboxService,
      {} as LedgerService,
    );

    await service.linkPartnerAccount('partner-1', 'partner-user', 'school-a', user);

    expect(tx.userPersonas.updateMany).toHaveBeenCalledWith({
      where: { userId: 'partner-user', schoolId: 'school-a', isPrimary: true },
      data: { isPrimary: false },
    });
    expect(tx.userPersonas.upsert).toHaveBeenCalledWith({
      where: {
        userId_type_schoolId: {
          userId: 'partner-user',
          type: PersonaType.Partner,
          schoolId: 'school-a',
        },
      },
      update: { isPrimary: true },
      create: {
        userId: 'partner-user',
        schoolId: 'school-a',
        type: PersonaType.Partner,
        isPrimary: true,
      },
    });
  });
});
