import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AnnouncementsEventsService } from '../../src/modules/engagement/announcements-events/announcements-events.service';

config({ path: '.env', override: true });
const run = process.env.RUN_LOCAL_ANNOUNCEMENT_TEST === 'true' ? describe : describe.skip;

run('Legacy announcement ownership on local PostgreSQL', () => {
  const prisma = new PrismaClient();
  let id: string;
  let owner: { id: string; schoolId: string; roles: string[] };
  const logger = { setContext() {}, log() {}, error() {} };
  const service = new AnnouncementsEventsService(prisma as any, logger as any);

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw new Error('Expected local development database');
    const user = await prisma.users.findFirstOrThrow({ where: { schoolId: { not: null }, isDeleted: false }, select: { id: true, schoolId: true } });
    owner = { id: user.id, schoolId: user.schoolId!, roles: ['Teacher'] };
    const record = await prisma.announcements.create({ data: { schoolId: owner.schoolId, createdBy: owner.id, title: 'Local ownership test', content: 'Local test' } });
    id = record.id;
  });

  afterAll(async () => {
    if (id) await prisma.announcements.deleteMany({ where: { id, schoolId: owner.schoolId } });
    await prisma.$disconnect();
  });

  it('denies a non-owner and a different school, then archives without deleting for the owner', async () => {
    await expect(service.updateAnnouncement(id, { title: 'Denied' }, { ...owner, id: 'other' })).rejects.toBeInstanceOf(ForbiddenException);
    const other = await prisma.schools.findFirstOrThrow({ where: { id: { not: owner.schoolId } }, select: { id: true } });
    await expect(service.updateAnnouncement(id, { title: 'Denied' }, { ...owner, schoolId: other.id })).rejects.toBeInstanceOf(NotFoundException);
    const result = await service.archiveAnnouncement(id, owner);
    expect(result.status).toBe('Archived');
    const stored = await prisma.announcements.findUniqueOrThrow({ where: { id } });
    expect(stored.announcementStatus).toBe('Archived');
    expect(stored.isDeleted).toBe(false);
    const published = await service.publishAnnouncement(id, owner);
    expect(published.status).toBe('Published');
    await service.removeAnnouncement(id, owner);
    expect((await prisma.announcements.findUniqueOrThrow({ where: { id } })).isDeleted).toBe(true);
  });
});
