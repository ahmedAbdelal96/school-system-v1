import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { NfcService } from './nfc.service';

describe('NfcService', () => {
  const createPrismaMock = () => ({
    deviceEvents: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    attendance: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    nfcTags: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    studentCardLifecycleEvents: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    nfcScanResolutionSnapshots: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    cardUsageLogs: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $executeRaw: jest.fn(async () => undefined),
  });

  const makePrismaMock = () => {
    const prismaMock: any = createPrismaMock();
    prismaMock.$transaction = jest.fn(async (arg: any) => {
      if (typeof arg === 'function') {
        return arg(prismaMock);
      }

      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }

      return arg;
    });
    return prismaMock;
  };

  const createService = () => {
    const prismaMock: any = makePrismaMock();
    const attendanceConcurrencyMock = {
      lockStudentsForUpdate: jest.fn().mockResolvedValue(undefined),
    };
    const service = new NfcService(prismaMock, attendanceConcurrencyMock as any);
    return { service, prismaMock };
  };

  it('creates a tag', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findUnique.mockResolvedValue(null);
    prismaMock.nfcTags.create.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: null,
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'UNASSIGNED',
      issuedAt: new Date('2026-04-29T00:00:00.000Z'),
      assignedAt: null,
      activatedAt: null,
      deactivatedAt: null,
      brokenAt: null,
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date('2026-04-29T00:00:00.000Z'),
      updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    });
    prismaMock.studentCardLifecycleEvents.create.mockResolvedValue({
      id: 'lifecycle-1',
    });

    const result = await service.createTag('school-1', 'user-1', {
      tagUid: 'CARD-2026-0001',
    } as any);

    expect(result.tagUid).toBe('CARD-2026-0001');
    expect(result.status).toBe('UNASSIGNED');
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          schoolId: 'school-1',
          tagId: 'tag-1',
          eventType: 'ISSUED',
        }),
      }),
    );
  });

  it('lists assignable students for the current school without requiring current-year placement', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students.count.mockResolvedValue(1);
    prismaMock.students.findMany.mockResolvedValue([
      {
        id: 'student-1',
        studentCode: 'STU-001',
        status: 'Active',
        users: { fullName: 'Student One', nameAr: 'طالب واحد' },
        gradeLevels: { name: 'Grade 1', nameAr: 'الصف الأول' },
        classes: { name: 'Class A', nameAr: 'فصل أ' },
      },
    ]);

    const result = await service.listAssignableStudents('school-1', {
      page: 1,
      limit: 20,
      search: 'STU-001',
    });

    expect(prismaMock.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-1',
          isDeleted: false,
          status: { in: ['Active', 'Inactive', 'Suspended'] },
          nfcTags: { none: { schoolId: 'school-1', status: 'ACTIVE' } },
          OR: expect.arrayContaining([
            { studentCode: { contains: 'STU-001', mode: 'insensitive' } },
          ]),
        }),
        skip: 0,
        take: 20,
        orderBy: [{ studentCode: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(result.data).toEqual([
      expect.objectContaining({ id: 'student-1', studentCode: 'STU-001', nameAr: 'طالب واحد' }),
    ]);
    expect(result.meta).toEqual({ total: 1, page: 1, limit: 20, totalPages: 1 });
  });

  it('rejects duplicate UIDs', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findUnique.mockResolvedValue({
      id: 'tag-1',
      tagUid: 'CARD-2026-0001',
      schoolId: 'school-1',
    });

    await expect(
      service.createTag('school-1', 'user-1', { tagUid: 'CARD-2026-0001' } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('assigns a tag to a student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValueOnce({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: null,
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'UNASSIGNED',
      issuedAt: new Date(),
      assignedAt: null,
      activatedAt: null,
      deactivatedAt: null,
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValueOnce({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.nfcTags.findFirst.mockResolvedValueOnce(null);
    prismaMock.studentCardLifecycleEvents.create.mockResolvedValue({ id: 'lifecycle-assign-1' });
    prismaMock.nfcTags.update.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date('2026-04-29T00:00:00.000Z'),
      activatedAt: new Date('2026-04-29T00:00:00.000Z'),
      deactivatedAt: null,
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.assignTag(
      'school-1',
      'tag-1',
      { studentId: 'student-1' } as any,
      'user-1',
    );

    expect(result.status).toBe('ACTIVE');
    expect(result.studentId).toBe('student-1');
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ data: expect.objectContaining({ eventType: 'ASSIGNED' }) }),
    );
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ data: expect.objectContaining({ eventType: 'ACTIVATED' }) }),
    );
  });

  it('rejects assigning a tag to a student from another school', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValueOnce({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: null,
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'UNASSIGNED',
      issuedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.assignTag('school-1', 'tag-1', { studentId: 'student-2' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a second active tag for the same student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValueOnce({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'INACTIVE',
      issuedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValueOnce({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.nfcTags.findFirst.mockResolvedValueOnce({
      id: 'tag-2',
      schoolId: 'school-1',
      studentId: 'student-1',
      status: 'ACTIVE',
    });

    await expect(
      service.assignTag('school-1', 'tag-1', { studentId: 'student-1' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('prevents active use when tag is lost', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'LOST',
      issuedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(service.activateTag('school-1', 'tag-1', 'user-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('marks a tag as broken and records the lifecycle event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      deactivatedAt: null,
      brokenAt: null,
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.nfcTags.update.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'BROKEN',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      deactivatedAt: new Date(),
      brokenAt: new Date('2026-04-29T21:00:00.000Z'),
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.studentCardLifecycleEvents.create.mockResolvedValue({ id: 'lifecycle-broken' });

    const result = await service.markBroken('school-1', 'tag-1', 'user-1');

    expect(result.status).toBe('BROKEN');
    expect(result.brokenAt).toBe('2026-04-29T21:00:00.000Z');
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventType: 'BROKEN',
        }),
      }),
    );
  });

  it.each(['ACTIVE', 'BROKEN', 'LOST', 'STOLEN'])('replaces a %s tag with a new active tag', async (oldStatus) => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'tag-old') {
        return {
          id: 'tag-old',
          schoolId: 'school-1',
          studentId: 'student-1',
          previousStudentId: null,
          tagUid: 'CARD-2026-0001',
          status: oldStatus,
          issuedAt: new Date(),
          assignedAt: new Date(),
          activatedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      if (where?.studentId === 'student-1' && where?.status === 'ACTIVE') {
        return null;
      }

      return null;
    });
    prismaMock.nfcTags.findUnique.mockResolvedValue(null);
    prismaMock.nfcTags.create.mockResolvedValue({
      id: 'tag-new',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: 'student-1',
      tagUid: 'CARD-2026-0002',
      status: 'ACTIVE',
      issuedAt: new Date('2026-04-29T00:00:00.000Z'),
      assignedAt: new Date('2026-04-29T00:00:00.000Z'),
      activatedAt: new Date('2026-04-29T00:00:00.000Z'),
      deactivatedAt: null,
      lostAt: null,
      stolenAt: null,
      replacedAt: null,
      replacedByTagId: null,
      createdAt: new Date('2026-04-29T00:00:00.000Z'),
      updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    });
    prismaMock.nfcTags.update.mockResolvedValue({
      id: 'tag-old',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: 'student-1',
      tagUid: 'CARD-2026-0001',
      status: 'REPLACED',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      deactivatedAt: new Date('2026-04-29T00:00:00.000Z'),
      lostAt: null,
      stolenAt: null,
      replacedAt: new Date('2026-04-29T00:00:00.000Z'),
      replacedByTagId: 'tag-new',
      createdAt: new Date(),
      updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    });

    const result = await service.replaceTag(
      'school-1',
      'tag-old',
      { newTagUid: 'CARD-2026-0002' } as any,
      'user-1',
    );

    expect(result.oldTag.status).toBe('REPLACED');
    expect(result.newTag.status).toBe('ACTIVE');
    expect(result.newTag.tagUid).toBe('CARD-2026-0002');
    expect(prismaMock.studentCardLifecycleEvents.create).toHaveBeenCalledTimes(4);
  });

  it('rejects replacing a tag that was replaced while waiting for its student lock', async () => {
    const { service, prismaMock } = createService();
    prismaMock.nfcTags.findFirst
      .mockResolvedValueOnce({ id: 'tag-old', schoolId: 'school-1', studentId: 'student-1', status: 'ACTIVE' })
      .mockResolvedValueOnce({ id: 'tag-old', schoolId: 'school-1', studentId: 'student-1', status: 'REPLACED', replacedByTagId: 'other-tag' });
    await expect(service.replaceTag('school-1', 'tag-old', { newTagUid: 'CARD-NEW' } as any))
      .rejects.toThrow('already replaced');
    expect(prismaMock.nfcTags.create).not.toHaveBeenCalled();
  });

  it('returns the current active card for a student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date('2026-04-29T00:00:00.000Z'),
      activatedAt: new Date('2026-04-29T00:00:00.000Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.getStudentCurrentCard('school-1', 'student-1');

    expect(result.tagUid).toBe('CARD-2026-0001');
    expect(result.status).toBe('ACTIVE');
    expect(result.assignedAt).toBe('2026-04-29T00:00:00.000Z');
  });

  it('returns the student card lifecycle history', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.studentCardLifecycleEvents.count.mockResolvedValue(2);
    prismaMock.studentCardLifecycleEvents.findMany.mockResolvedValue([
      {
        id: 'evt-2',
        schoolId: 'school-1',
        tagId: 'tag-1',
        studentId: 'student-1',
        previousTagId: null,
        newTagId: null,
        eventType: 'ACTIVATED',
        eventAt: new Date('2026-04-29T10:00:00.000Z'),
        reason: 'Activated',
        metadata: null,
        createdBy: 'user-1',
        createdAt: new Date('2026-04-29T10:00:00.000Z'),
      },
      {
        id: 'evt-1',
        schoolId: 'school-1',
        tagId: 'tag-1',
        studentId: 'student-1',
        previousTagId: null,
        newTagId: null,
        eventType: 'ASSIGNED',
        eventAt: new Date('2026-04-29T09:00:00.000Z'),
        reason: 'Assigned',
        metadata: null,
        createdBy: 'user-1',
        createdAt: new Date('2026-04-29T09:00:00.000Z'),
      },
    ]);

    const result = await service.getStudentCardHistory('school-1', 'student-1', {
      page: 1,
      limit: 10,
    } as any);

    expect(result.total).toBe(2);
    expect(result.items[0].eventType).toBe('ACTIVATED');
    expect(result.items[1].eventType).toBe('ASSIGNED');
  });

  it('returns lifecycle history for a tag', async () => {
    const { service, prismaMock } = createService();

    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.studentCardLifecycleEvents.count.mockResolvedValue(1);
    prismaMock.studentCardLifecycleEvents.findMany.mockResolvedValue([
      {
        id: 'evt-1',
        schoolId: 'school-1',
        tagId: 'tag-1',
        studentId: 'student-1',
        previousTagId: null,
        newTagId: null,
        eventType: 'ISSUED',
        eventAt: new Date('2026-04-29T08:00:00.000Z'),
        reason: 'Issued',
        metadata: null,
        createdBy: 'user-1',
        createdAt: new Date('2026-04-29T08:00:00.000Z'),
      },
    ]);

    const result = await service.getTagLifecycleHistory('school-1', 'tag-1', {
      page: 1,
      limit: 10,
    } as any);

    expect(result.total).toBe(1);
    expect(result.items[0].eventType).toBe('ISSUED');
  });

  it('returns the unified usage timeline filtered by student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.cardUsageLogs.count.mockResolvedValue(2);
    prismaMock.cardUsageLogs.findMany.mockResolvedValue([
      {
        id: 'usage-2',
        schoolId: 'school-1',
        eventId: 'event-2',
        deviceId: 'device-2',
        studentId: 'student-1',
        tagId: 'tag-1',
        tagUid: 'CARD-2026-0001',
        usageType: 'CAFETERIA_PURCHASE',
        locationType: 'Cafeteria',
        locationId: null,
        locationName: 'Main Cafeteria',
        occurredAt: new Date('2026-04-29T12:00:00.000Z'),
        relatedAttendanceId: null,
        relatedOrderId: 'order-1',
        payloadSnapshot: null,
        createdAt: new Date('2026-04-29T12:00:01.000Z'),
      },
      {
        id: 'usage-1',
        schoolId: 'school-1',
        eventId: 'event-1',
        deviceId: 'device-1',
        studentId: 'student-1',
        tagId: 'tag-1',
        tagUid: 'CARD-2026-0001',
        usageType: 'GATE_ENTRY',
        locationType: 'SchoolGate',
        locationId: null,
        locationName: 'Main Gate',
        occurredAt: new Date('2026-04-29T08:00:00.000Z'),
        relatedAttendanceId: 'attendance-1',
        relatedOrderId: null,
        payloadSnapshot: null,
        createdAt: new Date('2026-04-29T08:00:01.000Z'),
      },
    ]);

    const result = await service.getUsageTimeline('school-1', {
      studentId: 'student-1',
      page: 1,
      limit: 10,
    } as any);

    expect(result.total).toBe(2);
    expect(result.items[0].usageType).toBe('CAFETERIA_PURCHASE');
    expect(result.items[1].usageType).toBe('GATE_ENTRY');
  });

  it('returns the immutable scan snapshot', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ status: 'PROCESSED' }));
    prismaMock.nfcScanResolutionSnapshots.findFirst.mockResolvedValue({
      id: 'snapshot-1',
      schoolId: 'school-1',
      eventId: 'event-1',
      deviceId: 'device-1',
      tagId: 'tag-old',
      tagUid: 'CARD-2026-0001',
      studentId: 'student-1',
      status: 'RESOLVED',
      resolvedAt: new Date('2026-04-29T20:56:00.000Z'),
      payloadSnapshot: { tagUid: 'CARD-2026-0001' },
      resolutionSnapshot: null,
      tagSnapshot: {
        id: 'tag-old',
        schoolId: 'school-1',
        studentId: 'student-1',
        previousStudentId: null,
        tagUid: 'CARD-2026-0001',
        status: 'ACTIVE',
        issuedAt: new Date(),
        assignedAt: new Date(),
        activatedAt: new Date(),
        deactivatedAt: null,
        lostAt: null,
        stolenAt: null,
        replacedAt: null,
        replacedByTagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      studentSnapshot: {
        id: 'student-1',
        schoolId: 'school-1',
        userId: 'user-student-1',
        gradeLevelId: 'grade-1',
        classId: 'class-1',
        status: 'ACTIVE',
      },
      errorReason: null,
      createdAt: new Date('2026-04-29T20:56:00.000Z'),
    });

    const result = await service.getNfcScanEventSnapshot('school-1', 'event-1');

    expect(result.tag?.tagUid).toBe('CARD-2026-0001');
    expect(result.student?.id).toBe('student-1');
    expect(result.status).toBe('PROCESSED');
  });

  it('blocks cross-school card history access', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue(null);

    await expect(
      service.getStudentCardHistory('school-1', 'student-2', { page: 1, limit: 10 } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('serializes concurrent tag assignment for the same student', async () => {
    const { service, prismaMock } = createService();
    let studentHasActiveTag = false;

    prismaMock.$executeRaw.mockResolvedValue(undefined);

    prismaMock.nfcTags.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'tag-1') {
        return {
          id: 'tag-1',
          schoolId: 'school-1',
          studentId: null,
          previousStudentId: null,
          tagUid: 'CARD-2026-0001',
          status: 'UNASSIGNED',
          issuedAt: new Date(),
          assignedAt: null,
          activatedAt: null,
          deactivatedAt: null,
          lostAt: null,
          stolenAt: null,
          replacedAt: null,
          replacedByTagId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      if (where?.studentId === 'student-1' && where?.status === 'ACTIVE') {
        return studentHasActiveTag
          ? {
              id: 'tag-active',
              schoolId: 'school-1',
              studentId: 'student-1',
              previousStudentId: null,
              tagUid: 'CARD-2026-9999',
              status: 'ACTIVE',
              issuedAt: new Date(),
              assignedAt: new Date(),
              activatedAt: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          : null;
      }

      return null;
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
    });
    prismaMock.nfcTags.update.mockImplementation(async ({ data }: any) => {
      studentHasActiveTag = data.status === 'ACTIVE';
      return {
        id: 'tag-1',
        schoolId: 'school-1',
        studentId: 'student-1',
        previousStudentId: null,
        tagUid: 'CARD-2026-0001',
        status: data.status,
        issuedAt: new Date(),
        assignedAt: new Date(),
        activatedAt: new Date(),
        deactivatedAt: null,
        lostAt: null,
        stolenAt: null,
        replacedAt: null,
        replacedByTagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    });

    const firstResult = await service.assignTag(
      'school-1',
      'tag-1',
      { studentId: 'student-1' } as any,
      'user-1',
    );

    await expect(
      service.assignTag('school-1', 'tag-1', { studentId: 'student-1' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(firstResult.status).toBe('ACTIVE');
    expect(prismaMock.$executeRaw).toHaveBeenCalled();
  });

  const makeScanEvent = (overrides: any = {}) => ({
    id: 'event-1',
    schoolId: 'school-1',
    deviceId: 'device-1',
    device: { id: 'device-1', deviceUid: 'gate-reader-01', status: 'ACTIVE', schoolId: 'school-1' },
    eventType: 'NFC_SCAN',
    externalEventId: 'scan-1',
    occurredAt: new Date('2026-04-29T20:55:00.000Z'),
    receivedAt: new Date('2026-04-29T20:55:01.000Z'),
    payload: { tagUid: 'CARD-2026-0001' },
    status: 'RECEIVED',
    idempotencyKey: 'gate-reader-01:scan-1',
    errorReason: null,
    processedAt: null,
    createdAt: new Date('2026-04-29T20:55:01.000Z'),
    ...overrides,
  });

  it('resolves an active NFC scan event to a student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent());
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });
    prismaMock.nfcScanResolutionSnapshots.findFirst.mockResolvedValueOnce(null);
    prismaMock.nfcScanResolutionSnapshots.create.mockImplementation(async ({ data }: any) => ({
      id: 'snapshot-1',
      ...data,
    }));
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.resolveNfcScanEvent('school-1', 'event-1', { userId: 'user-1' });

    expect(result.status).toBe('PROCESSED');
    expect(result.tag?.tagUid).toBe('CARD-2026-0001');
    expect(result.student?.id).toBe('student-1');
    expect(prismaMock.nfcScanResolutionSnapshots.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventId: 'event-1',
          status: 'RESOLVED',
          tagUid: 'CARD-2026-0001',
          studentId: 'student-1',
        }),
      }),
    );
  });

  it('returns the stored scan snapshot even if the current card assignment changes later', async () => {
    const { service, prismaMock } = createService();

    const snapshot = {
      id: 'snapshot-1',
      schoolId: 'school-1',
      eventId: 'event-1',
      deviceId: 'device-1',
      tagId: 'tag-old',
      tagUid: 'CARD-2026-0001',
      studentId: 'student-1',
      status: 'RESOLVED',
      resolvedAt: new Date('2026-04-29T20:56:00.000Z'),
      payloadSnapshot: { tagUid: 'CARD-2026-0001' },
      resolutionSnapshot: {
        tag: { id: 'tag-old', tagUid: 'CARD-2026-0001', studentId: 'student-1', status: 'ACTIVE' },
        student: {
          id: 'student-1',
          schoolId: 'school-1',
          userId: 'user-student-1',
          gradeLevelId: 'grade-1',
          classId: 'class-1',
          status: 'ACTIVE',
        },
        reason: null,
      },
      tagSnapshot: {
        id: 'tag-old',
        tagUid: 'CARD-2026-0001',
        studentId: 'student-1',
        status: 'ACTIVE',
      },
      studentSnapshot: {
        id: 'student-1',
        schoolId: 'school-1',
        userId: 'user-student-1',
        gradeLevelId: 'grade-1',
        classId: 'class-1',
        status: 'ACTIVE',
      },
      errorReason: null,
      createdAt: new Date('2026-04-29T20:56:00.000Z'),
    };

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({ status: 'PROCESSED', processedAt: snapshot.resolvedAt }),
    );
    prismaMock.nfcScanResolutionSnapshots.findFirst.mockResolvedValue(snapshot);
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-new',
      schoolId: 'school-1',
      studentId: 'student-2',
      tagUid: 'CARD-2026-9999',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-2',
      schoolId: 'school-1',
      userId: 'user-student-2',
      gradeLevelId: 'grade-2',
      classId: 'class-2',
      status: 'ACTIVE',
    });

    const result = await service.getNfcScanEventResolution('school-1', 'event-1');

    expect(result.tag?.tagUid).toBe('CARD-2026-0001');
    expect(result.student?.id).toBe('student-1');
  });

  it('fails when tagUid is missing', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({ payload: { readerLocation: 'gate-1' } }),
    );
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'FAILED',
        errorReason: 'Missing tagUid in NFC scan payload',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.resolveNfcScanEvent('school-1', 'event-1', { userId: 'user-1' });

    expect(result.status).toBe('FAILED');
    expect(result.errorReason).toContain('Missing tagUid');
  });

  it('rejects gate attendance for an inactive device', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({
        device: {
          id: 'device-1',
          deviceUid: 'gate-reader-01',
          status: 'INACTIVE',
          schoolId: 'school-1',
        },
        status: 'RECEIVED',
      }),
    );

    await expect(
      service.applyGateAttendance('school-1', 'event-1', { direction: 'ENTRY' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.attendance.create).not.toHaveBeenCalled();
  });

  it('fails when the tag is unknown', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent());
    prismaMock.nfcTags.findFirst.mockResolvedValue(null);
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'FAILED',
        errorReason: 'NFC tag with UID "CARD-2026-0001" not found',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.resolveNfcScanEvent('school-1', 'event-1', { userId: 'user-1' });

    expect(result.status).toBe('FAILED');
    expect(result.errorReason).toContain('not found');
  });

  it('fails when tag is inactive or lost', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent());
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      tagUid: 'CARD-2026-0001',
      status: 'INACTIVE',
    });
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'FAILED',
        errorReason: 'NFC tag "CARD-2026-0001" is not active',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.resolveNfcScanEvent('school-1', 'event-1', { userId: 'user-1' });

    expect(result.status).toBe('FAILED');
    expect(result.errorReason).toContain('not active');
  });

  it('rejects wrong event type', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ eventType: 'GATE_ENTRY' }));

    await expect(
      service.resolveNfcScanEvent('school-1', 'event-1', { userId: 'user-1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns an already processed event safely', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });

    const result = await service.getNfcScanEventResolution('school-1', 'event-1');

    expect(result.status).toBe('PROCESSED');
    expect(result.tag?.tagUid).toBe('CARD-2026-0001');
    expect(result.student?.id).toBe('student-1');
  });

  it('allows retry for a failed event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({ status: 'FAILED', errorReason: 'previous fail' }),
    );
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });

    const result = await service.resolveNfcScanEvent('school-1', 'event-1', {
      retry: true,
      userId: 'user-1',
    });

    expect(result.status).toBe('PROCESSED');
    expect(prismaMock.deviceEvents.update).toHaveBeenCalled();
  });

  it('creates an entry attendance from an NFC scan event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ status: 'RECEIVED' }));
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockResolvedValue({
      id: 'attendance-1',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      contextType: 'DAILY_MOVEMENT',
      timetableId: null,
      attendanceDate: new Date('2026-04-29T00:00:00.000Z'),
      eventType: 'CheckIn',
      timestamp: new Date('2026-04-29T20:55:00.000Z'),
      locationType: 'SchoolGate',
      locationId: null,
      locationName: 'Main Gate',
      method: 'NFC',
      deviceId: 'device-1',
      recordedBy: 'user-1',
      sourceDeviceEventId: 'event-1',
      note: 'Morning entry',
      status: 'Present',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-04-29T20:56:00.000Z'),
      updatedAt: new Date('2026-04-29T20:56:00.000Z'),
    });
    prismaMock.cardUsageLogs.findUnique.mockResolvedValue(null);
    prismaMock.cardUsageLogs.create.mockResolvedValue({ id: 'usage-1' });
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.applyGateAttendance(
      'school-1',
      'event-1',
      { direction: 'ENTRY', note: 'Morning entry' } as any,
      'user-1',
    );

    expect(result.id).toBe('attendance-1');
    expect(result.sourceDeviceEventId).toBe('event-1');
    expect(result.status).toBe('Present');
    expect(prismaMock.attendance.create).toHaveBeenCalled();
    expect(prismaMock.cardUsageLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventId: 'event-1',
          usageType: 'GATE_ENTRY',
          relatedAttendanceId: 'attendance-1',
        }),
      }),
    );
    expect(prismaMock.deviceEvents.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-1' },
        data: expect.objectContaining({ status: 'PROCESSED' }),
      }),
    );
  });

  it('creates an exit attendance from an NFC scan event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ status: 'RECEIVED' }));
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockResolvedValue({
      id: 'attendance-2',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      contextType: 'DAILY_MOVEMENT',
      timetableId: null,
      attendanceDate: new Date('2026-04-29T00:00:00.000Z'),
      eventType: 'CheckOut',
      timestamp: new Date('2026-04-29T15:30:00.000Z'),
      locationType: 'SchoolGate',
      locationId: null,
      locationName: 'Main Gate',
      method: 'NFC',
      deviceId: 'device-1',
      recordedBy: 'user-1',
      sourceDeviceEventId: 'event-1',
      note: 'Leaving',
      status: 'Left',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-04-29T15:31:00.000Z'),
      updatedAt: new Date('2026-04-29T15:31:00.000Z'),
    });
    prismaMock.cardUsageLogs.findUnique.mockResolvedValue(null);
    prismaMock.cardUsageLogs.create.mockResolvedValue({ id: 'usage-2' });
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T15:31:00.000Z'),
      }),
    );

    const result = await service.applyGateAttendance(
      'school-1',
      'event-1',
      { direction: 'EXIT', note: 'Leaving' } as any,
      'user-1',
    );

    expect(result.id).toBe('attendance-2');
    expect(result.status).toBe('Left');
    expect(prismaMock.cardUsageLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventId: 'event-1',
          usageType: 'GATE_EXIT',
          relatedAttendanceId: 'attendance-2',
        }),
      }),
    );
  });

  it('returns an existing gate attendance safely on duplicate apply', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ status: 'PROCESSED' }));
    prismaMock.attendance.findFirst.mockResolvedValue({
      id: 'attendance-1',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      contextType: 'DAILY_MOVEMENT',
      timetableId: null,
      attendanceDate: new Date('2026-04-29T00:00:00.000Z'),
      eventType: 'CheckIn',
      timestamp: new Date('2026-04-29T20:55:00.000Z'),
      locationType: 'SchoolGate',
      locationId: null,
      locationName: 'Main Gate',
      method: 'NFC',
      deviceId: 'device-1',
      recordedBy: 'user-1',
      sourceDeviceEventId: 'event-1',
      note: 'Morning entry',
      status: 'Present',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-04-29T20:56:00.000Z'),
      updatedAt: new Date('2026-04-29T20:56:00.000Z'),
    });

    const result = await service.applyGateAttendance(
      'school-1',
      'event-1',
      { direction: 'ENTRY' } as any,
      'user-1',
    );

    expect(result.id).toBe('attendance-1');
    expect(prismaMock.attendance.create).not.toHaveBeenCalled();
  });

  it('resolves a pending NFC event before applying gate attendance', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(makeScanEvent({ status: 'RECEIVED' }));
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'user-student-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockResolvedValue({
      id: 'attendance-3',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      contextType: 'DAILY_MOVEMENT',
      timetableId: null,
      attendanceDate: new Date('2026-04-29T00:00:00.000Z'),
      eventType: 'CheckIn',
      timestamp: new Date('2026-04-29T20:55:00.000Z'),
      locationType: 'SchoolGate',
      locationId: null,
      locationName: 'Front Gate',
      method: 'NFC',
      deviceId: 'device-1',
      recordedBy: 'user-1',
      sourceDeviceEventId: 'event-1',
      note: null,
      status: 'Present',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-04-29T20:56:00.000Z'),
      updatedAt: new Date('2026-04-29T20:56:00.000Z'),
    });
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.applyGateAttendance(
      'school-1',
      'event-1',
      { direction: 'ENTRY' } as any,
      'user-1',
    );

    expect(result.id).toBe('attendance-3');
    expect(prismaMock.deviceEvents.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-1' },
        data: expect.objectContaining({ status: 'PROCESSED' }),
      }),
    );
  });

  it('fails gate attendance application when resolution fails', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(
      makeScanEvent({ status: 'RECEIVED', payload: { readerLocation: 'gate-1' } }),
    );
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'FAILED',
        errorReason: 'Missing tagUid in NFC scan payload',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    await expect(
      service.applyGateAttendance('school-1', 'event-1', { direction: 'ENTRY' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.attendance.create).not.toHaveBeenCalled();
    expect(prismaMock.deviceEvents.update).toHaveBeenCalled();
  });

  it('rejects gate attendance for a different school', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findFirst.mockResolvedValue(null);

    await expect(
      service.applyGateAttendance('school-1', 'event-1', { direction: 'ENTRY' } as any, 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('batch processes multiple entry events', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findMany.mockResolvedValue([
      makeScanEvent({
        id: 'event-1',
        status: 'RECEIVED',
        payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
      }),
      makeScanEvent({
        id: 'event-2',
        status: 'RECEIVED',
        payload: { tagUid: 'CARD-2026-0002', direction: 'ENTRY' },
      }),
    ]);
    prismaMock.deviceEvents.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'event-1' || where?.id === 'event-2') {
        return makeScanEvent({
          id: where.id,
          status: 'RECEIVED',
          payload: {
            tagUid: where.id === 'event-1' ? 'CARD-2026-0001' : 'CARD-2026-0002',
            direction: 'ENTRY',
          },
        });
      }
      return null;
    });
    prismaMock.nfcTags.findFirst.mockImplementation(async ({ where }: any) => ({
      id: where.tagUid === 'CARD-2026-0001' ? 'tag-1' : 'tag-2',
      schoolId: 'school-1',
      studentId: where.tagUid === 'CARD-2026-0001' ? 'student-1' : 'student-2',
      previousStudentId: null,
      tagUid: where.tagUid,
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    prismaMock.students.findFirst.mockImplementation(async ({ where }: any) => ({
      id: where.id,
      schoolId: 'school-1',
      userId: `${where.id}-user`,
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    }));
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockImplementation(async ({ data }: any) => ({
      id: data.sourceDeviceEventId === 'event-1' ? 'attendance-1' : 'attendance-2',
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    prismaMock.deviceEvents.update.mockImplementation(async ({ where, data }: any) => ({
      ...makeScanEvent({ id: where.id, status: data.status, processedAt: new Date() }),
      status: data.status,
      processedAt: data.processedAt ?? new Date(),
    }));

    const result = await service.processPendingNfcScans(
      'school-1',
      { direction: 'ENTRY', limit: 50 } as any,
      'user-1',
    );

    expect(result.processedCount).toBe(2);
    expect(result.results.every((item) => item.status === 'ATTENDANCE_CREATED')).toBe(true);
  });

  it('continues after one failed event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findMany.mockResolvedValue([
      makeScanEvent({
        id: 'event-1',
        status: 'RECEIVED',
        payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
      }),
      makeScanEvent({
        id: 'event-2',
        status: 'RECEIVED',
        payload: { direction: 'ENTRY' },
      }),
    ]);
    prismaMock.deviceEvents.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'event-1') {
        return makeScanEvent({
          id: 'event-1',
          status: 'RECEIVED',
          payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
        });
      }
      if (where?.id === 'event-2') {
        return makeScanEvent({
          id: 'event-2',
          status: 'RECEIVED',
          payload: { direction: 'ENTRY' },
        });
      }
      return null;
    });
    prismaMock.nfcTags.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.tagUid === 'CARD-2026-0001') {
        return {
          id: 'tag-1',
          schoolId: 'school-1',
          studentId: 'student-1',
          previousStudentId: null,
          tagUid: 'CARD-2026-0001',
          status: 'ACTIVE',
          issuedAt: new Date(),
          assignedAt: new Date(),
          activatedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      return null;
    });
    prismaMock.students.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'student-1') {
        return {
          id: 'student-1',
          schoolId: 'school-1',
          userId: 'student-1-user',
          gradeLevelId: 'grade-1',
          classId: 'class-1',
          status: 'ACTIVE',
        };
      }
      return null;
    });
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockResolvedValue({
      id: 'attendance-1',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      sourceDeviceEventId: 'event-1',
      status: 'Present',
    });
    prismaMock.deviceEvents.update.mockResolvedValue(
      makeScanEvent({
        status: 'PROCESSED',
        processedAt: new Date('2026-04-29T20:56:00.000Z'),
      }),
    );

    const result = await service.processPendingNfcScans(
      'school-1',
      { direction: 'ENTRY', limit: 50 } as any,
      'user-1',
    );

    expect(result.processedCount).toBe(2);
    expect(result.results.find((item) => item.eventId === 'event-1')?.status).toBe(
      'ATTENDANCE_CREATED',
    );
    expect(result.results.find((item) => item.eventId === 'event-2')?.status).toBe(
      'FAILED_RESOLUTION',
    );
  });

  it('includes failed events when retryFailed is true', async () => {
    const { service, prismaMock } = createService();
    let eventStatus: 'FAILED' | 'PROCESSED' = 'FAILED';

    prismaMock.deviceEvents.findMany.mockResolvedValue([
      makeScanEvent({
        id: 'event-1',
        status: 'FAILED',
        errorReason: 'previous fail',
        payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
      }),
    ]);
    prismaMock.deviceEvents.findFirst.mockImplementation(async ({ where }: any) =>
      makeScanEvent({
        id: where.id,
        status: eventStatus,
        errorReason: eventStatus === 'FAILED' ? 'previous fail' : null,
        payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
      }),
    );
    prismaMock.nfcTags.findFirst.mockResolvedValue({
      id: 'tag-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      previousStudentId: null,
      tagUid: 'CARD-2026-0001',
      status: 'ACTIVE',
      issuedAt: new Date(),
      assignedAt: new Date(),
      activatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      userId: 'student-1-user',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
      status: 'ACTIVE',
    });
    prismaMock.attendance.findFirst.mockResolvedValue(null);
    prismaMock.attendance.create.mockResolvedValue({
      id: 'attendance-1',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      sourceDeviceEventId: 'event-1',
      status: 'Present',
    });
    prismaMock.deviceEvents.update.mockImplementation(async ({ data }: any) => {
      eventStatus = data.status;
      return makeScanEvent({
        status: data.status,
        errorReason: data.errorReason ?? null,
        processedAt: new Date(),
      });
    });

    const result = await service.processPendingNfcScans(
      'school-1',
      { direction: 'ENTRY', retryFailed: true } as any,
      'user-1',
    );

    expect(result.results[0].status).toBe('ATTENDANCE_CREATED');
  });

  it('skips AUTO events when direction cannot be inferred', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findMany.mockResolvedValue([
      makeScanEvent({
        id: 'event-1',
        status: 'RECEIVED',
        payload: { tagUid: 'CARD-2026-0001' },
      }),
    ]);
    prismaMock.attendance.findFirst.mockResolvedValue(null);

    const result = await service.processPendingNfcScans(
      'school-1',
      { direction: 'AUTO' } as any,
      'user-1',
    );

    expect(result.results[0].status).toBe('IGNORED');
    expect(prismaMock.deviceEvents.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-1' },
        data: expect.objectContaining({ status: 'IGNORED' }),
      }),
    );
  });

  it('returns existing attendance for duplicate events in batch', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findMany.mockResolvedValue([
      makeScanEvent({
        id: 'event-1',
        status: 'RECEIVED',
        payload: { tagUid: 'CARD-2026-0001', direction: 'ENTRY' },
      }),
    ]);
    prismaMock.attendance.findFirst.mockResolvedValue({
      id: 'attendance-existing',
      sessionId: 'event-1',
      schoolId: 'school-1',
      studentId: 'student-1',
      sourceDeviceEventId: 'event-1',
      status: 'Present',
    });

    const result = await service.processPendingNfcScans(
      'school-1',
      { direction: 'ENTRY' } as any,
      'user-1',
    );

    expect(result.results[0].status).toBe('ALREADY_PROCESSED');
    expect(result.results[0].attendanceId).toBe('attendance-existing');
  });
});
