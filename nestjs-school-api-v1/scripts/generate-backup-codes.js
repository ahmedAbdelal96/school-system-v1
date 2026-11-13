/**
 * 2FA Backup Codes Generator
 *
 * Generates backup codes for Two-Factor Authentication.
 * These can be used if user loses access to their authenticator app.
 * Run with: node scripts/generate-backup-codes.js
 */

const crypto = require('crypto');

/**
 * Generates a single backup code in format: XXXX-XXXX-XXXX
 */
function generateBackupCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';

  for (let i = 0; i < 12; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }

  // Format as XXXX-XXXX-XXXX
  return code.match(/.{1,4}/g).join('-');
}

/**
 * Hashes a backup code for secure storage
 */
function hashBackupCode(code) {
  const cleanCode = code.replace(/-/g, '');
  return crypto.createHash('sha256').update(cleanCode).digest('hex');
}

console.log('🔑 2FA Backup Codes Generator\n');
console.log('═'.repeat(60));
console.log('Generating backup codes for Two-Factor Authentication...\n');

const codes = [];
const hashedCodes = [];

for (let i = 0; i < 8; i++) {
  const code = generateBackupCode();
  const hash = hashBackupCode(code);

  codes.push(code);
  hashedCodes.push(hash);
}

console.log('📝 PLAIN CODES (Show to user - they must save these!):\n');
codes.forEach((code, index) => {
  console.log(`   ${index + 1}. ${code}`);
});

console.log('\n' + '═'.repeat(60));
console.log('\n🔒 HASHED CODES (Store in database):\n');
hashedCodes.forEach((hash, index) => {
  console.log(`   ${index + 1}. ${hash.substring(0, 16)}...`);
});

console.log('\n' + '═'.repeat(60));
console.log('\n📊 DATABASE STORAGE FORMAT:\n');
console.log('Store in Prisma as String array:');
console.log(`backupCodes: ${JSON.stringify(hashedCodes, null, 2)}`);

console.log('\n' + '═'.repeat(60));
console.log('\n💾 USAGE TRACKING (JSON format):\n');
const usageTracking = {
  codes: hashedCodes.map((hash, index) => ({
    hash: hash.substring(0, 16) + '...',
    used: false,
    usedAt: null,
    usedFrom: null,
  })),
};
console.log(JSON.stringify(usageTracking, null, 2));

console.log('\n' + '═'.repeat(60));
console.log('\n⚠️  IMPORTANT SECURITY NOTES:\n');
console.log('1. 🔒 Backup codes are SINGLE-USE only!');
console.log('2. 📝 User MUST save these codes in a secure location');
console.log('3. 🗑️  Mark as "used" after successful authentication');
console.log('4. 🔄 Allow users to regenerate codes (invalidates old ones)');
console.log('5. 💾 Store ONLY hashed versions in database');
console.log('6. ⚠️  Show plain codes to user ONLY ONCE during setup');
console.log('7. 📊 Track usage with timestamps and IP addresses\n');

console.log('═'.repeat(60));
console.log('\n🔍 CODE VERIFICATION EXAMPLE:\n');

const testCode = codes[0];
console.log(`User provides: ${testCode}`);
console.log(`Remove dashes: ${testCode.replace(/-/g, '')}`);
console.log(`Hash provided code: ${hashBackupCode(testCode)}`);
console.log(`Compare with stored hash: ${hashedCodes[0]}`);
console.log(`Match? ${hashBackupCode(testCode) === hashedCodes[0] ? '✅ YES' : '❌ NO'}\n`);

console.log('═'.repeat(60));
console.log('\n✅ Backup codes generated successfully!\n');

// Export codes as JSON for easy copy-paste
const output = {
  plainCodes: codes,
  hashedCodes: hashedCodes,
  generatedAt: new Date().toISOString(),
};

console.log('📄 JSON Output (for testing/development):');
console.log(JSON.stringify(output, null, 2));
console.log('');
