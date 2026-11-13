/**
 * Security Module
 *
 * Provides security-related services and utilities to the application.
 * This module is global, so all security services are available throughout the app.
 *
 * Services Provided:
 * - EncryptionUtil: Data encryption/decryption
 * - TwoFactorUtil: 2FA authentication
 * - EmailVerificationUtil: Email verification
 *
 * @module SecurityModule
 */

import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  EncryptionUtil,
  TwoFactorUtil,
  EmailVerificationUtil,
} from '../../../common/utils/security';
import securityConfig from '../../../config/security.config';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { SecurityController } from './security.controller';
import { SecurityService } from './security.service';

@Global() // Make this module global so services are available everywhere
@Module({
  imports: [
    // Load security configuration
    ConfigModule.forFeature(securityConfig),
    PrismaModule,
  ],
  providers: [
    // Security utilities
    EncryptionUtil,
    TwoFactorUtil,
    EmailVerificationUtil,
    SecurityService,
  ],
  controllers: [SecurityController],
  exports: [
    // Export utilities for use in other modules
    EncryptionUtil,
    TwoFactorUtil,
    EmailVerificationUtil,
    SecurityService,
  ],
})
export class SecurityModule {}
