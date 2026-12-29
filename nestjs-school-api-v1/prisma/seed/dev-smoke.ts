import {
  CafeteriaStatus,
  PaymentMethod,
  Prisma,
  PrismaClient,
  RoleType,
  StudentStatus,
  TransactionType,
  UserStatus,
} from '@prisma/client';
import { createHash } from 'crypto';
import { writeFileSync } from 'fs';
import { resolve } from 'path';

const prisma = new PrismaClient();

const SCHOOL_EMAIL = process.env.DEV_SMOKE_SCHOOL_EMAIL ?? 'admin@mostaqbal.edu.eg';
const SCHOOL_NAME_HINT = process.env.DEV_SMOKE_SCHOOL_NAME_HINT ?? 'Mostaqbal';

const ITEM_ID = '11111111-1111-4111-8111-111111111111';
const DEVICE_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_USER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
const WALLET_ID = '55555555-5555-4555-8555-555555555555';
const TAG_ID = '66666666-6666-4666-8666-666666666666';
const EVENT_ID = '77777777-7777-4777-8777-777777777777';
const WALLET_TOPUP_TX_ID = '88888888-8888-4888-8888-888888888888';
const TAG_ISSUED_EVENT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TAG_ASSIGNED_EVENT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TAG_ACTIVATED_EVENT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const ITEM_NAME = 'Smoke Club Sandwich';
const ITEM_NAME_AR = 'سندويتش تجريبي';
const DEVICE_UID = 'CAF-POS-SMOKE-001';
const DEVICE_SECRET = 'caf-pos-smoke-2026';
const STUDENT_EMAIL = 'cafeteria.smoke.student@mostaqbal.edu.eg';
const STUDENT_NAME = 'Cafeteria Smoke Student';
const STUDENT_NAME_AR = 'طالب المقصف التجريبي';
const TAG_UID = 'SMOKE-TAG-CAF-0001';
const EVENT_IDEMPOTENCY_KEY = 'dev-smoke-cafeteria-nfc-event-001';
const TOP_UP_IDEMPOTENCY_KEY = 'dev-smoke-wallet-topup-001';

