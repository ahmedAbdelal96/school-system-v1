import {
  ExecutionContext,
  INestApplication,
  Module,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { promises as fs } from 'fs';
import * as path from 'path';
import request from 'supertest';

import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from '../../src/logger/logger.module';
import { UploadsModule } from '../../src/modules/operations/uploads/uploads.module';
import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';
import { TenantAuthorizationService } from '../../src/common/tenant/tenant-authorization.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const runDbIntegration = process.env.RUN_DB_INTEGRATION === 'true';
const describeDbIntegration = runDbIntegration ? describe : describe.skip;

type ProfileName = 'owner' | 'stranger' | 'crossSchool' | 'admin';

class UploadsTestJwtGuard {
  canActivate(context: ExecutionContext): boolean {
    const requestContext = context.switchToHttp().getRequest();
    if (requestContext.path?.endsWith('/public')) return true;
    const profile = requestContext.headers['x-test-profile'] as ProfileName | undefined;
    const actor = requestContext.app.locals.uploadProfiles?.[profile ?? ''];
    if (!actor) throw new UnauthorizedException('Missing or invalid test profile');
    requestContext.user = actor;
    return true;
  }
}

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), LoggerModule, UploadsModule],
  providers: [
    JwtAuthGuard,
    RoleGuard,
    PersonaGuard,
    PermissionGuard,
    SchoolScopeGuard,
    TenantAuthorizationService,
  ],
})
class UploadsSecurityTestModule {}

