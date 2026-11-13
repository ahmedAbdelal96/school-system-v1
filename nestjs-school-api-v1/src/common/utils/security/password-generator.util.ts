/**
 * Password Generator Utility
 *
 * Generates secure random passwords for auto-creation of user accounts.
 *
 * **Security Features**:
 * - Uses crypto.randomBytes for cryptographically secure randomness
 * - Ensures password meets complexity requirements
 * - Configurable length and character sets
 */

import * as crypto from 'crypto';

/**
 * Character sets for password generation
 */
const CHAR_SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*',
};

/**
 * Generate a secure random password
 *
 * @param length - Password length (default: 12)
 * @param options - Character set options
 * @returns Generated password
 *
 * @example
 * // Generate default password (12 chars, all character types)
 * const password = generateSecurePassword();
 * // Example: "Kx7#mL2pQw9@"
 *
 * @example
 * // Generate simple password (no symbols)
 * const password = generateSecurePassword(10, { includeSymbols: false });
 * // Example: "Kx7mL2pQw9"
 */
export function generateSecurePassword(
  length: number = 12,
  options: {
    includeLowercase?: boolean;
    includeUppercase?: boolean;
    includeNumbers?: boolean;
    includeSymbols?: boolean;
  } = {},
): string {
  const {
    includeLowercase = true,
    includeUppercase = true,
    includeNumbers = true,
    includeSymbols = true,
  } = options;

  // Build character set based on options
  let charset = '';
  const requiredChars: string[] = [];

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
    throw new RangeError('At least one character set must be enabled');
  }

  // Generate remaining characters
  const remainingLength = Math.max(0, length - requiredChars.length);
  const randomChars: string[] = [];

  for (let i = 0; i < remainingLength; i++) {
    randomChars.push(getRandomChar(charset));
  }

  // Output validation to guarantee complexity check passes
  let finalPassword = '';
  let attempts = 0;

  do {
    // Combine and shuffle
    const allChars = [...requiredChars, ...randomChars];
    finalPassword = shuffleArray(allChars).join('');
    attempts++;

    // Safety break
    if (attempts > 10) break;
  } while (
    (includeLowercase && !/[a-z]/.test(finalPassword)) ||
    (includeUppercase && !/[A-Z]/.test(finalPassword)) ||
    (includeNumbers && !/[0-9]/.test(finalPassword)) ||
    (includeSymbols && !/[!@#$%^&*]/.test(finalPassword))
  );

  return finalPassword;
}

/**
 * Get a random character from a string using crypto
 */
function getRandomChar(str: string): string {
  const randomIndex = crypto.randomInt(0, str.length);
  return str[randomIndex];
}

/**
 * Shuffle array using Fisher-Yates algorithm with crypto randomness
 */
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Generate a simple password (no symbols) - good for students
 *
 * @param length - Password length (default: 10)
 * @returns Generated password without symbols
 */
export function generateSimplePassword(length: number = 10): string {
  return generateSecurePassword(length, { includeSymbols: false });
}