type SeedResult = {
  school: { id: string; name: string; email: string | null };
  item: { id: string; name: string; status: string; price: string; reused: boolean };
  device: { id: string; deviceUid: string; deviceSecret: string; reused: boolean };
  student: { id: string; userId: string; name: string; email: string; reused: boolean };
  wallet: { id: string; balance: string; reused: boolean };
  tag: { id: string; tagUid: string; status: string; reused: boolean };
  event: { id: string; eventType: string; status: string; reused: boolean };
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function decimalString(value: Prisma.Decimal | number | string | null | undefined): string {
  if (value === null || value === undefined) return '0.00';
  return new Prisma.Decimal(value).toFixed(2);
}

async function main(): Promise<void> {
  const school = await findSchool();
  const studentRole = await requireRole(RoleType.Student);

  await cleanupPreviousSmokeArtifacts(school.id);

  const item = await ensureItem(school.id);
  const device = await ensureDevice(school.id);
  const student = await ensureStudent(school.id, studentRole.id);
  const wallet = await ensureWallet(school.id, student.id);
  const tag = await ensureTag(school.id, student.id);
  const event = await ensureNfcScanEvent(school.id, device.id, tag.tagUid);

  const result: SeedResult = {
    school: { id: school.id, name: school.name, email: school.email },
    item,
    device,
    student,
    wallet,
    tag,
    event,
  };

  const outputPath = resolve(process.cwd(), 'prisma', 'seed', 'dev-smoke.result.json');
  writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');

  console.log('DEV SMOKE SEED READY');
  console.log(JSON.stringify(result, null, 2));
  console.log(`Saved result file: ${outputPath}`);
}

async function findSchool() {
  const school = await prisma.schools.findFirst({
    where: {
      OR: [
        { email: SCHOOL_EMAIL },
        { name: { contains: SCHOOL_NAME_HINT, mode: 'insensitive' } },
        { nameAr: { contains: 'الجيزة', mode: 'insensitive' } },
      ],
    },
  });

  if (!school) {
    throw new Error(
      `Unable to find the current smoke school. Expected ${SCHOOL_EMAIL} or a school matching "${SCHOOL_NAME_HINT}".`,
    );
  }

  return school;
}

async function requireRole(role: RoleType) {
  const row = await prisma.roles.findFirst({
    where: { name: role },
  });

  if (!row) {
    throw new Error(`Role "${role}" was not found.`);
  }

  return row;
}

async function cleanupPreviousSmokeArtifacts(schoolId: string): Promise<void> {
  const existingOrder = await prisma.cafeteriaOrders.findFirst({
    where: {
      schoolId,
      sourceDeviceEventId: EVENT_ID,
    },
    select: { id: true },
  });

  if (existingOrder) {
    await prisma.cafeteriaOrders.delete({
      where: { id: existingOrder.id },
    });
  }

  await prisma.cardUsageLogs.deleteMany({
    where: {
      schoolId,
      eventId: EVENT_ID,
    },
  });

  await prisma.nfcScanResolutionSnapshots.deleteMany({
    where: {
      schoolId,
      eventId: EVENT_ID,
    },
  });

  await prisma.deviceEvents.deleteMany({
    where: {
      schoolId,
      id: EVENT_ID,
    },
  });
}

async function ensureItem(schoolId: string) {
  const existing = await prisma.cafeteriaItems.findFirst({
    where: { id: ITEM_ID, schoolId },
  });

  const data = {
    schoolId,
    name: ITEM_NAME,
    nameAr: ITEM_NAME_AR,
    price: new Prisma.Decimal(25),
    currency: 'EGP',
    category: 'Smoke',
    stock: 100,
    status: CafeteriaStatus.Available,
    imageUrl: null,
  };

  const row = existing
    ? await prisma.cafeteriaItems.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.cafeteriaItems.create({
        data: {
          id: ITEM_ID,
          ...data,
        },
      });

  return {
    id: row.id,
    name: row.name,
    status: String(row.status),
    price: decimalString(row.price),
    reused: Boolean(existing),
  };
}

async function ensureDevice(schoolId: string) {
  const existing = await prisma.devices.findUnique({
    where: { deviceUid: DEVICE_UID },
  });

  const secretHash = sha256Hex(DEVICE_SECRET);
  const data = {
    schoolId,
    deviceUid: DEVICE_UID,
    deviceType: 'CAFETERIA_POS',
    locationType: null,
    locationId: null,
    status: 'active',
    secretHash,
    secretRotatedAt: new Date(),
  };

  const row = existing
    ? await prisma.devices.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.devices.create({
        data: {
          id: DEVICE_ID,
          ...data,
        },
      });

  return {
    id: row.id,
    deviceUid: row.deviceUid,
    deviceSecret: DEVICE_SECRET,
    reused: Boolean(existing),
  };
}

async function ensureStudent(schoolId: string, studentRoleId: string) {
  const existingUser = await prisma.users.findUnique({
    where: { email: STUDENT_EMAIL },
  });

  const passwordHash = await import('bcrypt').then((mod) => mod.hash('School@2026', 10));
  const userData = {
    id: STUDENT_USER_ID,
    schoolId,
    fullName: STUDENT_NAME,
    nameAr: STUDENT_NAME_AR,
    email: STUDENT_EMAIL,
    phone: '+201155550001',
    roleId: studentRoleId,
    passwordHash,
    status: UserStatus.Active,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    mustChangePassword: false,
    backupCodes: [] as string[],
  };

  const user = existingUser
    ? await prisma.users.update({
        where: { id: existingUser.id },
        data: userData,
      })
    : await prisma.users.create({
        data: userData,
      });

  const classRow = await prisma.classes.findFirst({
    where: {
      schoolId,
      isDeleted: false,
    },
    orderBy: [{ createdAt: 'asc' }],
    select: { id: true, gradeLevelId: true },
  });

  if (!classRow) {
    throw new Error('No class rows were found for the smoke school.');
  }

  const studentRow = await prisma.students.findFirst({
    where: { userId: user.id },
  });

  const studentData = {
    id: STUDENT_ID,
    schoolId,
    userId: user.id,
    classId: classRow.id,
    gradeLevelId: classRow.gradeLevelId,
    status: StudentStatus.Active,
    isDeleted: false,
  };

  const student = studentRow
    ? await prisma.students.update({
        where: { id: studentRow.id },
        data: studentData,
      })
    : await prisma.students.create({
        data: studentData,
      });

  const now = new Date();
  const currentYears = await prisma.academicYears.findMany({
    where: { schoolId, status: 'active', deletedAt: null, startDate: { lte: now }, endDate: { gte: now } },
    select: { id: true },
  });
  if (currentYears.length !== 1) throw new Error('Expected exactly one current academic year for the smoke school.');
  await prisma.studentAcademicYears.upsert({
    where: { studentId_academicYearId: { studentId: student.id, academicYearId: currentYears[0].id } },
    create: { studentId: student.id, schoolId, academicYearId: currentYears[0].id, gradeLevelId: classRow.gradeLevelId, classId: classRow.id, status: StudentStatus.Active, placementStatus: 'assigned' },
    update: { schoolId, gradeLevelId: classRow.gradeLevelId, classId: classRow.id, status: StudentStatus.Active, placementStatus: 'assigned' },
  });

  return {
    id: student.id,
    userId: user.id,
    name: user.fullName,
    email: user.email ?? STUDENT_EMAIL,
    reused: Boolean(existingUser || studentRow),
  };
}

async function ensureWallet(schoolId: string, studentId: string) {
  const existing = await prisma.studentWallets.findFirst({
    where: { studentId },
  });

  const balance = new Prisma.Decimal(200);
  const row = existing
    ? await prisma.studentWallets.update({
        where: { id: existing.id },
        data: {
          schoolId,
          balance,
          isFrozen: false,
          frozenAt: null,
          frozenReason: null,
        },
      })
    : await prisma.studentWallets.create({
        data: {
          id: WALLET_ID,
          schoolId,
          studentId,
          balance,
          isFrozen: false,
          frozenAt: null,
          frozenReason: null,
        },
      });

  const txExisting = await prisma.walletTransactions.findFirst({
    where: {
      walletId: row.id,
      idempotencyKey: TOP_UP_IDEMPOTENCY_KEY,
    },
  });

  if (txExisting) {
    await prisma.walletTransactions.update({
      where: { id: txExisting.id },
      data: {
        schoolId,
        amount: balance,
        transactionType: TransactionType.Credit,
        paymentMethod: PaymentMethod.Cash,
        referenceType: 'DEV_SMOKE_TOP_UP',
        referenceId: null,
        reversalOfTransactionId: null,
        ledgerJournalId: null,
        note: 'Dev smoke wallet top-up',
        balanceBefore: new Prisma.Decimal(0),
        balanceAfter: balance,
        createdBy: null,
        currency: 'EGP',
      },
    });
  } else {
    await prisma.walletTransactions.create({
      data: {
        id: WALLET_TOPUP_TX_ID,
        schoolId,
        walletId: row.id,
        amount: balance,
        transactionType: TransactionType.Credit,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: TOP_UP_IDEMPOTENCY_KEY,
        referenceType: 'DEV_SMOKE_TOP_UP',
        referenceId: null,
        reversalOfTransactionId: null,
        ledgerJournalId: null,
        note: 'Dev smoke wallet top-up',
        balanceBefore: new Prisma.Decimal(0),
        balanceAfter: balance,
        createdBy: null,
        currency: 'EGP',
      },
    });
  }

  return {
    id: row.id,
    balance: decimalString(balance),
    reused: Boolean(existing),
  };
}

async function ensureTag(schoolId: string, studentId: string) {
  const existing = await prisma.nfcTags.findFirst({
    where: {
      OR: [{ id: TAG_ID }, { tagUid: TAG_UID }],
    },
  });

  const now = new Date();
  const tagData = {
    schoolId,
    studentId,
    previousStudentId: null,
    tagUid: TAG_UID,
    status: 'ACTIVE',
    issuedAt: now,
    assignedAt: now,
    activatedAt: now,
    deactivatedAt: null,
    brokenAt: null,
    lostAt: null,
    stolenAt: null,
    replacedAt: null,
    replacedByTagId: null,
    updatedAt: now,
  };

  const tag = existing
    ? await prisma.nfcTags.update({
        where: { id: existing.id },
        data: tagData,
      })
    : await prisma.nfcTags.create({
        data: {
          id: TAG_ID,
          ...tagData,
          createdAt: now,
        },
      });

  await ensureLifecycleEvent(TAG_ISSUED_EVENT_ID, {
    schoolId,
    tagId: tag.id,
    studentId,
    previousTagId: null,
    newTagId: null,
    eventType: 'ISSUED',
    eventAt: tag.issuedAt ?? now,
    reason: 'Dev smoke tag issued',
    metadata: { tagUid: tag.tagUid, seed: 'dev-smoke' },
  });
  await ensureLifecycleEvent(TAG_ASSIGNED_EVENT_ID, {
    schoolId,
    tagId: tag.id,
    studentId,
    previousTagId: null,
    newTagId: tag.id,
    eventType: 'ASSIGNED',
    eventAt: tag.assignedAt ?? now,
    reason: 'Dev smoke tag assigned',
    metadata: { tagUid: tag.tagUid, seed: 'dev-smoke' },
  });
  await ensureLifecycleEvent(TAG_ACTIVATED_EVENT_ID, {
    schoolId,
    tagId: tag.id,
    studentId,
    previousTagId: null,
    newTagId: tag.id,
    eventType: 'ACTIVATED',
    eventAt: tag.activatedAt ?? now,
    reason: 'Dev smoke tag activated',
    metadata: { tagUid: tag.tagUid, seed: 'dev-smoke' },
  });

  return {
    id: tag.id,
    tagUid: tag.tagUid,
    status: String(tag.status),
    reused: Boolean(existing),
  };
}

async function ensureLifecycleEvent(
  id: string,
  data: {
    schoolId: string;
    tagId: string;
    studentId: string;
    previousTagId: string | null;
    newTagId: string | null;
    eventType: 'ISSUED' | 'ASSIGNED' | 'ACTIVATED';
    eventAt: Date;
    reason: string;
    metadata: Record<string, unknown>;
  },
): Promise<void> {
  const existing = await prisma.studentCardLifecycleEvents.findUnique({
    where: { id },
  });

  if (existing) {
    await prisma.studentCardLifecycleEvents.update({
      where: { id },
      data: {
        ...data,
        studentId: data.studentId,
        previousTagId: data.previousTagId,
        newTagId: data.newTagId,
        metadata: data.metadata as Prisma.InputJsonValue,
        createdBy: null,
      },
    });
    return;
  }

  await prisma.studentCardLifecycleEvents.create({
    data: {
      id,
      ...data,
      metadata: data.metadata as Prisma.InputJsonValue,
      createdBy: null,
    },
  });
}

async function ensureNfcScanEvent(schoolId: string, deviceId: string, tagUid: string) {
  const existing = await prisma.deviceEvents.findUnique({
    where: { id: EVENT_ID },
  });

  const payload = {
    tagUid,
    readerLocation: 'Cafeteria POS Smoke',
    metadata: {
      readerLocation: 'Cafeteria POS Smoke',
      source: 'dev-smoke',
    },
  };

  const event = existing
    ? await prisma.deviceEvents.update({
        where: { id: existing.id },
        data: {
          schoolId,
          deviceId,
          eventType: 'NFC_SCAN',
          externalEventId: 'DEV-SMOKE-NFC-001',
          occurredAt: new Date(),
          receivedAt: new Date(),
          payload: payload as Prisma.InputJsonValue,
          status: 'RECEIVED',
          idempotencyKey: EVENT_IDEMPOTENCY_KEY,
          errorReason: null,
          processedAt: null,
        },
      })
    : await prisma.deviceEvents.create({
        data: {
          id: EVENT_ID,
          schoolId,
          deviceId,
          eventType: 'NFC_SCAN',
          externalEventId: 'DEV-SMOKE-NFC-001',
          occurredAt: new Date(),
          receivedAt: new Date(),
          payload: payload as Prisma.InputJsonValue,
          status: 'RECEIVED',
          idempotencyKey: EVENT_IDEMPOTENCY_KEY,
          errorReason: null,
          processedAt: null,
        },
      });

  return {
    id: event.id,
    eventType: event.eventType,
    status: event.status,
    reused: Boolean(existing),
  };
}

main()
  .catch((error) => {
    console.error('Dev smoke seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
