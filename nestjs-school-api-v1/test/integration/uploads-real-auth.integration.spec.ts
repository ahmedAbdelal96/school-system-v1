import { promises as fs } from 'fs';
import { createHash, randomUUID } from 'crypto';
import { execFile } from 'child_process';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';

import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import sharp from 'sharp';

import appConfig from '../../src/config/app.config';
import jwtConfig from '../../src/config/jwt.config';
import { PrismaModule } from '../../src/database/prisma/prisma.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LoggerModule } from '../../src/logger/logger.module';
import { AuthModule } from '../../src/modules/platform/auth/auth.module';
import { UploadsModule } from '../../src/modules/operations/uploads/uploads.module';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const runDbIntegration = process.env.RUN_DB_INTEGRATION === 'true';
const describeDbIntegration = runDbIntegration ? describe : describe.skip;
const execFileAsync = promisify(execFile);
jest.setTimeout(120_000);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appConfig, jwtConfig],
      envFilePath: ['.env.test'],
    }),
    LoggerModule,
    PrismaModule,
    UploadsModule,
    AuthModule,
  ],
})
class RealUploadsAuthTestModule {}

describeDbIntegration('Uploads HTTP integration with the real auth chain', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let root: string;
  let prefix: string;
  let privateId: string;
  let managerPrivateId: string;
  let publicId: string;
  let activeContentId: string;
  let ownerId: string;
  let strangerId: string;
  let crossSchoolId: string;
  let teacherId: string;
  let adminId: string;
  let adminRoleId: string;
  let controllerId: string;
  let legacyAdminId: string;
  let legacyManagerId: string;
  let privateBytes: Buffer;
  let privateThumbnailBytes: Buffer;
  let publicBytes: Buffer;
  let publicThumbnailBytes: Buffer;
  let activeContentBytes: Buffer;

  async function tokenFor(userId: string, tokenVersion = 0): Promise<string> {
    return app.get(JwtService).signAsync({ sub: userId, tokenVersion });
  }

  beforeAll(async () => {
    prefix = 'api/custom';
    process.env.API_PREFIX = prefix;
    process.env.FILE_BASE_URL = 'https://files.example.test/gateway';
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'smart-school-upload-real-auth-'));
    process.env.UPLOAD_DIR = root;

    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient();

    const schoolA = await prisma.schools.create({
      data: { name: 'Real Uploads A', nameAr: 'أ', status: 'Active' },
    });
    const schoolB = await prisma.schools.create({
      data: { name: 'Real Uploads B', nameAr: 'ب', status: 'Active' },
    });
    const superadminRole = await prisma.roles.create({
      data: { name: 'Superadmin', isSystem: true },
    });
    const adminRole = await prisma.roles.create({ data: { name: 'Admin', isSystem: true } });
    const managerRole = await prisma.roles.create({ data: { name: 'Manager', isSystem: true } });
    const parentRole = await prisma.roles.create({ data: { name: 'Parent', isSystem: true } });
    const teacherRole = await prisma.roles.create({ data: { name: 'Teacher', isSystem: true } });
    adminRoleId = adminRole.id;

    const createUser = (fullName: string, email: string, schoolId: string, roleId: string) =>
      prisma.users.create({
        data: {
          fullName,
          email,
          passwordHash: 'not-used',
          schoolId,
          roleId,
          status: 'Active',
        },
      });

    const owner = await createUser(
      'Real Owner',
      'real-owner@test.local',
      schoolA.id,
      parentRole.id,
    );
    const stranger = await createUser(
      'Real Stranger',
      'real-stranger@test.local',
      schoolA.id,
      parentRole.id,
    );
    const crossSchool = await createUser(
      'Real Cross School',
      'real-cross@test.local',
      schoolB.id,
      adminRole.id,
    );
    const teacher = await createUser(
      'Real Teacher',
      'real-teacher@test.local',
      schoolA.id,
      teacherRole.id,
    );
    const admin = await createUser('Real Admin', 'real-admin@test.local', schoolA.id, adminRole.id);
    const controller = await createUser(
      'Real Superadmin Controller',
      'real-superadmin@test.local',
      schoolA.id,
      superadminRole.id,
    );
    const legacyAdmin = await createUser(
      'Legacy Admin',
      'legacy-admin@test.local',
      schoolA.id,
      adminRole.id,
    );
    const legacyManager = await createUser(
      'Legacy Manager',
      'legacy-manager@test.local',
      schoolA.id,
      managerRole.id,
    );
    ownerId = owner.id;
    strangerId = stranger.id;
    crossSchoolId = crossSchool.id;
    teacherId = teacher.id;
    adminId = admin.id;
    controllerId = controller.id;
    legacyAdminId = legacyAdmin.id;
    legacyManagerId = legacyManager.id;

    for (const name of [
      'uploads:read',
      'uploads:upload',
      'uploads:manage',
      'uploads:restore',
      'uploads:hard-delete',
    ]) {
      await prisma.permissions.upsert({
        where: { name },
        update: {},
        create: { name, nameAr: name, description: 'Upload integration permission' },
      });
    }
    const uploadPermissions = await prisma.permissions.findMany({
      where: {
        name: {
          in: [
            'uploads:read',
            'uploads:upload',
            'uploads:manage',
            'uploads:restore',
            'uploads:hard-delete',
          ],
        },
      },
      select: { id: true, name: true },
    });
    await prisma.userPermissions.createMany({
      data: uploadPermissions.map((permission) => ({
        userId: admin.id,
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
      skipDuplicates: true,
    });
    const uploadPermission = uploadPermissions.find(
      (permission) => permission.name === 'uploads:upload',
    );
    if (uploadPermission) {
      await prisma.userPermissions.createMany({
        data: [owner, stranger, teacher].map((user) => ({
          userId: user.id,
          permissionId: uploadPermission.id,
          granted: true,
          isRoleDefault: true,
        })),
        skipDuplicates: true,
      });
    }

    const permissionByName = new Map(
      uploadPermissions.map((permission) => [permission.name, permission.id]),
    );
    const deterministicLegacyId = (userId: string, permissionId: string) => {
      const hex = createHash('md5').update(`${userId}${permissionId}`).digest('hex');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
    const legacyRows = (userId: string, names: string[]) =>
      names.map((name) => {
        const permissionId = permissionByName.get(name);
        if (!permissionId) throw new Error(`Missing upload permission ${name}`);
        return {
          id: deterministicLegacyId(userId, permissionId),
          userId,
          permissionId,
          granted: true,
          isRoleDefault: false,
        };
      });
    await prisma.userPermissions.createMany({
      data: [
        ...legacyRows(legacyAdmin.id, [...permissionByName.keys()]),
        ...legacyRows(
          legacyManager.id,
          [...permissionByName.keys()].filter((name) => name !== 'uploads:read'),
        ),
        {
          id: randomUUID(),
          userId: legacyManager.id,
          permissionId: permissionByName.get('uploads:read')!,
          granted: true,
          isRoleDefault: false,
        },
      ],
    });

    const databaseUrl = new URL(process.env.DATABASE_URL!);
    const psql =
      process.env.PSQL_BIN ??
      (process.platform === 'win32' ? 'C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe' : 'psql');
    const migrationPaths = [
      path.join(
        __dirname,
        '../../prisma/migrations/20261114013000_reconcile_legacy_upload_permission_provenance/migration.sql',
      ),
      path.join(
        __dirname,
        '../../prisma/migrations/20261114014000_enforce_legacy_upload_least_privilege/migration.sql',
      ),
    ];
    const migrationArgs = [
      '-h',
      databaseUrl.hostname,
      '-p',
      databaseUrl.port || '5432',
      '-U',
      decodeURIComponent(databaseUrl.username),
      '-d',
      decodeURIComponent(databaseUrl.pathname.replace(/^\//, '')),
      '-v',
      'ON_ERROR_STOP=1',
    ];
    const migrationEnv = { ...process.env, PGPASSWORD: decodeURIComponent(databaseUrl.password) };
    for (const migrationPath of migrationPaths) {
      await execFileAsync(psql, [...migrationArgs, '-f', migrationPath], {
        env: migrationEnv,
        timeout: 20_000,
      });
    }
    for (const migrationPath of migrationPaths) {
      await execFileAsync(psql, [...migrationArgs, '-f', migrationPath], {
        env: migrationEnv,
        timeout: 20_000,
      });
    }

    privateBytes = Buffer.from('%PDF-1.7\nprivate-real-content');
    privateThumbnailBytes = await sharp({
      create: { width: 3, height: 3, channels: 3, background: { r: 200, g: 30, b: 30 } },
    })
      .jpeg()
      .toBuffer();
    publicBytes = await sharp({
      create: { width: 5, height: 5, channels: 4, background: { r: 30, g: 160, b: 90, alpha: 1 } },
    })
      .png()
      .toBuffer();
    publicThumbnailBytes = await sharp(publicBytes).resize(2, 2).jpeg().toBuffer();
    activeContentBytes = Buffer.from(
      '<!doctype html><script>window.__dashboardUploadPwned=true</script>',
    );

    const privatePath = path.join(root, 'documents', 'private.pdf');
    const privateThumbnailPath = path.join(root, 'documents', 'thumb_private.jpg');
    const publicPath = path.join(root, 'schools', 'logo.png');
    const publicThumbnailPath = path.join(root, 'schools', 'thumb_logo.jpg');
    const activeContentPath = path.join(root, 'other', 'legacy.html');
    await fs.mkdir(path.dirname(privatePath), { recursive: true });
    await fs.mkdir(path.dirname(publicPath), { recursive: true });
    await fs.mkdir(path.dirname(activeContentPath), { recursive: true });
    await fs.writeFile(privatePath, privateBytes);
    await fs.writeFile(privateThumbnailPath, privateThumbnailBytes);
    await fs.writeFile(publicPath, publicBytes);
    await fs.writeFile(publicThumbnailPath, publicThumbnailBytes);
    await fs.writeFile(activeContentPath, activeContentBytes);

    const privateUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'private.pdf',
        originalName: 'private.pdf',
        mimeType: 'application/pdf',
        size: privateBytes.length,
        extension: 'pdf',
        path: privatePath,
        thumbnailPath: privateThumbnailPath,
        url: '/legacy/private.pdf',
        storageProvider: 'local',
        category: 'Document',
        accessLevel: 'Private',
        uploadedBy: owner.id,
      },
    });
    privateId = privateUpload.id;
    const managerPrivateUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'manager-private.pdf',
        originalName: 'manager-private.pdf',
        mimeType: 'application/pdf',
        size: privateBytes.length,
        extension: 'pdf',
        path: privatePath,
        url: '/legacy/manager-private.pdf',
        storageProvider: 'local',
        category: 'Document',
        accessLevel: 'Private',
        uploadedBy: legacyManager.id,
      },
    });
    managerPrivateId = managerPrivateUpload.id;

    const publicUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'logo.png',
        originalName: 'logo.png',
        mimeType: 'image/png',
        size: publicBytes.length,
        extension: 'png',
        path: publicPath,
        thumbnailPath: publicThumbnailPath,
        url: '/legacy/logo.png',
        thumbnailUrl: '/legacy/thumb_logo.jpg',
        storageProvider: 'local',
        category: 'Logo',
        accessLevel: 'Public',
        relatedEntity: 'schools',
        relatedEntityId: schoolA.id,
        uploadedBy: admin.id,
      },
    });
    publicId = publicUpload.id;
    await prisma.schools.update({ where: { id: schoolA.id }, data: { logo: publicUpload.url } });

    const activeContentUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'legacy.html',
        originalName: 'legacy.html',
        mimeType: 'text/html',
        size: activeContentBytes.length,
        extension: 'html',
        path: activeContentPath,
        url: '/legacy/legacy.html',
        storageProvider: 'local',
        category: 'Other',
        accessLevel: 'Private',
        uploadedBy: owner.id,
      },
    });
    activeContentId = activeContentUpload.id;

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [RealUploadsAuthTestModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.setGlobalPrefix(prefix);
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (root) await fs.rm(root, { recursive: true, force: true });
    if (TestDatabaseHelper.isReady()) {
      await TestDatabaseHelper.cleanup();
      await TestDatabaseHelper.disconnect();
    }
  });

  it('uses the real JWT/role/persona/permission/school guard chain for private delivery', async () => {
    const ownerToken = await tokenFor(ownerId);
    const strangerToken = await tokenFor(strangerId);
    const crossSchoolToken = await tokenFor(crossSchoolId);

    await request(app.getHttpServer()).get(`/${prefix}/uploads/${privateId}/content`).expect(401);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${privateId}/content`)
      .set('Authorization', `Bearer ${strangerToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${privateId}/content`)
      .set('Authorization', `Bearer ${crossSchoolToken}`)
      .expect(404);

    const response = await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${privateId}/content`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(response.body).toEqual(privateBytes);
  });

  it('protects thumbnails and serves only the explicitly linked public branding bytes', async () => {
    const ownerToken = await tokenFor(ownerId);
    const teacherToken = await tokenFor(teacherId);

    const privateThumbnail = await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${privateId}/content?thumbnail=true`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(privateThumbnail.body).toEqual(privateThumbnailBytes);
    expect(privateThumbnail.headers['content-type']).toContain('image/jpeg');

    const publicContent = await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${publicId}/public`)
      .expect(200);
    expect(publicContent.body).toEqual(publicBytes);

    const publicThumbnail = await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${publicId}/public?thumbnail=true`)
      .expect(200);
    expect(publicThumbnail.body).toEqual(publicThumbnailBytes);

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);
    await request(app.getHttpServer()).get('/uploads/schools/logo.png').expect(404);
  });

  it('returns delivery URLs with the configured absolute base and custom API prefix', async () => {
    const adminToken = await tokenFor(adminId);
    const response = await request(app.getHttpServer())
      .get(`/${prefix}/uploads?page=1&limit=10`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(response.status).toBe(200);

    const publicRecord = response.body.data.find((item: { id: string }) => item.id === publicId);
    expect(publicRecord.url).toBe(
      `https://files.example.test/gateway/${prefix}/uploads/${publicId}/public`,
    );
    expect(publicRecord.thumbnailUrl).toBe(
      `https://files.example.test/gateway/${prefix}/uploads/${publicId}/public?thumbnail=true`,
    );
  });

  it('enforces multipart size and content validation at the HTTP boundary', async () => {
    const adminToken = await tokenFor(adminId);

    await request(app.getHttpServer())
      .post(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('category', 'Image')
      .attach('file', Buffer.from('not-a-real-jpeg'), 'corrupt.jpg')
      .expect(400);

    await request(app.getHttpServer())
      .post(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('category', 'Image')
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1, 0x41), 'oversized.png')
      .expect((response) => {
        if (![400, 413].includes(response.status)) {
          throw new Error(`Expected multipart rejection, received ${response.status}`);
        }
      });
  });

  it('delivers legacy active content as an inert attachment and rejects new active uploads', async () => {
    const ownerToken = await tokenFor(ownerId);
    const response = await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${activeContentId}/content`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(response.body).toEqual(activeContentBytes);
    expect(response.headers['content-type']).toContain('application/octet-stream');
    expect(response.headers['content-disposition']).toMatch(/^attachment;/i);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cache-control']).toContain('private');
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");

    await request(app.getHttpServer())
      .post(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('category', 'Other')
      .field('accessLevel', 'Private')
      .attach('file', activeContentBytes, 'new-active.html')
      .expect(400);
  });

  it('invalidates sessions on role changes and preserves explicit upload denials', async () => {
    const adminToken = await tokenFor(adminId);
    const teacherToken = await tokenFor(teacherId);

    await request(app.getHttpServer())
      .post(`/${prefix}/users/${teacherId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleId: adminRoleId })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(401);

    const changedRoleUser = await prisma.users.findUnique({
      where: { id: teacherId },
      select: { tokenVersion: true },
    });
    const refreshedTeacherToken = await tokenFor(teacherId, changedRoleUser?.tokenVersion ?? 0);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${refreshedTeacherToken}`)
      .expect(200);

    const uploadPermissionRows = await prisma.permissions.findMany({
      where: { name: { in: ['uploads:read', 'uploads:upload'] } },
      select: { id: true },
    });
    await request(app.getHttpServer())
      .post(`/${prefix}/users/${adminId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ permissionIds: uploadPermissionRows.map((permission) => permission.id) })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(401);

    const changedPermissionUser = await prisma.users.findUnique({
      where: { id: adminId },
      select: { tokenVersion: true },
    });
    const refreshedAdminToken = await tokenFor(adminId, changedPermissionUser?.tokenVersion ?? 0);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${refreshedAdminToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/${prefix}/uploads/${privateId}/hard`)
      .set('Authorization', `Bearer ${refreshedAdminToken}`)
      .expect(403);
  });

  it('removes proven legacy Admin and Manager defaults on downgrade while preserving explicit reviewable grants', async () => {
    const controller = await prisma.users.findUniqueOrThrow({
      where: { id: controllerId },
      select: { tokenVersion: true },
    });
    const controllerToken = await tokenFor(controllerId, controller.tokenVersion);
    const legacyAdminToken = await tokenFor(legacyAdminId);
    const legacyManagerToken = await tokenFor(legacyManagerId);

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${legacyAdminToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${legacyManagerToken}`)
      .expect(200);

    const reviewCount = await prisma.auditLogs.count({
      where: {
        action: 'UPLOAD_PERMISSION_PROVENANCE_REVIEW_REQUIRED',
        resourceType: 'UserPermission',
      },
    });
    expect(reviewCount).toBe(1);
    expect(
      await prisma.userPermissions.count({
        where: { userId: legacyAdminId, isRoleDefault: true, granted: true },
      }),
    ).toBe(5);
    expect(
      await prisma.userPermissions.count({
        where: { userId: legacyManagerId, isRoleDefault: true, granted: true },
      }),
    ).toBe(5);

    const readPermission = await prisma.permissions.findUniqueOrThrow({
      where: { name: 'uploads:read' },
      select: { id: true },
    });
    await request(app.getHttpServer())
      .post(`/${prefix}/users/${legacyManagerId}/permissions`)
      .set('Authorization', `Bearer ${controllerToken}`)
      .send({ permissionIds: [readPermission.id] })
      .expect(201);
    const reapprovedRead = await prisma.userPermissions.findFirstOrThrow({
      where: {
        userId: legacyManagerId,
        permissionId: readPermission.id,
        isRoleDefault: false,
      },
      select: { granted: true, isRoleDefault: true },
    });
    expect(reapprovedRead).toEqual({ granted: true, isRoleDefault: false });

    await request(app.getHttpServer())
      .post(`/${prefix}/users/${legacyAdminId}/role`)
      .set('Authorization', `Bearer ${controllerToken}`)
      .send({ roleId: (await prisma.roles.findUniqueOrThrow({ where: { name: 'Teacher' } })).id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/${prefix}/users/${legacyManagerId}/role`)
      .set('Authorization', `Bearer ${controllerToken}`)
      .send({ roleId: (await prisma.roles.findUniqueOrThrow({ where: { name: 'Teacher' } })).id })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${legacyAdminToken}`)
      .expect(401);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${legacyManagerToken}`)
      .expect(401);

    const [legacyAdmin, legacyManager] = await Promise.all([
      prisma.users.findUniqueOrThrow({
        where: { id: legacyAdminId },
        select: { tokenVersion: true },
      }),
      prisma.users.findUniqueOrThrow({
        where: { id: legacyManagerId },
        select: { tokenVersion: true },
      }),
    ]);
    const freshLegacyAdminToken = await tokenFor(legacyAdminId, legacyAdmin.tokenVersion);
    const freshLegacyManagerToken = await tokenFor(legacyManagerId, legacyManager.tokenVersion);

    for (const action of [
      (token: string) =>
        request(app.getHttpServer())
          .get(`/${prefix}/uploads`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .get(`/${prefix}/uploads/${privateId}/content`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .patch(`/${prefix}/uploads/${privateId}/restore`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .delete(`/${prefix}/uploads/${privateId}`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .delete(`/${prefix}/uploads/${privateId}/hard`)
          .set('Authorization', `Bearer ${token}`),
    ]) {
      await action(freshLegacyAdminToken).expect(403);
    }

    await request(app.getHttpServer())
      .get(`/${prefix}/uploads`)
      .set('Authorization', `Bearer ${freshLegacyManagerToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/${prefix}/uploads/${managerPrivateId}/content`)
      .set('Authorization', `Bearer ${freshLegacyManagerToken}`)
      .expect(200);
    for (const action of [
      (token: string) =>
        request(app.getHttpServer())
          .get(`/${prefix}/uploads/${privateId}/content`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .patch(`/${prefix}/uploads/${privateId}/restore`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .delete(`/${prefix}/uploads/${privateId}`)
          .set('Authorization', `Bearer ${token}`),
      (token: string) =>
        request(app.getHttpServer())
          .delete(`/${prefix}/uploads/${privateId}/hard`)
          .set('Authorization', `Bearer ${token}`),
    ]) {
      await action(freshLegacyManagerToken).expect(403);
    }
  });
});
