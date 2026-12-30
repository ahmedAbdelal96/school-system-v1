/**
 * Security Configuration
 *
 * Centralized security settings for the application including:
 * - Helmet.js configuration for security headers
 * - CSRF protection settings
 * - 2FA configuration
 * - Email verification settings
 * - Encryption keys and algorithms
 *
 * @module SecurityConfig
 */

import { registerAs } from '@nestjs/config';

export default registerAs('security', () => ({
  /**
   * Helmet.js Security Headers Configuration
   * Protects against common web vulnerabilities like XSS, clickjacking, etc.
   */
  helmet: {
    // Content Security Policy - Controls which resources can be loaded
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles (needed for some frameworks)
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Allow scripts from self
        imgSrc: ["'self'", 'data:', 'https:', 'blob:'], // Allow images from various sources
        connectSrc: ["'self'"], // API connections
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"], // Disable plugins
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"], // Prevent iframe embedding
      },
    },
    // Cross-Origin policies
    crossOriginEmbedderPolicy: false, // Disable for compatibility
    crossOriginResourcePolicy: { policy: 'cross-origin' },

    // Other security headers
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' }, // Prevent clickjacking
    hidePoweredBy: true, // Hide X-Powered-By header
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
    ieNoOpen: true,
    noSniff: true, // Prevent MIME type sniffing
    originAgentCluster: true,
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    referrerPolicy: { policy: 'no-referrer' },
    xssFilter: true,
  },

  /**
   * CSRF Protection Configuration
   * Prevents Cross-Site Request Forgery attacks
   */
  csrf: {
    enabled: process.env.CSRF_ENABLED === 'true' || true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // Only HTTPS in production
      sameSite: 'strict' as const,
      maxAge: 3600000, // 1 hour
      key: '_csrf',
    },
    // Routes that don't need CSRF protection (like API endpoints using JWT)
    ignoredRoutes: [
      '/api/v1/auth/login',
      '/api/v1/auth/refresh',
      '/api/v1/auth/logout',
      '/api/docs',
      '/api-docs-json',
      '/health',
    ],
  },

  /**
   * Two-Factor Authentication (2FA) Configuration
   * Uses TOTP (Time-based One-Time Password) algorithm
   */
  twoFactor: {
    enabled: true,
    issuer: process.env.TWO_FACTOR_ISSUER || 'Smart School System',
    window: 2, // Allow codes from 2 time steps before/after current time
    step: 30, // Time step in seconds (standard is 30s)
    algorithm: 'sha1' as const, // TOTP algorithm
    digits: 6, // Number of digits in the code
    qrCodeSize: 200, // QR code size in pixels

    // Roles that require 2FA (can be made mandatory)
    mandatoryRoles: ['SUPERADMIN', 'ADMIN', 'FINANCE'],

    // Grace period after enabling 2FA (in hours)
    gracePeriod: 24,
  },

  /**
   * Email Verification Configuration
   */
  emailVerification: {
    enabled: true,
    tokenExpiry: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    resendCooldown: 5 * 60 * 1000, // 5 minutes cooldown between resends
    maxResendAttempts: 5, // Maximum resend attempts per day

    // Require email verification for these roles
    requiredRoles: ['SUPERADMIN', 'ADMIN', 'FINANCE', 'TEACHER', 'PARENT'],

    // Allow login without verification (but with limited access)
    allowUnverifiedLogin: false,
  },

  /**
   * Data Encryption Configuration
   * For encrypting sensitive data at rest in the database
   */
  encryption: {
    // Encryption algorithm (AES-256-GCM is recommended for security and performance)
    algorithm: 'aes-256-gcm' as const,

    // Encryption key — environment only, never a hardcoded fallback.
    // A known fallback key would make every encrypted field readable by
    // anyone with the source. EncryptionUtil fails fast when it is absent.
    key: process.env.ENCRYPTION_KEY,

    // IV (Initialization Vector) length
    ivLength: 16,

    // Authentication tag length for GCM mode
    authTagLength: 16,

    // Salt length for key derivation
    saltLength: 32,

    // Fields to encrypt in database (sensitive data)
    encryptedFields: [
      'nationalId', // National ID numbers
      'passportNumber', // Passport numbers
      'taxNumber', // Tax identification numbers
      'bankAccount', // Bank account numbers
      'salary', // Salary information
      'medicalInfo', // Sensitive medical information
      'emergencyContact', // Emergency contact details (phone numbers)
    ],
  },

  /**
   * Password Policy Configuration
   * Enforces strong password requirements
   */
  passwordPolicy: {
    minLength: 8,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    preventCommonPasswords: true,

    // Password history - prevent reusing last N passwords
    historyCount: 5,

    // Password expiry (in days) - 0 means never expires
    expiryDays: 90,

    // Warn user N days before password expires
    expiryWarningDays: 7,
  },

  /**
   * Session Security Configuration
   */
  session: {
    // Maximum concurrent sessions per user
    maxConcurrentSessions: 5,

    // Session timeout (in minutes)
    timeout: 120, // 2 hours

    // Absolute timeout (in hours) - force re-login
    absoluteTimeout: 24, // 24 hours

    // Require re-authentication for sensitive operations
    requireReAuth: true,

    // Re-auth timeout (in minutes)
    reAuthTimeout: 15,
  },

  /**
   * Account Lockout Configuration
   * Protection against brute force attacks
   */
  accountLockout: {
    // Enable account lockout
    enabled: true,

    // Maximum failed login attempts before lockout
    maxAttempts: 5,

    // Lockout duration (in minutes)
    lockoutDuration: 15,

    // Reset failed attempts counter after successful login
    resetOnSuccess: true,

    // Increase lockout duration on repeated lockouts
    progressiveLockout: true,

    // Maximum lockout duration (in hours) for progressive lockout
    maxLockoutDuration: 24,
  },

  /**
   * API Security Configuration
   */
  api: {
    // API key header name
    apiKeyHeader: 'X-API-Key',

    // Enable API key authentication for certain endpoints
    apiKeyEnabled: false,

    // Request signature verification (HMAC)
    signatureEnabled: false,
    signatureHeader: 'X-Signature',
    signatureAlgorithm: 'sha256',
  },

  /**
   * Audit Log Configuration
   * Track security-related events
   */
  audit: {
    // Enable audit logging
    enabled: true,

    // Events to audit
    events: [
      'login',
      'logout',
      'login_failed',
      'password_change',
      'password_reset',
      'email_change',
      'email_verification',
      '2fa_enabled',
      '2fa_disabled',
      '2fa_verified',
      '2fa_failed',
      'account_locked',
      'account_unlocked',
      'permission_change',
      'role_change',
      'sensitive_data_access',
      'sensitive_data_change',
    ],

    // Retention period (in days)
    retentionDays: 365,
  },

  /**
   * IP Allowlist/Blocklist Configuration
   */
  ipControl: {
    // Enable IP-based access control
    enabled: false,

    // Allowlist mode (if true, only IPs in allowlist can access)
    allowlistMode: false,

    // IP allowlist (CIDR notation supported)
    allowlist: [],

    // IP blocklist
    blocklist: [],

    // Check IP for these roles only
    checkRoles: ['SUPERADMIN'],
  },

  /**
   * File Upload Security
   */
  fileUpload: {
    // Scan uploaded files for malware (requires ClamAV or similar)
    scanFiles: false,

    // Maximum file size (in bytes)
    maxSize: 10 * 1024 * 1024, // 10MB

    // Allowed MIME types
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],

    // Sanitize filenames
    sanitizeFilenames: true,

    // Generate random filenames
    randomizeFilenames: true,
  },
}));
