
const crypto = require('crypto');

const CHAR_SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*',
};

function getRandomChar(str) {
  const randomIndex = crypto.randomInt(0, str.length);
  return str[randomIndex];
}

function shuffleArray(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function generateSecurePassword(
  length = 12,
  options = {},
) {
  const {
    includeLowercase = true,
    includeUppercase = true,
    includeNumbers = true,
    includeSymbols = true,
  } = options;

  let charset = '';
  const requiredChars = [];

  if (includeLowercase) {
    charset += CHAR_SETS.lowercase;
    requiredChars.push(getRandomChar(CHAR_SETS.lowercase));
  }
  if (includeUppercase) {
    charset += CHAR_SETS.uppercase;
    requiredChars.push(getRandomChar(CHAR_SETS.uppercase));
  }
  if (includeNumbers) {
    charset += CHAR_SETS.numbers;
    requiredChars.push(getRandomChar(CHAR_SETS.numbers));
  }
  if (includeSymbols) {
    charset += CHAR_SETS.symbols;
    requiredChars.push(getRandomChar(CHAR_SETS.symbols));
  }

  if (charset.length === 0) {
    throw new Error('At least one character set must be enabled');
  }

  const remainingLength = Math.max(0, length - requiredChars.length);
  const randomChars = [];

  for (let i = 0; i < remainingLength; i++) {
    randomChars.push(getRandomChar(charset));
  }

  const allChars = [...requiredChars, ...randomChars];
  return shuffleArray(allChars).join('');
}

function generateSimplePassword(length = 10) {
  return generateSecurePassword(length, { includeSymbols: false });
}

// Test
console.log("Testing 100 generated passwords...");
let errors = 0;
for(let i=0; i<100; i++) {
    const pwd = generateSimplePassword(10);
    const hasUppercase = /[A-Z]/.test(pwd);
    const hasLowercase = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);

    if (!hasUppercase || !hasLowercase || !hasNumber) {
        console.error(`FAILED: ${pwd}`);
        errors++;
    }
}

if (errors === 0) {
    console.log("All 100 passwords passed validation.");
} else {
    console.log(`${errors} passwords failed validation.`);
}
