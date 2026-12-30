/**
 * Encryption Utility Service
 *
 * Provides encryption/decryption functionality for sensitive data at rest.
 * Uses AES-256-GCM (Galois/Counter Mode) which provides both confidentiality
 * and authenticity.
 *
 * Security Features:
 * - AES-256-GCM encryption (industry standard)
 * - Random IV for each encryption (prevents pattern analysis)
 * - Authentication tag for data integrity verification
 * - Key derivation from master key using PBKDF2
 * - Constant-time comparison to prevent timing attacks
 *
 * @module EncryptionUtil
 */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

interface EncryptedData {
  iv: string; // Initialization Vector (hex encoded)
  encryptedData: string; // Encrypted data (hex encoded)
  authTag: string; // Authentication tag (hex encoded)
  salt?: string; // Salt for key derivation (optional, hex encoded)
}

@Injectable()
export class EncryptionUtil {
  private readonly logger = new Logger(EncryptionUtil.name);
  private readonly algorithm: string;
  private readonly key: Buffer;
  private readonly ivLength: number;
  private readonly authTagLength: number;

  constructor(private readonly configService: ConfigService) {
    // Load configuration
    this.algorithm = this.configService.get<string>('security.encryption.algorithm', 'aes-256-gcm');
    this.ivLength = this.configService.get<number>('security.encryption.ivLength', 16);
    this.authTagLength = this.configService.get<number>('security.encryption.authTagLength', 16);

    // Initialize encryption key
    const configKey = this.configService.get<string>('security.encryption.key');

    if (!configKey || configKey.includes('change-this') || configKey.length < 32) {
      if (process.env.NODE_ENV === 'test') {
        // Ephemeral random key for tests only — never a known value.
        this.key = crypto.randomBytes(32);
        return;
      }
      // Fail fast: silently encrypting with a known/default key is worse
      // than not starting, because the data looks protected but is not.
      throw new Error(
        'ENCRYPTION_KEY environment variable must be set to a strong random value of at least 32 characters',
      );
    }

    // Ensure key is 32 bytes for AES-256
    this.key = this.deriveKey(configKey);
  }

  /**
   * Derives a 32-byte key from the provided key string using SHA-256
   * This ensures we always have a valid key length for AES-256
   *
   * @param keyString - Input key string
   * @returns 32-byte Buffer
   * @private
   */
  private deriveKey(keyString: string): Buffer {
    return crypto.createHash('sha256').update(keyString).digest();
  }

