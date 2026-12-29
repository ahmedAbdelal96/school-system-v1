import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AnnouncementsEventsService } from './announcements-events.service';

describe('Legacy announcement management authorization', () => {
  const logger = { setContext: jest.fn(), log: jest.fn(), error: jest.fn() };
  const owner = { id: 'owner', schoolId: 'school', roles: ['Teacher'] };
  const other = { id: 'other', schoolId: 'school', roles: ['Teacher'] };
  const admin = { id: 'admin', schoolId: 'school', roles: ['Admin'] };
  const announcement = { id: 'announcement', schoolId: 'school', createdBy: owner.id, title: 'Title', content: 'Content', schools: { name: 'School' } };
  let prisma: any;
  let service: AnnouncementsEventsService;

  beforeEach(() => {
    prisma = { announcements: { findFirst: jest.fn().mockResolvedValue(announcement), update: jest.fn().mockResolvedValue(announcement), delete: jest.fn(), create: jest.fn().mockResolvedValue(announcement) }, classes: { count: jest.fn() }, students: { count: jest.fn() }, users: { count: jest.fn() } };
    service = new AnnouncementsEventsService(prisma, logger as any);
  });

  it.each(['update', 'remove', 'publish', 'archive'] as const)('denies a different teacher attempting %s', async (action) => {
    const calls = { update: () => service.updateAnnouncement('announcement', {}, other), remove: () => service.removeAnnouncement('announcement', other), publish: () => service.publishAnnouncement('announcement', other), archive: () => service.archiveAnnouncement('announcement', other) };
    await expect(calls[action]()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.announcements.update).not.toHaveBeenCalled();
    expect(prisma.announcements.delete).not.toHaveBeenCalled();
  });

  it('scopes the lookup to the current school and rejects a missing record', async () => {
    prisma.announcements.findFirst.mockResolvedValue(null);
    await expect(service.updateAnnouncement('announcement', {}, other)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.announcements.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school' }) }));
  });

  it.each([owner, admin])('archives without deleting for an allowed actor', async (actor) => {
    await service.archiveAnnouncement('announcement', actor);
    expect(prisma.announcements.update).toHaveBeenCalledWith(expect.objectContaining({ data: { announcementStatus: 'Archived' } }));
    expect(prisma.announcements.delete).not.toHaveBeenCalled();
  });

  it('persists the creator and rejects targets outside the current school', async () => {
    prisma.classes.count.mockResolvedValue(0);
    await expect(service.createAnnouncement({ title: 'Title', content: 'Content', targetAudience: { classes: ['other-school-class'] } } as any, owner)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.announcements.create).not.toHaveBeenCalled();
    prisma.classes.count.mockResolvedValue(1);
    await service.createAnnouncement({ title: 'Title', content: 'Content', targetAudience: { classes: ['class'] } } as any, owner);
    expect(prisma.announcements.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ schoolId: 'school', createdBy: 'owner' }) }));
  });
});
