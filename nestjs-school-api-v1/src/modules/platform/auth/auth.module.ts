import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RoleGuard } from './guards/role.guard';
import { PersonaGuard } from './guards/persona.guard';
import { PermissionGuard } from './guards/permissions.guard';
import { SchoolScopeGuard } from './guards/school-scope.guard';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import { UsersModule } from '../users/users.module';

/**
 * ============================================================================
 * AUTH MODULE
 * ============================================================================
 *
 * Provides authentication and authorization infrastructure:
 *
 * **Authentication:**
 * - JWT-based stateless authentication
 * - Access & refresh token management
 * - Session management
 * - Multi-persona support
 *
 * **Authorization Guards (Applied Globally):**
 * 1. JwtAuthGuard - Validates JWT and attaches user to request
 * 2. RoleGuard - Enforces role-based access control
 * 3. PersonaGuard - Enforces business context (Teacher, Parent, etc.)
 * 4. PermissionGuard - Enforces fine-grained permissions
 * 5. SchoolScopeGuard - Enforces multi-tenant isolation
 *
 * **Usage:**
 * Use @Auth() decorator on controllers/routes to specify requirements.
 * Use @Public() decorator to bypass authentication.
 *
 * @example
 * @Auth({ roles: ['Admin'], personas: ['Teacher'] })
 * @example
 * @Public()
 * ============================================================================
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
        signOptions: {
          expiresIn: config.get<string>('jwt.accessExpiry') as any,
        },
      }),
    }),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    WsJwtGuard,
    // =========================================================
    // GLOBAL GUARDS (Applied to ALL routes by default)
    // =========================================================
    // Execution order: JWT → Role → Persona → Permission → SchoolScope
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard, // 1. Authentication (JWT validation)
    },
    {
      provide: APP_GUARD,
      useClass: RoleGuard, // 2. Role-based authorization
    },
    {
      provide: APP_GUARD,
      useClass: PersonaGuard, // 3. Business context validation
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard, // 4. Fine-grained permissions
    },
    {
      provide: APP_GUARD,
      useClass: SchoolScopeGuard, // 5. Multi-tenant isolation
    },
  ],
  exports: [AuthService, JwtStrategy, WsJwtGuard, PassportModule, JwtModule],
})
export class AuthModule {}
