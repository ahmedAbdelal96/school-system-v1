/**
 * Security Keys Generator
 *
 * Generates all necessary security keys for the application.
 * Run with: node scripts/generate-keys.js
 */

const crypto = require('crypto');

console.log('🔑 Security Keys Generator\n');
console.log('═'.repeat(60));
console.log('Generating secure random keys for your application...\n');

// Generate Encryption Key (32 bytes for AES-256)
const encryptionKey = crypto.randomBytes(32).toString('hex');
console.log('1️⃣  ENCRYPTION_KEY (32 bytes):');
console.log(`   ${encryptionKey}\n`);

// Generate JWT Access Secret (64 bytes)
const jwtAccessSecret = crypto.randomBytes(64).toString('base64');
console.log('2️⃣  JWT_ACCESS_SECRET (64 bytes):');
console.log(`   ${jwtAccessSecret}\n`);

// Generate JWT Refresh Secret (64 bytes)
const jwtRefreshSecret = crypto.randomBytes(64).toString('base64');
console.log('3️⃣  JWT_REFRESH_SECRET (64 bytes):');
console.log(`   ${jwtRefreshSecret}\n`);

console.log('═'.repeat(60));
console.log('\n📋 Copy these to your .env file:\n');
console.log('# Security Keys (Generated: ' + new Date().toISOString() + ')');
console.log(`ENCRYPTION_KEY=${encryptionKey}`);
console.log(`JWT_ACCESS_SECRET=${jwtAccessSecret}`);
console.log(`JWT_REFRESH_SECRET=${jwtRefreshSecret}`);
console.log('');

console.log('═'.repeat(60));
console.log('\n⚠️  IMPORTANT SECURITY NOTES:\n');
console.log('1. 🔒 Keep these keys SECRET and SECURE!');
console.log('2. 🚫 NEVER commit these keys to version control!');
console.log('3. 🔄 Use DIFFERENT keys for each environment (dev, staging, prod)');
console.log('4. 💾 Store keys securely (AWS Secrets Manager, Azure Key Vault, etc.)');
console.log('5. 🔑 If keys are compromised, regenerate immediately and update all systems');
console.log('6. 📝 Keep a secure backup of production keys');
console.log('7. ⏰ Consider rotating keys periodically (every 6-12 months)\n');

console.log('═'.repeat(60));
console.log('\n✅ Keys generated successfully!\n');
