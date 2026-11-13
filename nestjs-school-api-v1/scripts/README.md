# 🛠️ Utility Scripts

This directory contains utility scripts for testing, configuration, and maintenance of the Smart School Management System security features.

---

## 📜 Available Scripts

### 1. 🔑 Generate Security Keys

```bash
node scripts/generate-keys.js
```

**Purpose**: Generates all necessary security keys for the application.

**Output**:

- ENCRYPTION_KEY (32 bytes for AES-256)
- JWT_ACCESS_SECRET (64 bytes)
- JWT_REFRESH_SECRET (64 bytes)

**Usage**: Copy the generated keys to your `.env` file.

---

### 2. 📧 Test Email Configuration

```bash
node scripts/test-email.js
```

**Purpose**: Tests SMTP configuration by sending a test email.

**Requirements**:

- SMTP settings must be configured in `.env`
- For Gmail: App Password required

**Output**:

- ✅ Success: Confirmation email sent to configured address
- ❌ Failure: Detailed error message with troubleshooting tips

---

### 3. 🔐 Test Encryption

```bash
node scripts/test-encryption.js
```

**Purpose**: Tests encryption/decryption functionality.

**Tests Performed**:

1. Basic encryption/decryption
2. Data tampering detection
3. JSON storage format compatibility
4. Multiple field encryption

**Output**:

- Detailed test results for each scenario
- Pass/fail status for all tests

---

### 4. 🔑 Generate Backup Codes

```bash
node scripts/generate-backup-codes.js
```

**Purpose**: Generates 2FA backup codes.

**Output**:

- 8 backup codes in format XXXX-XXXX-XXXX
- Hashed versions for database storage
- Usage tracking format
- Verification example

**Usage**: For testing 2FA functionality or understanding backup code format.

---

## 🚀 Quick Start

### Initial Setup

1. **Generate Security Keys**:

   ```bash
   node scripts/generate-keys.js
   ```

   Copy the output to `.env` file.

2. **Test Encryption**:

   ```bash
   node scripts/test-encryption.js
   ```

   Verify encryption is working correctly.

3. **Test Email** (if using email verification):

   ```bash
   node scripts/test-email.js
   ```

   Verify SMTP configuration.

4. **Generate Backup Codes** (for testing):
   ```bash
   node scripts/generate-backup-codes.js
   ```
   Understand backup code format.

---

## 📋 Script Details

### generate-keys.js

**What it does**:

- Generates cryptographically secure random keys
- Uses Node.js `crypto` module
- Provides keys in correct format for `.env`

**Security Notes**:

- Keys are generated using `crypto.randomBytes()`
- Never reuse keys across environments
- Keep keys secret and secure
- Rotate keys periodically (6-12 months)

**Example Output**:

```
🔑 Security Keys Generator

═══════════════════════════════════════════════════════
Generating secure random keys for your application...

1️⃣  ENCRYPTION_KEY (32 bytes):
   a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6

2️⃣  JWT_ACCESS_SECRET (64 bytes):
   base64_encoded_secret_here...

3️⃣  JWT_REFRESH_SECRET (64 bytes):
   base64_encoded_secret_here...
```

---

### test-email.js

**What it does**:

- Creates nodemailer transporter
- Sends HTML test email
- Validates SMTP configuration

**Requirements**:

```bash
# .env requirements
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=School System <noreply@schoolsystem.com>
```

**Gmail Setup**:

1. Enable 2-Step Verification
2. Generate App Password at: https://myaccount.google.com/apppasswords
3. Use App Password (not regular password) in `SMTP_PASSWORD`

**Troubleshooting**:

- Check spam/junk folder
- Verify SMTP credentials
- Check firewall settings
- Ensure 2-Step Verification is enabled (for Gmail)

---

### test-encryption.js

**What it does**:

- Tests AES-256-GCM encryption
- Verifies data integrity (tampering detection)
- Tests JSON storage format
- Tests multiple field encryption

**Test Cases**:

1. **Basic Encryption**: Encrypts and decrypts sample data
2. **Tampering Detection**: Attempts to decrypt modified data
3. **JSON Storage**: Tests database storage format
4. **Multiple Fields**: Simulates encrypting user data

**Security Validation**:

