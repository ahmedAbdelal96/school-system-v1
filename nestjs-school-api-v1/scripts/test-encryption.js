/**
 * Encryption Test Script
 *
 * Tests encryption/decryption functionality using the configured encryption key.
 * Run with: node scripts/test-encryption.js
 */

const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

console.log('🔐 Testing Encryption Configuration...\n');

// Check if encryption key is configured
if (!process.env.ENCRYPTION_KEY || process.env.ENCRYPTION_KEY.includes('change-this')) {
  console.error('❌ ENCRYPTION_KEY not configured!');
  console.error('\nTo generate a secure encryption key, run:');
  console.error("  node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"\n");
  console.error('Then add it to .env:');
  console.error('  ENCRYPTION_KEY=<generated-key>\n');
  process.exit(1);
}

// Derive encryption key
const deriveKey = (keyString) => {
  return crypto.createHash('sha256').update(keyString).digest();
};

const key = deriveKey(process.env.ENCRYPTION_KEY);

console.log('Configuration:');
console.log(`  Algorithm: aes-256-gcm`);
console.log(`  Key Length: ${key.length} bytes`);
console.log(`  Key (first 8 chars): ${process.env.ENCRYPTION_KEY.substring(0, 8)}...\n`);

// Test data
const testCases = [
  'Sensitive Information 123',
  'National ID: 1234567890',
  'Bank Account: 9876543210',
  'Medical Record: Patient has diabetes',
  'Emergency Contact: +1234567890',
];

console.log('🧪 Running Encryption Tests...\n');

let allTestsPassed = true;

testCases.forEach((testData, index) => {
  console.log(`Test ${index + 1}/${testCases.length}:`);
  console.log(`  Original: "${testData}"`);

  try {
    // Encryption
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: 16,
    });

    let encrypted = cipher.update(testData, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    console.log(`  Encrypted: ${encrypted.substring(0, 32)}... (${encrypted.length} chars)`);
    console.log(`  IV: ${iv.toString('hex')}`);
    console.log(`  Auth Tag: ${authTag.toString('hex')}`);

    // Decryption
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: 16,
    });
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    console.log(`  Decrypted: "${decrypted}"`);

    // Verify
    if (decrypted === testData) {
      console.log('  Status: ✅ PASSED\n');
    } else {
      console.log('  Status: ❌ FAILED - Decryption mismatch!\n');
      allTestsPassed = false;
    }
  } catch (error) {
    console.log(`  Status: ❌ FAILED - ${error.message}\n`);
    allTestsPassed = false;
  }
});

// Test tampering detection
console.log('🔒 Testing Data Integrity (Tampering Detection)...\n');

try {
  const testData = 'Original Data';
  const iv = crypto.randomBytes(16);

  // Encrypt
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
    authTagLength: 16,
  });
  let encrypted = cipher.update(testData, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  // Tamper with encrypted data
  const tamperedData = encrypted.substring(0, encrypted.length - 2) + 'FF';

  console.log('Attempting to decrypt tampered data...');

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: 16,
    });
    decipher.setAuthTag(authTag);
    decipher.update(tamperedData, 'hex', 'utf8');
    decipher.final('utf8');

    console.log('❌ FAILED - Tampering was not detected!\n');
    allTestsPassed = false;
  } catch (error) {
    console.log('✅ PASSED - Tampering detected correctly!\n');
    console.log(`   Error: ${error.message}\n`);
  }
} catch (error) {
  console.log(`❌ FAILED - Test error: ${error.message}\n`);
  allTestsPassed = false;
}

// Test JSON storage format (as used in database)
console.log('💾 Testing JSON Storage Format...\n');

