# 🔒 Security Setup Commands

## Quick Setup Guide

### 1️⃣ Generate Encryption Key

```bash
# Generate a secure 32-byte encryption key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and add to `.env`:

```bash
ENCRYPTION_KEY=<paste_generated_key_here>
```

### 2️⃣ Run Database Migration

```bash
# Make sure PostgreSQL is running first
# Then run:
npx prisma migrate dev --name "add_security_features"
```

### 3️⃣ Generate Prisma Client

```bash
npx prisma generate
```

### 4️⃣ Format Prisma Schema

```bash
npx prisma format
```

### 5️⃣ Start Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

---

## Testing Commands

### Test Email Configuration

```bash
# Test SMTP connection (create this script)
node scripts/test-email.js
```

### Test Encryption

```bash
# Test encryption utilities (create this script)
node scripts/test-encryption.js
```

### Generate Test 2FA QR Code

```bash
# Will be available via API endpoint:
# POST /api/v1/auth/2fa/enable
```

---

## Database Commands

### View Database in Prisma Studio

```bash
npx prisma studio
```

### Reset Database (Development Only!)

```bash
npx prisma migrate reset
```

### Create Migration Only (without applying)

```bash
npx prisma migrate dev --create-only
```

### Apply Pending Migrations (Production)

```bash
npx prisma migrate deploy
```

---

## Development Utilities

### Install Dependencies

```bash
npm install
```

### Update Dependencies

```bash
npm update
```

### Check for Security Vulnerabilities

```bash
npm audit
npm audit fix
```

### Format Code

```bash
npm run format
```

### Lint Code

```bash
npm run lint
```

---

## Production Deployment Checklist

```bash
# 1. Generate secure encryption key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Update .env with production values
# - ENCRYPTION_KEY
# - DATABASE_URL
# - SMTP settings
# - DASHBOARD_URL
# - JWT secrets

# 3. Build application
npm run build

# 4. Run migrations
npx prisma migrate deploy

# 5. Start application
npm run start:prod
```

---

## Troubleshooting

### Clear Node Modules and Reinstall

```bash
rm -rf node_modules package-lock.json
npm install
```

### Regenerate Prisma Client

```bash
npx prisma generate --force
```

### View Application Logs

```bash
# Logs are in logs/ directory
tail -f logs/app.log
tail -f logs/error.log
```

---

## Useful Scripts to Create

Create these helper scripts in `scripts/` directory:

### scripts/test-email.js

```javascript
const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

transporter
  .sendMail({
    from: process.env.EMAIL_FROM,
    to: 'your-test-email@example.com',
    subject: 'Test Email',
    text: 'If you receive this, SMTP is working!',
  })
  .then(() => {
    console.log('✅ Email sent successfully!');
  })
  .catch((err) => {
    console.error('❌ Email failed:', err);
  });
```

### scripts/test-encryption.js

```javascript
const crypto = require('crypto');
require('dotenv').config();

const key = crypto.createHash('sha256').update(process.env.ENCRYPTION_KEY).digest();

const testData = 'Sensitive Information 123';
const iv = crypto.randomBytes(16);

const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
  authTagLength: 16,
});

let encrypted = cipher.update(testData, 'utf8', 'hex');
encrypted += cipher.final('hex');
const authTag = cipher.getAuthTag();

console.log('✅ Encryption Test:');
console.log('Original:', testData);
console.log('Encrypted:', encrypted);

const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, {
  authTagLength: 16,
});
decipher.setAuthTag(authTag);

let decrypted = decipher.update(encrypted, 'hex', 'utf8');
decrypted += decipher.final('utf8');

console.log('Decrypted:', decrypted);
console.log(decrypted === testData ? '✅ SUCCESS' : '❌ FAILED');
```

### scripts/generate-backup-codes.js

```javascript
const crypto = require('crypto');

function generateBackupCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 12; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code.match(/.{1,4}/g).join('-');
}

console.log('🔑 Backup Codes:');
for (let i = 0; i < 8; i++) {
  console.log(`${i + 1}. ${generateBackupCode()}`);
}
```

---

## Environment Variables Reference

```bash
# Required for Security Features
ENCRYPTION_KEY=<32-byte-hex-string>
CSRF_ENABLED=true
TWO_FACTOR_ISSUER=Smart School System
EMAIL_VERIFICATION_ENABLED=true

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>

# Frontend URL
DASHBOARD_URL=http://localhost:3000

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/dbname

# JWT
JWT_ACCESS_SECRET=your-secret-here
JWT_REFRESH_SECRET=your-secret-here
JWT_ACCESS_EXPIRY=2h
JWT_REFRESH_EXPIRY=7d
```