- ✅ Encryption algorithm: AES-256-GCM
- ✅ Random IV per encryption
- ✅ Authentication tag verification
- ✅ Constant-time operations
- ✅ Key derivation using SHA-256

---

### generate-backup-codes.js

**What it does**:

- Generates 8 backup codes (XXXX-XXXX-XXXX format)
- Creates hashed versions for storage
- Provides usage tracking structure
- Shows verification example

**Code Format**:

- 12 characters total
- Grouped as XXXX-XXXX-XXXX
- Contains: A-Z and 0-9
- Example: ABCD-EFGH-IJKL

**Storage**:

```typescript
// Database (Prisma)
backupCodes: String[] // Hashed versions

// Usage tracking (JSON)
backupCodesUsedAt: {
  "HASH1": { used: true, usedAt: "2024-01-15", ip: "192.168.1.1" },
  "HASH2": { used: false, usedAt: null, ip: null },
  // ...
}
```

**Security**:

- Plain codes shown ONLY once (during setup)
- Store ONLY hashed versions
- Mark as used after authentication
- Allow regeneration (invalidates old codes)

---

## 🔧 Development Workflow

### Adding New Scripts

1. Create script in `scripts/` directory
2. Add shebang if needed: `#!/usr/bin/env node`
3. Make executable (Unix): `chmod +x scripts/your-script.js`
4. Document in this README
5. Add to `package.json` scripts if frequently used

### Running Scripts

**Direct execution**:

```bash
node scripts/script-name.js
```

**With npm scripts** (add to package.json):

```json
{
  "scripts": {
    "test:email": "node scripts/test-email.js",
    "test:encryption": "node scripts/test-encryption.js",
    "generate:keys": "node scripts/generate-keys.js"
  }
}
```

Then run:

```bash
npm run test:email
npm run test:encryption
npm run generate:keys
```

---

## 📊 Environment Variables

Scripts use these environment variables from `.env`:

### Security Keys:

- `ENCRYPTION_KEY` - AES-256 encryption key
- `JWT_ACCESS_SECRET` - JWT access token secret
- `JWT_REFRESH_SECRET` - JWT refresh token secret

### Email Configuration:

- `SMTP_HOST` - SMTP server hostname
- `SMTP_PORT` - SMTP server port
- `SMTP_SECURE` - Use TLS (true/false)
- `SMTP_USER` - SMTP username
- `SMTP_PASSWORD` - SMTP password
- `EMAIL_FROM` - From address for emails

### 2FA Configuration:

- `TWO_FACTOR_ISSUER` - Issuer name for authenticator apps

---

## 🆘 Troubleshooting

### "ENCRYPTION_KEY not configured"

**Solution**:

1. Run: `node scripts/generate-keys.js`
2. Copy the ENCRYPTION_KEY to `.env`
3. Restart application

### "Failed to send email"

**Common Issues**:

1. **Gmail users**: Use App Password, not regular password
2. **Network**: Check firewall/proxy settings
3. **Credentials**: Verify SMTP_USER and SMTP_PASSWORD
4. **Port**: Try port 465 with SMTP_SECURE=true

### "Encryption tests failed"

**Solution**:

1. Verify ENCRYPTION_KEY in `.env`
2. Check key length (should be 32+ characters)
3. Don't change key after encrypting data
4. Restart application after changing key

---

## 📚 Additional Resources

- [Main Security Documentation](../docs/SECURITY.md)
- [Quick Start Guide](../docs/SECURITY_QUICK_START.md)
- [Security Commands](../SECURITY_COMMANDS.md)
- [API Documentation](http://localhost:8000/api/docs)

---

## 🎯 Best Practices

1. **Run tests regularly**: Test email and encryption after configuration changes
2. **Secure keys**: Never commit keys to version control
3. **Different environments**: Use different keys for dev, staging, and production
4. **Backup keys**: Keep secure backups of production keys
5. **Rotate keys**: Change keys periodically (6-12 months)
6. **Test before deploy**: Always test scripts before production deployment

---

## 📝 Notes

- All scripts use `dotenv` to load environment variables
- Scripts are designed to be run from project root
- Exit codes: 0 = success, 1 = failure
- Detailed error messages included for troubleshooting

---

✅ **Last Updated**: 2024-12-29