try {
  const testData = 'Database Storage Test';
  const iv = crypto.randomBytes(16);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
    authTagLength: 16,
  });
  let encrypted = cipher.update(testData, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  // Store as JSON (like in database)
  const encryptedData = {
    iv: iv.toString('hex'),
    encryptedData: encrypted,
    authTag: authTag.toString('hex'),
  };

  const jsonString = JSON.stringify(encryptedData);
  console.log(`  JSON Format: ${jsonString.substring(0, 60)}...`);

  // Retrieve and decrypt
  const parsed = JSON.parse(jsonString);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'), {
    authTagLength: 16,
  });
  decipher.setAuthTag(Buffer.from(parsed.authTag, 'hex'));

  let decrypted = decipher.update(parsed.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  if (decrypted === testData) {
    console.log('  Status: ✅ PASSED - JSON storage/retrieval works!\n');
  } else {
    console.log('  Status: ❌ FAILED - JSON storage/retrieval failed!\n');
    allTestsPassed = false;
  }
} catch (error) {
  console.log(`  Status: ❌ FAILED - ${error.message}\n`);
  allTestsPassed = false;
}

// Test multiple field encryption (as used in service)
console.log('📊 Testing Multiple Field Encryption...\n');

try {
  const userData = {
    name: 'John Doe',
    email: 'john@example.com',
    nationalId: '1234567890',
    passportNumber: 'AB1234567',
    phone: '+1234567890',
  };

  const fieldsToEncrypt = ['nationalId', 'passportNumber'];

  console.log('  Original Data:');
  console.log('    Name:', userData.name);
  console.log('    National ID:', userData.nationalId);
  console.log('    Passport:', userData.passportNumber);

  // Encrypt specified fields
  const encrypted = { ...userData };
  fieldsToEncrypt.forEach((field) => {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: 16,
    });

    let encryptedValue = cipher.update(userData[field], 'utf8', 'hex');
    encryptedValue += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    encrypted[field] = JSON.stringify({
      iv: iv.toString('hex'),
      encryptedData: encryptedValue,
      authTag: authTag.toString('hex'),
    });
  });

  console.log('\n  Encrypted Data:');
  console.log('    Name:', encrypted.name);
  console.log('    National ID:', encrypted.nationalId.substring(0, 40) + '...');
  console.log('    Passport:', encrypted.passportNumber.substring(0, 40) + '...');

  // Decrypt specified fields
  const decrypted = { ...encrypted };
  fieldsToEncrypt.forEach((field) => {
    const parsed = JSON.parse(encrypted[field]);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'), {
      authTagLength: 16,
    });
    decipher.setAuthTag(Buffer.from(parsed.authTag, 'hex'));

    let decryptedValue = decipher.update(parsed.encryptedData, 'hex', 'utf8');
    decryptedValue += decipher.final('utf8');

    decrypted[field] = decryptedValue;
  });

  console.log('\n  Decrypted Data:');
  console.log('    Name:', decrypted.name);
  console.log('    National ID:', decrypted.nationalId);
  console.log('    Passport:', decrypted.passportNumber);

  if (
    decrypted.nationalId === userData.nationalId &&
    decrypted.passportNumber === userData.passportNumber
  ) {
    console.log('\n  Status: ✅ PASSED - Multiple field encryption works!\n');
  } else {
    console.log('\n  Status: ❌ FAILED - Multiple field encryption failed!\n');
    allTestsPassed = false;
  }
} catch (error) {
  console.log(`\n  Status: ❌ FAILED - ${error.message}\n`);
  allTestsPassed = false;
}

// Final results
console.log('═'.repeat(60));
if (allTestsPassed) {
  console.log('🎉 ALL TESTS PASSED!\n');
  console.log('✅ Encryption configuration is working correctly!');
  console.log('✅ Data integrity checks are functioning properly!');
  console.log('✅ JSON storage format is compatible!');
  console.log('✅ Multiple field encryption is working!\n');
  console.log('Your encryption system is ready to use! 🔐\n');
  process.exit(0);
} else {
  console.log('❌ SOME TESTS FAILED!\n');
  console.log('Please review the errors above and fix the issues.\n');
  process.exit(1);
}
