import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PartnerSelfService } from './partner-self.service';
import { PartnerStatus } from '@prisma/client';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { PartnerManagementService } from './partner-management.service';

const auth: AuthUserContext = {
  sub: 'partner-user-a',
  schoolId: 'school-a',
  roles: ['Partner'],
  personas: ['Partner'],
  activePersona: 'Partner',
  permissions: ['partners:self:view'],
  tokenVersion: 0,
};

describe('PartnerSelfService', () => {
  it('rejects a missing active link and a school mismatch', async () => {
    const prisma = {
      partners: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const service = new PartnerSelfService(prisma, {} as PartnerManagementService);
    await expect(service.resolveOwnPartner(auth, 'school-a')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.resolveOwnPartner(auth, 'school-b')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects ambiguous active ownership', async () => {
    const rows = [
      {
        id: 'partner-a',
        schoolId: 'school-a',
        userId: auth.sub,
        businessName: 'A',
        displayName: null,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        logoUrl: null,
        contactEmail: null,
        contactPhone: null,
        address: null,
        website: null,
      },
      {
        id: 'partner-b',
        schoolId: 'school-a',
        userId: auth.sub,
        businessName: 'B',
        displayName: null,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        logoUrl: null,
        contactEmail: null,
        contactPhone: null,
        address: null,
        website: null,
      },
    ];
    const prisma = {
      partners: { findMany: jest.fn().mockResolvedValue(rows) },
    } as unknown as PrismaService;
    const service = new PartnerSelfService(prisma, {} as PartnerManagementService);
    await expect(service.resolveOwnPartner(auth, 'school-a')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('does not expose a foreign offer through the self offer detail', async () => {
    const partner = {
      id: 'partner-a',
      schoolId: 'school-a',
      userId: auth.sub,
      businessName: 'A',
      displayName: null,
      businessType: 'TEST',
      status: PartnerStatus.ACTIVE,
      logoUrl: null,
      contactEmail: null,
      contactPhone: null,
      address: null,
      website: null,
    };
    const prisma = {
      partners: { findMany: jest.fn().mockResolvedValue([partner]) },
      partnerOffers: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new PartnerSelfService(prisma, {} as PartnerManagementService);
    await expect(service.offer(auth, 'school-a', 'foreign-offer')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
