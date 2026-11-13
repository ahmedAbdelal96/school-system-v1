/**
 * AuthService Unit Tests
 *
 * Tests for authentication service including:
 * - Login functionality
 * - Token generation
 * - Password validation
 * - Failed login handling
 * - Account locking
 */

import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { SchemaManagerService } from '../../../database/prisma/schema-manager.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { LoginDto } from './dto';
import { UserQueryService } from '../users/services/user-query.service';

// Mock bcrypt
jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: jest.Mocked<PrismaService>;
  let jwtService: jest.Mocked<JwtService>;
  let logger: jest.Mocked<AppLoggerService>;

  // Test data
  const mockUser = {
    id: 'user-1',
    email: 'test@example.com',
    passwordHash: '$2b$10$hashedPassword',
    fullName: 'Test User',
    status: 'Active',
    lockedUntil: null,
    failedLoginAttempts: 0,
    roleId: 'role-1',
    schoolId: 'school-1',
    roles: {
      id: 'role-1',
      name: 'Admin',
      description: 'Administrator',
      isSystemRole: true,
    },
    schools: {
      id: 'school-1',
      nameEn: 'Test School',
      nameAr: 'مدرسة الاختبار',
      status: 'Active',
    },
    userPermissions: [],
  };

  const mockLoginDto: LoginDto = {
    email: 'test@example.com',
    password: 'password123',
    deviceInfo: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    ipAddress: '127.0.0.1',
  };

  beforeEach(async () => {
    // Create mocks
    const mockPrismaService = {
      users: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      failedLogins: {
        create: jest.fn(),
        count: jest.fn(),
      },
      loginHistory: {
        create: jest.fn(),
      },
      refreshTokens: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({ id: 'old-session' }),
        deleteMany: jest.fn(),
        delete: jest.fn(),
      },
      auditLogs: {
        create: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(mockPrismaService)),
    };

    const mockJwtService = {
      sign: jest.fn(),
      signAsync: jest
        .fn()
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token'),
      verify: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config = {
          JWT_ACCESS_SECRET: 'test-secret',
          JWT_REFRESH_SECRET: 'test-refresh-secret',
          JWT_ACCESS_EXPIRY: '15m',
          JWT_REFRESH_EXPIRY: '7d',
        };
        return config[key];
      }),
    };

    const mockSchemaManager = {
      getSchemaForSchool: jest.fn(),
    };

    const mockLogger = {
      setContext: jest.fn(),
      log: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: SchemaManagerService, useValue: mockSchemaManager },
        { provide: AppLoggerService, useValue: mockLogger },
        {
          provide: UserQueryService,
          useValue: {
            getAuthSnapshot: jest.fn().mockResolvedValue({
              sub: mockUser.id,
              email: mockUser.email,
              fullName: mockUser.fullName,
              roleId: mockUser.roleId,
              schoolId: mockUser.schoolId,
              roles: [mockUser.roles.name],
              personas: [],
              permissions: [],
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService) as jest.Mocked<PrismaService>;
    jwtService = module.get(JwtService) as jest.Mocked<JwtService>;
    logger = module.get(AppLoggerService) as jest.Mocked<AppLoggerService>;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Service Initialization', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should set logger context', () => {
      expect(logger.setContext).toHaveBeenCalledWith('AuthService');
    });
  });

  describe('login', () => {
    beforeEach(() => {
      // Setup default mocks for successful login
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(0);
      (prismaService.refreshTokens.count as jest.Mock).mockResolvedValue(0);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwtService.sign as jest.Mock)
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce('refresh-token');
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');
    });

    it('should successfully login with valid credentials', async () => {
      const result = await service.login(mockLoginDto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
      expect(result.user.id).toBe(mockUser.id);
    });

    it('should call prisma.users.findUnique with correct email', async () => {
      await service.login(mockLoginDto);

      expect(prismaService.users.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { email: mockLoginDto.email } }),
      );
    });

    it('should verify password using bcrypt.compare', async () => {
      await service.login(mockLoginDto);

      expect(bcrypt.compare).toHaveBeenCalledWith(mockLoginDto.password, mockUser.passwordHash);
    });

    it('should throw UnauthorizedException for invalid email', async () => {
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(mockLoginDto)).rejects.toThrow('Invalid credentials');
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(mockLoginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      const inactiveUser = { ...mockUser, status: 'Inactive' };
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(inactiveUser);

      await expect(service.login(mockLoginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for locked account', async () => {
      const lockedUser = {
        ...mockUser,
        lockedUntil: new Date(Date.now() + 10 * 60 * 1000), // Locked for 10 more minutes
      };
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(lockedUser);

      await expect(service.login(mockLoginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should generate access and refresh tokens', async () => {
      const result = await service.login(mockLoginDto);

      expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
    });

    it('should create login history record', async () => {
      await service.login(mockLoginDto);

      expect(prismaService.auditLogs.create).toHaveBeenCalled();
    });

    it('should create refresh token record', async () => {
      await service.login(mockLoginDto);

      expect(prismaService.refreshTokens.create).toHaveBeenCalled();
    });

    it('should reset failed login attempts on successful login', async () => {
      const userWithFailedAttempts = { ...mockUser, failedLoginAttempts: 3 };
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(userWithFailedAttempts);

      await service.login(mockLoginDto);

      expect(prismaService.users.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id },
          data: expect.objectContaining({
            failedAttempts: 0,
            lockedUntil: null,
          }),
        }),
      );
    });

    it('should increment failed login attempts on failed login', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      try {
        await service.login(mockLoginDto);
      } catch {
        // Expected to fail
      }

      expect(prismaService.failedLogins.create).toHaveBeenCalled();
    });
  });

  describe('Token Generation', () => {
    it('should generate access token with correct payload', async () => {
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(0);
      (prismaService.refreshTokens.count as jest.Mock).mockResolvedValue(0);

      await service.login(mockLoginDto);

      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: mockUser.id,
          email: mockUser.email,
          roleId: mockUser.roleId,
          schoolId: mockUser.schoolId,
        }),
        expect.any(Object),
      );
    });
  });

  describe('Rate Limiting', () => {
    it('should check IP-based rate limiting', async () => {
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(0);
      (prismaService.refreshTokens.count as jest.Mock).mockResolvedValue(0);

      await service.login(mockLoginDto);

      expect(prismaService.failedLogins.count).toHaveBeenCalled();
    });

    it('should throw error when IP rate limit exceeded', async () => {
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(15); // Exceeds limit

      await expect(service.login(mockLoginDto)).rejects.toThrow();
    });
  });

  describe('Session Management', () => {
    it('should create new session on login', async () => {
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(0);
      (prismaService.refreshTokens.count as jest.Mock).mockResolvedValue(0);

      await service.login(mockLoginDto);

      expect(prismaService.refreshTokens.create).toHaveBeenCalled();
    });

    it('should limit number of active sessions', async () => {
      (prismaService.users.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (prismaService.failedLogins.count as jest.Mock).mockResolvedValue(0);
      (prismaService.refreshTokens.count as jest.Mock).mockResolvedValue(6); // Exceeds max

      await service.login(mockLoginDto);

      // Should delete oldest session
      expect(prismaService.refreshTokens.delete).toHaveBeenCalledWith({
        where: { id: 'old-session' },
      });
    });
  });
});