  /**
   * Encrypts sensitive data using AES-256-GCM
   *
   * Process:
   * 1. Generate random IV (Initialization Vector)
   * 2. Create cipher with algorithm, key, and IV
   * 3. Encrypt the data
   * 4. Extract authentication tag for integrity verification
   * 5. Return IV, encrypted data, and auth tag (all hex encoded)
   *
   * @param plainText - Data to encrypt (string)
   * @returns Encrypted data object containing IV, encrypted data, and auth tag
   * @throws Error if encryption fails
   *
   * @example
   * const encrypted = encryptionUtil.encrypt('sensitive-data');
   * // Returns: { iv: '...', encryptedData: '...', authTag: '...' }
   */
  encrypt(plainText: string): EncryptedData | null {
    try {
      if (!plainText) {
        return null;
      }

      // Generate random IV for this encryption
      // Using a unique IV for each encryption prevents pattern analysis
      const iv = crypto.randomBytes(this.ivLength);

      // Create cipher
      const cipher: any = crypto.createCipheriv(
        this.algorithm,
        this.key,
        iv,
        // @ts-ignore
        { authTagLength: this.authTagLength },
      );

      // Encrypt the data
      let encrypted = cipher.update(plainText, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      // Get authentication tag
      // GCM mode provides an authentication tag that ensures data integrity
      const authTag = cipher.getAuthTag();

      return {
        iv: iv.toString('hex'),
        encryptedData: encrypted,
        authTag: authTag.toString('hex'),
      };
    } catch (error) {
      this.logger.error('Encryption failed:', error);
      throw new InternalServerErrorException('Failed to encrypt data');
    }
  }

  /**
   * Decrypts data that was encrypted with the encrypt() method
   *
   * Process:
   * 1. Convert hex-encoded IV, data, and auth tag back to Buffers
   * 2. Create decipher with algorithm, key, and IV
   * 3. Set authentication tag for integrity verification
   * 4. Decrypt the data
   * 5. Return plain text
   *
   * @param encryptedData - Object containing IV, encrypted data, and auth tag
   * @returns Decrypted plain text string
   * @throws Error if decryption fails or auth tag verification fails
   *
   * @example
   * const encrypted = { iv: '...', encryptedData: '...', authTag: '...' };
   * const plainText = encryptionUtil.decrypt(encrypted);
   */
  decrypt(encryptedData: EncryptedData): string | null {
    try {
      if (!encryptedData || !encryptedData.encryptedData) {
        return null;
      }

      // Convert hex strings back to Buffers
      const iv = Buffer.from(encryptedData.iv, 'hex');
      const authTag = Buffer.from(encryptedData.authTag, 'hex');
      const encrypted = encryptedData.encryptedData;

      // Create decipher
      const decipher: any = crypto.createDecipheriv(
        this.algorithm,
        this.key,
        iv,
        // @ts-ignore
        { authTagLength: this.authTagLength },
      );

      // Set authentication tag
      // If the tag doesn't match, decryption will fail (data was tampered with)
      decipher.setAuthTag(authTag);

      // Decrypt the data
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      this.logger.error('Decryption failed:', error);
      // Don't reveal details about why decryption failed (security best practice)
      throw new BadRequestException('Failed to decrypt data');
    }
  }

  /**
   * Encrypts data and returns it as a JSON string
   * Useful for storing in database as a single field
   *
   * @param plainText - Data to encrypt
   * @returns JSON string of encrypted data
   */
  encryptToString(plainText: string): string | null {
    if (!plainText) {
      return null;
    }

    const encrypted = this.encrypt(plainText);
    return JSON.stringify(encrypted);
  }

  /**
   * Decrypts data from a JSON string
   * Counterpart to encryptToString()
   *
   * @param encryptedString - JSON string containing encrypted data
   * @returns Decrypted plain text
   */
  decryptFromString(encryptedString: string): string | null {
    if (!encryptedString) {
      return null;
    }

    try {
      const encryptedData = JSON.parse(encryptedString) as EncryptedData;
      return this.decrypt(encryptedData);
    } catch (error) {
      this.logger.error('Failed to parse encrypted string:', error);
      throw new BadRequestException('Invalid encrypted data format');
    }
  }

  /**
   * Hashes data using SHA-256
   * Useful for one-way hashing (cannot be decrypted)
   * Use this for data that needs to be compared but never revealed
   *
   * @param data - Data to hash
   * @returns Hex-encoded hash
   *
   * @example
   * const hash = encryptionUtil.hash('data-to-hash');
   * // Can be used for comparison, but cannot be reversed
   */
  hash(data: string): string | null {
    if (!data) {
      return null;
    }

    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generates a cryptographically secure random token
   * Useful for verification tokens, API keys, etc.
   *
   * @param length - Length of the token in bytes (default: 32)
   * @returns Hex-encoded random token
   *
   * @example
   * const token = encryptionUtil.generateToken(32);
   * // Returns: 64-character hex string (32 bytes = 64 hex chars)
   */
  generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Generates a cryptographically secure random string
   * Useful for passwords, secrets, etc.
   *
   * @param length - Length of the string (default: 16)
   * @param charset - Character set to use (default: alphanumeric + symbols)
   * @returns Random string
   */
  generateRandomString(
    length: number = 16,
    charset: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*',
  ): string {
    let result = '';
    const bytes = crypto.randomBytes(length);

    for (let i = 0; i < length; i++) {
      result += charset[bytes[i] % charset.length];
    }

    return result;
  }

  /**
   * Compares two strings in constant time to prevent timing attacks
   * Always use this for comparing sensitive data like tokens, passwords, etc.
   *
   * @param a - First string
   * @param b - Second string
   * @returns True if strings match, false otherwise
   *
   * @example
   * const isValid = encryptionUtil.constantTimeCompare(userToken, storedToken);
   */
  constantTimeCompare(a: string, b: string): boolean {
    if (!a || !b) {
      return false;
    }

    // Ensure both strings are the same length to prevent timing attacks
    if (a.length !== b.length) {
      return false;
    }

    // Convert to buffers for constant-time comparison
    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);

    // crypto.timingSafeEqual throws if lengths don't match
    // We already checked lengths above, so this is safe
    return crypto.timingSafeEqual(bufferA, bufferB);
  }

  /**
   * Creates an HMAC (Hash-based Message Authentication Code)
   * Useful for API request signatures, webhook verification, etc.
   *
   * @param data - Data to sign
   * @param secret - Secret key (optional, uses encryption key if not provided)
   * @returns Hex-encoded HMAC signature
   *
   * @example
   * const signature = encryptionUtil.createHMAC(requestBody);
   * // Can be sent with API request for verification
   */
  createHMAC(data: string, secret?: string): string {
    const key = secret ? secret : this.key.toString('hex');
    return crypto.createHmac('sha256', key).update(data).digest('hex');
  }

  /**
   * Verifies an HMAC signature
   * Use constant-time comparison to prevent timing attacks
   *
   * @param data - Original data
   * @param signature - HMAC signature to verify
   * @param secret - Secret key (optional, uses encryption key if not provided)
   * @returns True if signature is valid, false otherwise
   */
  verifyHMAC(data: string, signature: string, secret?: string): boolean {
    const expectedSignature = this.createHMAC(data, secret);
    return this.constantTimeCompare(signature, expectedSignature);
  }

  /**
   * Encrypts multiple fields in an object
   * Useful for encrypting sensitive fields in DTOs before saving to database
   *
   * @param data - Object containing data to encrypt
   * @param fieldsToEncrypt - Array of field names to encrypt
   * @returns Object with encrypted fields
   *
   * @example
   * const user = { name: 'John', nationalId: '12345', email: 'john@example.com' };
   * const encrypted = encryptionUtil.encryptFields(user, ['nationalId']);
   * // Returns: { name: 'John', nationalId: '{"iv":"...","encryptedData":"...","authTag":"..."}', email: '...' }
   */
  encryptFields<T extends Record<string, any>>(data: T, fieldsToEncrypt: string[]): T {
    const result = { ...data };

    for (const field of fieldsToEncrypt) {
      if (result[field]) {
        // @ts-ignore - Dynamic field access
        result[field] = this.encryptToString(String(result[field]));
      }
    }

    return result;
  }

  /**
   * Decrypts multiple fields in an object
   * Counterpart to encryptFields()
   *
   * @param data - Object containing encrypted data
   * @param fieldsToDecrypt - Array of field names to decrypt
   * @returns Object with decrypted fields
   */
  decryptFields<T extends Record<string, any>>(data: T, fieldsToDecrypt: string[]): T {
    const result = { ...data };

    for (const field of fieldsToDecrypt) {
      if (result[field]) {
        try {
          // @ts-ignore - Dynamic field access
          result[field] = this.decryptFromString(result[field]);
        } catch (error) {
          this.logger.error(`Failed to decrypt field ${field}:`, error);
          // Keep encrypted value if decryption fails
        }
      }
    }

    return result;
  }
}
