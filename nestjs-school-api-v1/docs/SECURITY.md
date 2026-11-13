# 🔒 Security Implementation Guide

## Overview

This document describes the comprehensive security features implemented in the Smart School Management System API. The system follows industry best practices and security standards to protect sensitive data and prevent common vulnerabilities.

---

## 📋 Table of Contents

1. [Security Features Overview](#security-features-overview)
2. [Helmet.js Security Headers](#helmetjs-security-headers)
3. [Two-Factor Authentication (2FA)](#two-factor-authentication-2fa)
4. [Email Verification](#email-verification)
5. [Data Encryption](#data-encryption)
6. [CSRF Protection](#csrf-protection)
7. [Authentication & Authorization](#authentication--authorization)
8. [Rate Limiting](#rate-limiting)
9. [Security Configuration](#security-configuration)
10. [Best Practices](#best-practices)
11. [Migration Guide](#migration-guide)

---

## Security Features Overview

### ✅ Implemented Security Features

| Feature                | Status    | Description                                 |
| ---------------------- | --------- | ------------------------------------------- |
| **Helmet.js**          | ✅ Active | Security headers (XSS, Clickjacking, etc.)  |
| **2FA (TOTP)**         | ✅ Active | Time-based One-Time Password authentication |
| **Email Verification** | ✅ Active | Email ownership verification                |
| **Data Encryption**    | ✅ Active | AES-256-GCM encryption for sensitive data   |
| **CSRF Protection**    | ✅ Ready  | Cross-Site Request Forgery protection       |
| **JWT Authentication** | ✅ Active | Secure token-based authentication           |
| **Rate Limiting**      | ✅ Active | DDoS and brute-force protection             |
| **Input Validation**   | ✅ Active | SQL injection and XSS prevention            |
| **Audit Logging**      | ✅ Active | Track all security-related events           |
| **Session Management** | ✅ Active | Concurrent session control                  |
| **Account Lockout**    | ✅ Active | Brute-force protection                      |

---

## Helmet.js Security Headers

### What is Helmet.js?

Helmet.js is a collection of middleware functions that set various HTTP headers to help protect your app from well-known web vulnerabilities.

### Enabled Security Headers

```typescript
// Configured in: src/config/security.config.ts
{
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  frameguard: { action: 'deny' }, // Prevents clickjacking
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  },
  noSniff: true, // Prevents MIME type sniffing
  xssFilter: true, // Enables XSS filter
}
```

### What These Headers Protect Against

- **Content Security Policy (CSP)**: Prevents XSS attacks by controlling which resources can be loaded
- **Frameguard**: Prevents clickjacking attacks
- **HSTS**: Forces HTTPS connections
- **noSniff**: Prevents MIME type sniffing
- **XSS Filter**: Adds extra XSS protection

---

## Two-Factor Authentication (2FA)

### Overview

2FA adds an extra layer of security by requiring users to provide two forms of identification:

1. Something they know (password)
2. Something they have (authenticator app code)

### Implementation Details

- **Algorithm**: TOTP (Time-based One-Time Password) - RFC 6238
- **Code Length**: 6 digits
- **Time Step**: 30 seconds
- **Window**: ±2 steps (±60 seconds) for clock drift tolerance
- **Supported Apps**: Google Authenticator, Authy, Microsoft Authenticator, etc.

### API Endpoints

#### 1. Enable 2FA

```http
POST /api/v1/auth/2fa/enable
Content-Type: application/json
Authorization: Bearer {access_token}

{
  "password": "user_password"
}
```

**Response:**

```json
{
  "secret": "JBSWY3DPEHPK3PXP",
  "otpAuthUrl": "otpauth://totp/SmartSchool:user@example.com?secret=...",
  "qrCodeDataUrl": "data:image/png;base64,...",
  "backupCodes": [
    "ABCD-EFGH-IJKL",
    "MNOP-QRST-UVWX"
    // ... 6 more codes
  ]
}
```

#### 2. Verify 2FA Setup

```http
POST /api/v1/auth/2fa/verify-setup
Content-Type: application/json
Authorization: Bearer {access_token}

{
  "code": "123456"
}
```

#### 3. Login with 2FA

**Step 1: Login with username/password**

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}
```

**Response (if 2FA enabled):**

```json
{
  "twoFactorRequired": true,
  "tempToken": "temporary_token_here"
}
```

**Step 2: Verify 2FA code**

```http
POST /api/v1/auth/2fa/verify
Content-Type: application/json

{
  "tempToken": "temporary_token_here",
  "code": "123456"
}
```

**Response:**

```json
{
  "accessToken": "full_access_token",
  "refreshToken": "refresh_token",
  "user": { ... }
}
```

#### 4. Use Backup Code

```http
POST /api/v1/auth/2fa/backup-code
Content-Type: application/json

{
  "tempToken": "temporary_token_here",
  "backupCode": "ABCD-EFGH-IJKL"
}
```

#### 5. Disable 2FA

```http
POST /api/v1/auth/2fa/disable
Content-Type: application/json
Authorization: Bearer {access_token}

{
  "password": "user_password",
  "code": "123456"
}
```

#### 6. Regenerate Backup Codes

```http
POST /api/v1/auth/2fa/regenerate-backup-codes
Content-Type: application/json
Authorization: Bearer {access_token}

{
  "password": "user_password",
  "code": "123456"
}
```

### Database Schema

```prisma
model Users {
  twoFactorEnabled     Boolean   @default(false)
  twoFactorSecret      String?   @db.Text // Encrypted
  twoFactorEnabledAt   DateTime? @db.Timestamp(6)
  backupCodes          String[]  // Hashed
  backupCodesUsedAt    Json?     // Track usage
}
```

### Security Considerations

1. **Secret Storage**: 2FA secrets are encrypted using AES-256-GCM before storing in database
2. **Backup Codes**: Stored hashed (like passwords), single-use only
3. **Time Window**: ±60 seconds tolerance for clock drift
4. **Mandatory Roles**: Can enforce 2FA for specific roles (SUPERADMIN, ADMIN, FINANCE)

---

## Email Verification

### Overview

Email verification ensures that users own the email addresses they register with. This prevents:

- Fake account creation
- Email spoofing
- Unauthorized access

### Features

- **Secure Tokens**: 64-character cryptographically secure random tokens
- **Expiry**: Tokens expire after 24 hours
- **Resend Cooldown**: 5-minute cooldown between resend attempts
- **Rate Limiting**: Maximum 5 resend attempts per day
- **Welcome Email**: Automatic welcome email after successful verification

### API Endpoints

#### 1. Resend Verification Email

```http
POST /api/v1/auth/email/resend
Content-Type: application/json

{
  "email": "user@example.com"
}
```

#### 2. Verify Email

```http
GET /api/v1/auth/email/verify?token={verification_token}
```

Or:

```http
POST /api/v1/auth/email/verify
Content-Type: application/json

{
  "token": "verification_token_here"
}
```

#### 3. Change Email

```http
POST /api/v1/auth/email/change
Content-Type: application/json
Authorization: Bearer {access_token}

{
  "newEmail": "newemail@example.com",
  "password": "current_password"
}
```

### Email Templates

The system includes professional HTML email templates for:

1. **Verification Email**: Sent when user registers or changes email
   - Contains verification link
   - Expires in 24 hours
   - Branded design with school logo

2. **Welcome Email**: Sent after successful verification
   - Welcomes user to the platform
   - Provides next steps
   - Links to dashboard

### Database Schema

```prisma
model Users {
  emailVerified                Boolean?  @default(false)
  emailVerifiedAt              DateTime? @db.Timestamp(6)
  emailVerificationToken       String?   @db.VarChar(255)
  emailVerificationExpiry      DateTime? @db.Timestamp(6)
  emailVerificationResendCount Int?      @default(0)
  emailVerificationLastSent    DateTime? @db.Timestamp(6)
}
```

### Configuration

```typescript
// src/config/security.config.ts
emailVerification: {
  enabled: true,
  tokenExpiry: 24 * 60 * 60 * 1000, // 24 hours
  resendCooldown: 5 * 60 * 1000, // 5 minutes
  maxResendAttempts: 5, // per day
  requiredRoles: ['SUPERADMIN', 'ADMIN', 'FINANCE', 'TEACHER', 'PARENT'],
  allowUnverifiedLogin: false, // Require verification before full access
}
```

---

## Data Encryption

### Overview

Sensitive data is encrypted at rest using AES-256-GCM (Galois/Counter Mode), providing both confidentiality and authenticity.

### Encryption Algorithm

- **Algorithm**: AES-256-GCM
- **Key Size**: 256 bits (32 bytes)
- **IV (Initialization Vector)**: 16 bytes (random per encryption)
- **Auth Tag**: 16 bytes (for integrity verification)

### What Gets Encrypted

The following sensitive fields are encrypted in the database:

- National ID numbers
- Passport numbers
- Tax identification numbers
- Bank account numbers
- Salary information
- Medical information
- Emergency contact details (phone numbers)

### Usage Examples

#### Encrypting Data

```typescript
import { EncryptionUtil } from '@/common/utils/security';

// Inject in service
constructor(private encryptionUtil: EncryptionUtil) {}

// Encrypt a single value
const encrypted = this.encryptionUtil.encrypt('sensitive-data');
// Returns: { iv: '...', encryptedData: '...', authTag: '...' }

// Encrypt and store as string (for database)
const encryptedString = this.encryptionUtil.encryptToString('sensitive-data');
// Returns: '{"iv":"...","encryptedData":"...","authTag":"..."}'

// Encrypt multiple fields in an object
const user = {
  name: 'John Doe',
  nationalId: '1234567890',
  email: 'john@example.com'
};

const encrypted = this.encryptionUtil.encryptFields(user, ['nationalId']);
// Returns: { name: 'John Doe', nationalId: '{"iv":...}', email: '...' }
```

#### Decrypting Data

```typescript
// Decrypt a single value
const decrypted = this.encryptionUtil.decrypt(encrypted);
// Returns: 'sensitive-data'

// Decrypt from string
const decrypted = this.encryptionUtil.decryptFromString(encryptedString);
// Returns: 'sensitive-data'

// Decrypt multiple fields
const decrypted = this.encryptionUtil.decryptFields(encrypted, ['nationalId']);
// Returns: { name: 'John Doe', nationalId: '1234567890', email: '...' }
```

### Key Management

⚠️ **CRITICAL**: The encryption key MUST be changed in production!

```bash
# Generate a secure 32-byte key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Add to .env
ENCRYPTION_KEY=your_generated_key_here
```

**Best Practices:**

1. **Never commit** the encryption key to version control
2. **Use environment variables** to store the key
3. **Rotate keys** periodically (requires re-encryption of data)
4. **Use different keys** for different environments (dev, staging, prod)
5. **Store keys securely** (AWS Secrets Manager, Azure Key Vault, etc.)

### Security Features

1. **Random IV**: Each encryption uses a unique random IV, preventing pattern analysis
2. **Authentication Tag**: GCM mode provides an auth tag that ensures data integrity
3. **Constant-Time Comparison**: All comparisons use timing-safe methods to prevent timing attacks
4. **Key Derivation**: Master key is derived using SHA-256 for consistent key length

---

## CSRF Protection

### Overview

CSRF (Cross-Site Request Forgery) protection prevents attackers from making unauthorized requests on behalf of authenticated users.

### Configuration

```typescript
// src/config/security.config.ts
csrf: {
  enabled: true,
  cookie: {
    httpOnly: true,
    secure: true, // HTTPS only in production
    sameSite: 'strict',
    maxAge: 3600000, // 1 hour
    key: '_csrf',
  },
  // Routes that don't need CSRF protection
  ignoredRoutes: [
    '/api/v1/auth/login',
    '/api/v1/auth/refresh',
    '/api/docs',
  ],
}
```

### Implementation Status

✅ Configuration ready
⏳ Middleware implementation pending

**Note**: CSRF protection is configured but middleware implementation is pending. For full implementation, add CSRF middleware to main.ts.

---

## Authentication & Authorization

### JWT Strategy

- **Access Token**: Short-lived (2 hours default)
- **Refresh Token**: Long-lived (7 days default)
- **Token Rotation**: Refresh tokens are rotated on use
- **Token Versioning**: Can invalidate all tokens by incrementing version

### Multi-Layer Guards

```typescript
// 1. JWT Authentication Guard
@UseGuards(JwtAuthGuard)
// Verifies JWT token

// 2. Roles Guard
@Roles('Admin', 'Teacher')
// Checks user role

// 3. Permissions Guard
@RequirePermissions('VIEW_STUDENTS', 'CREATE_STUDENTS')
// Checks specific permissions

// 4. School Access Guard
@RequireSchoolAccess()
// Ensures user can only access their school's data

// 5. Email Verified Guard
@UseGuards(EmailVerifiedGuard)
// Requires verified email

// 6. Two-Factor Guard
@UseGuards(TwoFactorGuard)
// Requires 2FA if enabled
```

### Session Management

- **Maximum Sessions**: 5 concurrent sessions per user
- **Session Tracking**: IP, User Agent, login time
- **Device Management**: Users can view and revoke sessions

---

## Rate Limiting

### Two-Layer Rate Limiting

#### 1. Global Rate Limiting (NestJS Throttler)

```typescript
// Default: 100 requests per minute
ThrottlerModule.forRoot([
  {
    ttl: 60_000,
    limit: 100,
  },
]);
```

#### 2. Database-Driven Rate Limiting

- **Granular Control**: Per user, IP, endpoint, or school
- **Configurable Limits**: Different limits for different resources
- **Violations Tracking**: Logs all rate limit violations
- **Automatic Lockout**: Can automatically lock accounts on excessive violations

### Configuration Example

```typescript
// Different limits for different endpoints
{
  '/api/v1/auth/login': { limit: 5, ttl: 300000 }, // 5 per 5 minutes
  '/api/v1/auth/refresh': { limit: 10, ttl: 60000 }, // 10 per minute
  '/api/v1/students': { limit: 100, ttl: 60000 }, // 100 per minute
}
```

---

## Security Configuration

### Environment Variables

```bash
# .env file

# ===============================================
# ADVANCED SECURITY FEATURES
# ===============================================

# Encryption Key (32 bytes for AES-256)
# Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=your-32-byte-encryption-key-change-this-in-production!!

# CSRF Protection
CSRF_ENABLED=true

# Two-Factor Authentication
TWO_FACTOR_ISSUER=Smart School System

# Email Verification
EMAIL_VERIFICATION_ENABLED=true

# SMTP Configuration (required for email verification)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>

# Frontend URLs (for email links)
DASHBOARD_URL=http://localhost:3000
```

### Configuration File

All security settings can be customized in:

```
src/config/security.config.ts
```

---

## Best Practices

### For Developers

1. **Never Log Sensitive Data**

   ```typescript
   // ❌ Bad
   logger.log(`User password: ${password}`);

   // ✅ Good
   logger.log(`User authenticated: ${email.substring(0, 3)}***`);
   ```

2. **Always Validate Input**

   ```typescript
   // Use DTOs with class-validator
   class CreateUserDto {
     @IsEmail()
     @IsNotEmpty()
     email: string;
   }
   ```

3. **Use Parameterized Queries**

   ```typescript
   // ✅ Good (Prisma automatically uses parameterized queries)
   await prisma.user.findUnique({ where: { email } });

   // ❌ Never use raw SQL with string concatenation
   ```

4. **Encrypt Sensitive Data**

   ```typescript
   // Before saving to database
   const encrypted = this.encryptionUtil.encryptToString(nationalId);
   await prisma.user.update({
     where: { id },
     data: { nationalId: encrypted },
   });
   ```

5. **Use Constant-Time Comparison**
   ```typescript
   // For tokens, passwords, etc.
   const isValid = this.encryptionUtil.constantTimeCompare(providedToken, storedToken);
   ```

### For Administrators

1. **Change Default Keys**
   - Change `ENCRYPTION_KEY` in production
   - Use strong, random keys (32+ bytes)

2. **Enable HTTPS**
   - Always use HTTPS in production
   - Enable HSTS headers

3. **Configure SMTP**
   - Use a reliable email service
   - Enable app passwords for Gmail

4. **Monitor Logs**
   - Review audit logs regularly
   - Set up alerts for suspicious activity

5. **Update Regularly**
   - Keep dependencies up to date
   - Apply security patches promptly

---

## Migration Guide

### Migrating Existing Data

If you're adding security features to an existing system:

#### 1. Run Database Migration

```bash
# Generate migration
npx prisma migrate dev --name add_security_features

# Apply migration
npx prisma migrate deploy
```

#### 2. Encrypt Existing Sensitive Data

```typescript
// Create a script to encrypt existing data
async function encryptExistingData() {
  const users = await prisma.user.findMany({
    where: { nationalId: { not: null } },
  });

  for (const user of users) {
    const encrypted = encryptionUtil.encryptToString(user.nationalId);
    await prisma.user.update({
      where: { id: user.id },
      data: { nationalId: encrypted },
    });
  }
}
```

#### 3. Enable Email Verification

```typescript
// Send verification emails to existing users
async function sendVerificationToExistingUsers() {
  const unverifiedUsers = await prisma.user.findMany({
    where: { emailVerified: false },
  });

  for (const user of unverifiedUsers) {
    const token = emailVerificationUtil.generateVerificationToken();

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationToken: token.token,
        emailVerificationExpiry: token.expiresAt,
      },
    });

    await emailVerificationUtil.sendVerificationEmail(user.email, token.token, user.fullName);
  }
}
```

#### 4. Gradual 2FA Rollout

1. **Phase 1**: Enable 2FA for superadmins only
2. **Phase 2**: Make it mandatory for finance/admin roles
3. **Phase 3**: Encourage all users to enable 2FA
4. **Phase 4**: Make it mandatory for all users (optional)

---

## Security Checklist

### Pre-Production

- [ ] Change `ENCRYPTION_KEY` to a secure random key
- [ ] Configure SMTP for email verification
- [ ] Enable HTTPS and HSTS headers
- [ ] Set secure CORS origins (no wildcards)
- [ ] Review and adjust rate limits
- [ ] Enable audit logging
- [ ] Set up log monitoring and alerts
- [ ] Test 2FA flow end-to-end
- [ ] Test email verification flow
- [ ] Encrypt all existing sensitive data
- [ ] Review all environment variables
- [ ] Set up backup and recovery procedures

### Post-Deployment

- [ ] Monitor failed login attempts
- [ ] Review audit logs regularly
- [ ] Monitor rate limit violations
- [ ] Check email delivery success rate
- [ ] Monitor 2FA adoption rate
- [ ] Review and rotate encryption keys
- [ ] Update dependencies regularly
- [ ] Perform security audits periodically

---

## Support

For questions or issues related to security features:

1. Check the [API Documentation](http://localhost:8000/api/docs)
2. Review the code in `src/modules/platform/security/`
3. Check configuration in `src/config/security.config.ts`
4. Review logs in `logs/` directory

---

## License

© 2024 Smart School Management System. All rights reserved.
