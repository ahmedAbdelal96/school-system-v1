/**
 * Authentication Integration Tests
 *
 * Tests the complete authentication flow with real database:
 * - User registration → Login → Token refresh → Logout
 * - Failed login handling
 * - Session management
 *
 * Requires a provisioned test database.
 * Enable explicitly with: `RUN_DB_INTEGRATION=true`
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { TestDatabaseHelper } from '../helpers/test-database.helper';
import { PrismaService } from '../../src/database/prisma/prisma.service';

const runDbIntegration = process.env.RUN_DB_INTEGRATION === 'true';
const describeDbIntegration = runDbIntegration ? describe : describe.skip;

describeDbIntegration('Authentication Integration Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let testSchoolId: string;
  let testRoleId: string;

  // Test credentials
  const testUser = {
    email: 'integration@test.com',
    password: 'TestPassword123!',
    fullName: 'Integration Test User',
    phone: '1234567890',
  };

  let accessToken: string;
  let refreshToken: string;

  beforeAll(async () => {
    // Initialize test database
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient() as any as PrismaService;

    // Seed minimal data
    const seedData = await TestDatabaseHelper.seed();
    testSchoolId = seedData.school.id;
    testRoleId = seedData.roles.admin.id;

    // Create NestJS application
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
    await app.close();
  });

  beforeEach(async () => {
    // Clean up test user before each test
    await prisma.users.deleteMany({
      where: { email: testUser.email },
    });
  });

  describe('POST /api/v1/users - User Registration', () => {
    it('should create a new user successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.email).toBe(testUser.email);
      expect(response.body.fullName).toBe(testUser.fullName);
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('should return 409 if email already exists', async () => {
      // Create user first time
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(201);

      // Try to create again with same email
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(409);
    });

    it('should return 400 for invalid email format', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          email: 'invalid-email',
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(400);
    });

    it('should return 400 for weak password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          password: '123', // Too weak
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/login - User Login', () => {
    beforeEach(async () => {
      // Create user before login tests
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        })
        .expect(201);
    });

    it('should login successfully with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
            userAgent: 'Jest Test',
          },
          ipAddress: '127.0.0.1',
        })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe(testUser.email);

      // Store tokens for other tests
      accessToken = response.body.accessToken;
      refreshToken = response.body.refreshToken;
    });

    it('should return 401 for invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@test.com',
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        })
        .expect(401);
    });

    it('should return 401 for invalid password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword123!',
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        })
        .expect(401);
    });

    it('should track failed login attempts', async () => {
      // Make 3 failed attempts
      for (let i = 0; i < 3; i++) {
        await request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({
            email: testUser.email,
            password: 'WrongPassword',
            deviceInfo: {
              deviceId: 'test-device-1',
              deviceName: 'Test Device',
              deviceType: 'web',
            },
            ipAddress: '127.0.0.1',
          })
          .expect(401);
      }

      // Check failed login count in database
      const user = await prisma.users.findUnique({
        where: { email: testUser.email },
      });

      expect(user?.failedAttempts).toBeGreaterThan(0);
    });

    it('should reset failed attempts on successful login', async () => {
      // Make a failed attempt
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword',
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        })
        .expect(401);

      // Then successful login
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        })
        .expect(200);

      // Check failed attempts reset
      const user = await prisma.users.findUnique({
        where: { email: testUser.email },
      });

      expect(user?.failedAttempts).toBe(0);
    });
  });

  describe('GET /api/v1/auth/me - Get Current User', () => {
    beforeEach(async () => {
      // Create and login user
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        });

      accessToken = loginResponse.body.accessToken;
    });

    it('should return current user with valid token', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.email).toBe(testUser.email);
      expect(response.body.fullName).toBe(testUser.fullName);
    });

    it('should return 401 without token', async () => {
      await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    });

    it('should return 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });

  describe('POST /api/v1/auth/refresh - Refresh Token', () => {
    beforeEach(async () => {
      // Create and login user
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        });

      refreshToken = loginResponse.body.refreshToken;
    });

    it('should refresh tokens successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken,
        })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.refreshToken).not.toBe(refreshToken); // New refresh token
    });

    it('should return 401 with invalid refresh token', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken: 'invalid-refresh-token',
        })
        .expect(401);
    });
  });

  describe('POST /api/v1/auth/logout - Logout', () => {
    beforeEach(async () => {
      // Create and login user
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .send({
          ...testUser,
          roleId: testRoleId,
          schoolId: testSchoolId,
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
          deviceInfo: {
            deviceId: 'test-device-1',
            deviceName: 'Test Device',
            deviceType: 'web',
          },
          ipAddress: '127.0.0.1',
        });

      accessToken = loginResponse.body.accessToken;
      refreshToken = loginResponse.body.refreshToken;
    });

    it('should logout successfully', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          refreshToken,
        })
        .expect(200);

      // Try to use the same refresh token (should fail)
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken,
        })
        .expect(401);
    });

    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .send({
          refreshToken,
        })
        .expect(401);
    });
  });
});
