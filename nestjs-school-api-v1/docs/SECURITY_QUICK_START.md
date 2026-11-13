# 🚀 Security Features Quick Start Guide

## Overview

This guide helps you quickly set up and use the new security features in the Smart School Management System.

---

## ⚡ Quick Setup (5 Minutes)

### 1. Generate Encryption Key

```bash
# Run this command to generate a secure encryption key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and add it to your `.env` file:

```bash
ENCRYPTION_KEY=your_generated_key_here
```

### 2. Configure Email (for Email Verification)

Update `.env` with your SMTP settings:

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>
```

**For Gmail:**

1. Enable 2-Step Verification on your Google account
2. Generate an [App Password](https://myaccount.google.com/apppasswords)
3. Use the app password in `SMTP_PASSWORD`

### 3. Run Database Migration

```bash
# Start your PostgreSQL database first, then run:
npx prisma migrate dev --name add_security_features
```

### 4. Start the Application

```bash
npm run start:dev
```

You should see:

```
🔒 SECURITY FEATURES ENABLED:
   ✅ Helmet.js - Security headers
   ✅ 2FA Support - Two-Factor Authentication
   ✅ Email Verification - Account verification
   ✅ Data Encryption - Sensitive data protection
```

---

## 🔐 Using Two-Factor Authentication (2FA)

### For End Users

#### Step 1: Enable 2FA

1. Login to your account
2. Go to Settings → Security
3. Click "Enable Two-Factor Authentication"
4. Enter your password to confirm
5. Scan the QR code with your authenticator app:
   - Google Authenticator
   - Authy
   - Microsoft Authenticator
   - Any TOTP-compatible app

#### Step 2: Save Backup Codes

⚠️ **IMPORTANT**: Save your backup codes in a safe place!

You'll receive 8 backup codes like:

```
ABCD-EFGH-IJKL
MNOP-QRST-UVWX
...
```

These can be used if you lose access to your authenticator app.

#### Step 3: Verify Setup

Enter the 6-digit code from your authenticator app to complete setup.

#### Step 4: Login with 2FA

1. Enter your email and password as usual
2. When prompted, enter the 6-digit code from your authenticator app
3. You're logged in!

**Lost your phone?** Use one of your backup codes instead of the 6-digit code.

### For Developers

#### Enable 2FA via API

```typescript
// POST /api/v1/auth/2fa/enable
const response = await fetch('/api/v1/auth/2fa/enable', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    password: 'user_password',
  }),
});

const { secret, qrCodeDataUrl, backupCodes } = await response.json();

// Display QR code to user
document.getElementById('qr-code').src = qrCodeDataUrl;

// Display backup codes (user must save these!)
console.log('Backup codes:', backupCodes);
```

#### Verify 2FA Setup

```typescript
// POST /api/v1/auth/2fa/verify-setup
await fetch('/api/v1/auth/2fa/verify-setup', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    code: '123456', // Code from authenticator app
  }),
});
```

#### Login Flow with 2FA

```typescript
// Step 1: Login with email/password
const loginResponse = await fetch('/api/v1/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'password',
  }),
});

const loginData = await loginResponse.json();

if (loginData.twoFactorRequired) {
  // Step 2: User has 2FA enabled, show code input
  const tempToken = loginData.tempToken;

  // Get code from user
  const code = prompt('Enter 6-digit code from authenticator app:');

  // Step 3: Verify 2FA code
  const verifyResponse = await fetch('/api/v1/auth/2fa/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tempToken,
      code,
    }),
  });

  const { accessToken, refreshToken } = await verifyResponse.json();
  // User is now fully authenticated!
}
```

---

## ✉️ Using Email Verification

### For End Users

#### New Account Registration

1. Register with your email address
2. Check your email for verification link
3. Click the link to verify your account
4. You can now access all features!

**Didn't receive email?**

- Check spam/junk folder
- Wait 5 minutes and request a new verification email
- Make sure you entered the correct email address

#### Changing Email Address

1. Go to Settings → Account
2. Enter new email address
3. Enter your password to confirm
4. Check your new email for verification link
5. Click the link to verify the change

### For Developers

#### Resend Verification Email

```typescript
// POST /api/v1/auth/email/resend
await fetch('/api/v1/auth/email/resend', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
  }),
});
```

#### Verify Email with Token

```typescript
// GET /api/v1/auth/email/verify?token={token}
// Or POST with token in body
await fetch('/api/v1/auth/email/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    token: 'verification_token_from_email',
  }),
});
```

#### Check Verification Status

```typescript
// User object includes email verification status
const user = await fetch('/api/v1/auth/me', {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
}).then((r) => r.json());

if (!user.emailVerified) {
  // Show verification reminder
  console.log('Please verify your email address');
}
```

---

## 🔒 Using Data Encryption

### For Developers

#### Encrypt Sensitive Data Before Saving

```typescript
import { EncryptionUtil } from '@/common/utils/security';

// In your service
constructor(private encryptionUtil: EncryptionUtil) {}

async createStudent(data: CreateStudentDto) {
  // Encrypt sensitive fields
  const encryptedNationalId = this.encryptionUtil.encryptToString(
    data.nationalId
  );

  return await this.prisma.student.create({
    data: {
      ...data,
      nationalId: encryptedNationalId, // Stored encrypted
    }
  });
}
```

#### Decrypt When Retrieving Data

```typescript
async getStudent(id: string) {
  const student = await this.prisma.student.findUnique({
    where: { id }
  });

  // Decrypt sensitive fields before returning
  return {
    ...student,
    nationalId: this.encryptionUtil.decryptFromString(
      student.nationalId
    )
  };
}
```

#### Encrypt Multiple Fields at Once

```typescript
const studentData = {
  name: 'John Doe',
  nationalId: '1234567890',
  passportNumber: 'AB1234567',
  email: 'john@example.com',
};

// Encrypt specific fields
const encrypted = this.encryptionUtil.encryptFields(studentData, ['nationalId', 'passportNumber']);

// Save to database
await this.prisma.student.create({ data: encrypted });
```

#### Decrypt Multiple Fields

```typescript
const student = await this.prisma.student.findUnique({
  where: { id },
});

// Decrypt specific fields
const decrypted = this.encryptionUtil.decryptFields(student, ['nationalId', 'passportNumber']);

return decrypted;
```

---

## 🛡️ Using Security Guards

### Require Email Verification

```typescript
import { EmailVerifiedGuard, RequireEmailVerification } from '@/modules/security/guards';

@Controller('students')
@UseGuards(JwtAuthGuard, EmailVerifiedGuard) // Apply to all routes
export class StudentsController {
  @Get()
  @RequireEmailVerification() // Explicitly require verification
  async findAll() {
    // Only accessible if email is verified
  }

  @Get('public')
  @SkipEmailVerification() // Skip verification for this route
  async publicData() {
    // Accessible without verification
  }
}
```

### Require Two-Factor Authentication

```typescript
import { TwoFactorGuard, RequireTwoFactor } from '@/modules/security/guards';

@Controller('finance')
@UseGuards(JwtAuthGuard, TwoFactorGuard) // Apply to all routes
export class FinanceController {
  @Get('reports')
  @RequireTwoFactor() // Explicitly require 2FA
  async getReports() {
    // Only accessible if 2FA is verified
  }

  @Get('public')
  @SkipTwoFactor() // Skip 2FA for this route
  async publicData() {
    // Accessible without 2FA
  }
}
```

---

## 🎯 Common Use Cases

### Use Case 1: Secure Student Registration

```typescript
@Post('students')
@UseGuards(JwtAuthGuard, EmailVerifiedGuard)
@Roles('Admin', 'Teacher')
async createStudent(@Body() dto: CreateStudentDto) {
  // Encrypt sensitive data
  const encrypted = this.encryptionUtil.encryptFields(dto, [
    'nationalId',
    'passportNumber',
    'medicalInfo'
  ]);

  // Create student with encrypted data
  return await this.studentsService.create(encrypted);
}
```

### Use Case 2: Secure Financial Data

```typescript
@Get('salary/:id')
@UseGuards(JwtAuthGuard, TwoFactorGuard, EmailVerifiedGuard)
@RequireTwoFactor()
@Roles('Admin', 'Finance')
async getSalary(@Param('id') id: string) {
  // Only accessible if:
  // 1. User is authenticated
  // 2. Email is verified
  // 3. 2FA is completed (if enabled)
  // 4. User has Admin or Finance role

  const salary = await this.prisma.salary.findUnique({
    where: { id }
  });

  // Decrypt sensitive data
  return {
    ...salary,
    amount: this.encryptionUtil.decryptFromString(salary.amount)
  };
}
```

### Use Case 3: Mandatory 2FA for Sensitive Roles

```typescript
// In security configuration
twoFactor: {
  enabled: true,
  mandatoryRoles: ['SUPERADMIN', 'ADMIN', 'FINANCE'],
}

// Users with these roles MUST enable 2FA
// They will be prompted to set it up on first login
```

---

## 📝 Configuration Reference

### Environment Variables

```bash
# Security
ENCRYPTION_KEY=your-32-byte-encryption-key-here
CSRF_ENABLED=true
TWO_FACTOR_ISSUER=Smart School System
EMAIL_VERIFICATION_ENABLED=true

# Email (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>

# Frontend URL (for email links)
DASHBOARD_URL=http://localhost:3000
```

### Security Config File

Advanced settings in `src/config/security.config.ts`:

```typescript
export default {
  // Helmet.js headers
  helmet: {
    /* ... */
  },

  // 2FA settings
  twoFactor: {
    enabled: true,
    window: 2, // ±60 seconds tolerance
    step: 30, // 30-second codes
    mandatoryRoles: ['SUPERADMIN', 'ADMIN', 'FINANCE'],
  },

  // Email verification settings
  emailVerification: {
    enabled: true,
    tokenExpiry: 24 * 60 * 60 * 1000, // 24 hours
    resendCooldown: 5 * 60 * 1000, // 5 minutes
    maxResendAttempts: 5,
  },

  // Encryption settings
  encryption: {
    algorithm: 'aes-256-gcm',
    encryptedFields: [
      'nationalId',
      'passportNumber',
      'bankAccount',
      'salary',
      // ...
    ],
  },
};
```

---

## ❓ FAQ

### General

**Q: Do I need to implement all security features?**
A: No. You can enable/disable features as needed. However, we strongly recommend using all features in production for maximum security.

**Q: Will this affect existing users?**
A: Email verification and 2FA are opt-in by default. You can make them mandatory for specific roles.

### Two-Factor Authentication

**Q: What if a user loses their phone?**
A: They can use one of their backup codes to log in, then disable and re-enable 2FA with a new device.

**Q: Can I make 2FA mandatory?**
A: Yes, configure `mandatoryRoles` in security config.

**Q: Which authenticator apps are supported?**
A: Any TOTP-compatible app: Google Authenticator, Authy, Microsoft Authenticator, 1Password, etc.

### Email Verification

**Q: What if emails aren't being sent?**
A: Check your SMTP configuration. For Gmail, make sure you're using an App Password, not your regular password.

**Q: How long are verification links valid?**
A: 24 hours by default. Users can request a new link if it expires.

**Q: Can I customize the email templates?**
A: Yes, modify templates in `src/common/utils/security/email-verification.util.ts`.

### Data Encryption

**Q: Is encryption enabled by default?**
A: The utilities are available, but you must explicitly encrypt fields in your code.

**Q: Can I change the encryption key?**
A: Yes, but you'll need to re-encrypt all existing data with the new key.

**Q: What if I lose the encryption key?**
A: **Data cannot be recovered!** Always back up your encryption key securely.

---

## 🆘 Troubleshooting

### 2FA Not Working

```
Problem: QR code not displaying
Solution: Check browser console for errors. Ensure qrcode library is installed.

Problem: Codes not being accepted
Solution: Check system time on server and user device. Time must be synchronized.

Problem: User locked out after lost phone
Solution: Use backup codes. If lost, admin must disable 2FA for the user in database.
```

### Email Verification Issues

```
Problem: Emails not being sent
Solution:
1. Check SMTP configuration in .env
2. Check application logs for errors
3. Verify SMTP credentials
4. For Gmail, use App Password

Problem: Verification link expired
Solution: User can request a new link (wait 5 minutes between requests)

Problem: Link not working
Solution: Check DASHBOARD_URL in .env matches your frontend URL
```

### Encryption Problems

```
Problem: "Failed to decrypt data"
Solution:
1. Check ENCRYPTION_KEY hasn't changed
2. Ensure data was encrypted with the same key
3. Check data format in database

Problem: Warning about default encryption key
Solution: Generate a new key and update .env:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 📚 Additional Resources

- [Full Security Documentation](./SECURITY.md)
- [API Documentation](http://localhost:8000/api/docs)
- [Prisma Schema](../prisma/schema.prisma)
- [Security Config](../src/config/security.config.ts)

---

## 🎉 You're All Set!

Your application now has enterprise-grade security features:

- ✅ Security headers (Helmet.js)
- ✅ Two-Factor Authentication
- ✅ Email Verification
- ✅ Data Encryption
- ✅ CSRF Protection (ready)
- ✅ And more!

For questions or issues, check the logs or documentation above.

Happy coding! 🚀