describeDbIntegration('Uploads HTTP security integration', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let testRoot: string;
  let schoolA: { id: string };
  let schoolB: { id: string };
  let owner: { id: string };
  let stranger: { id: string };
  let crossSchool: { id: string };
  let publicLogoId: string;
  let privateUploadId: string;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient();

    schoolA = await prisma.schools.create({
      data: { name: 'Uploads Security A', nameAr: 'أ', status: 'Active' },
    });
    schoolB = await prisma.schools.create({
      data: { name: 'Uploads Security B', nameAr: 'ب', status: 'Active' },
    });
    const adminRole = await prisma.roles.create({ data: { name: 'Admin', isSystem: true } });
    const parentRole = await prisma.roles.create({ data: { name: 'Parent', isSystem: true } });

    owner = await prisma.users.create({
      data: {
        fullName: 'Uploads Owner',
        email: 'uploads-owner@test.local',
        passwordHash: 'not-used',
        schoolId: schoolA.id,
        roleId: parentRole.id,
        status: 'Active',
      },
    });
    stranger = await prisma.users.create({
      data: {
        fullName: 'Uploads Stranger',
        email: 'uploads-stranger@test.local',
        passwordHash: 'not-used',
        schoolId: schoolA.id,
        roleId: parentRole.id,
        status: 'Active',
      },
    });
    crossSchool = await prisma.users.create({
      data: {
        fullName: 'Uploads Cross School',
        email: 'uploads-cross-school@test.local',
        passwordHash: 'not-used',
        schoolId: schoolB.id,
        roleId: adminRole.id,
        status: 'Active',
      },
    });

    const admin = await prisma.users.create({
      data: {
        fullName: 'Uploads Admin',
        email: 'uploads-admin@test.local',
        passwordHash: 'not-used',
        schoolId: schoolA.id,
        roleId: adminRole.id,
        status: 'Active',
      },
    });

    testRoot = path.resolve(process.env.UPLOAD_DIR || 'uploads');
    await fs.mkdir(testRoot, { recursive: true });
    const privatePath = path.join(
      process.env.UPLOAD_DIR || 'uploads',
      'documents',
      'security-private.pdf',
    );
    const privateThumbnailPath = path.join(
      process.env.UPLOAD_DIR || 'uploads',
      'documents',
      'thumb_security-private.pdf',
    );
    const publicPath = path.join(process.env.UPLOAD_DIR || 'uploads', 'schools', 'logo.png');
    await fs.mkdir(path.join(testRoot, 'documents'), { recursive: true });
    await fs.mkdir(path.join(testRoot, 'schools'), { recursive: true });
    await fs.writeFile(
      path.join(testRoot, 'documents', 'security-private.pdf'),
      '%PDF-test-private',
    );
    await fs.writeFile(
      path.join(testRoot, 'documents', 'thumb_security-private.pdf'),
      '%PDF-test-thumb',
    );
    await fs.writeFile(
      path.join(testRoot, 'schools', 'logo.png'),
      Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    );

    const privateUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'security-private.pdf',
        originalName: 'security-private.pdf',
        mimeType: 'application/pdf',
        size: 17,
        extension: 'pdf',
        path: privatePath,
        thumbnailPath: privateThumbnailPath,
        url: '/legacy/uploads/documents/security-private.pdf',
        storageProvider: 'local',
        category: 'Document',
        accessLevel: 'Private',
        uploadedBy: owner.id,
      },
    });
    privateUploadId = privateUpload.id;

    const publicUpload = await prisma.uploads.create({
      data: {
        schoolId: schoolA.id,
        fileName: 'logo.png',
        originalName: 'logo.png',
        mimeType: 'image/png',
        size: 4,
        extension: 'png',
        path: publicPath,
        url: '/legacy/uploads/schools/logo.png',
        storageProvider: 'local',
        category: 'Logo',
        accessLevel: 'Public',
        relatedEntity: 'schools',
        relatedEntityId: schoolA.id,
        uploadedBy: admin.id,
      },
    });
    publicLogoId = publicUpload.id;

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [UploadsSecurityTestModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideGuard(JwtAuthGuard)
      .useClass(UploadsTestJwtGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.setGlobalPrefix('api/v1');
    app.getHttpAdapter().getInstance().locals.uploadProfiles = {
      owner: {
        sub: owner.id,
        schoolId: schoolA.id,
        roles: ['Parent'],
        personas: ['Parent'],
        permissions: ['uploads:upload'],
        tokenVersion: 1,
      } satisfies AuthUserContext,
      stranger: {
        sub: stranger.id,
        schoolId: schoolA.id,
        roles: ['Parent'],
        personas: ['Parent'],
        permissions: ['uploads:upload'],
        tokenVersion: 1,
      } satisfies AuthUserContext,
      crossSchool: {
        sub: crossSchool.id,
        schoolId: schoolB.id,
        roles: ['Admin'],
        personas: ['Staff'],
        permissions: ['uploads:read'],
        tokenVersion: 1,
      } satisfies AuthUserContext,
      admin: {
        sub: admin.id,
        schoolId: schoolA.id,
        roles: ['Admin'],
        personas: ['Staff'],
        permissions: [
          'uploads:read',
          'uploads:upload',
          'uploads:manage',
          'uploads:restore',
          'uploads:hard-delete',
        ],
        tokenVersion: 1,
      } satisfies AuthUserContext,
    };
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (testRoot) {
      await fs.rm(path.join(testRoot, 'documents'), { recursive: true, force: true });
      await fs.rm(path.join(testRoot, 'schools'), { recursive: true, force: true });
    }
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('denies a same-school wrong owner even when the file id is known', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/uploads/${privateUploadId}/content`)
      .set('x-test-profile', 'stranger')
      .expect(403);
  });

  it('denies cross-school access and direct legacy static URLs', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/uploads/${privateUploadId}/content`)
      .set('x-test-profile', 'crossSchool')
      .expect(404);

    await request(app.getHttpServer()).get('/uploads/documents/security-private.pdf').expect(404);

    await request(app.getHttpServer()).get(`/api/v1/uploads/${privateUploadId}/public`).expect(404);
  });

  it('allows an explicitly linked public school logo anonymously', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/uploads/${publicLogoId}/public`)
      .expect(200);
    expect(response.headers['content-type']).toContain('image/png');
  });

  it('protects previously generated thumbnails and rejects malicious entity paths over HTTP', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/uploads/${privateUploadId}/content?thumbnail=true`)
      .set('x-test-profile', 'stranger')
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/uploads')
      .set('x-test-profile', 'owner')
      .field('category', 'Document')
      .field('relatedEntity', '../outside')
      .attach('file', Buffer.from('%PDF-test'), 'malicious.pdf')
      .expect(400);
  });

  it('rejects invalid pagination and never exposes raw storage paths', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/uploads')
      .set('x-test-profile', 'stranger')
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/uploads?page=0&limit=101')
      .set('x-test-profile', 'admin')
      .expect(400);

    const response = await request(app.getHttpServer())
      .get('/api/v1/uploads?page=1&limit=10')
      .set('x-test-profile', 'admin')
      .expect(200);
    expect(response.body.data[0]).not.toHaveProperty('path');
    expect(response.body.data[0]).not.toHaveProperty('thumbnailPath');
  });
});
