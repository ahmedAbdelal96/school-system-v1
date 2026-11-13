/**
 * Type definitions for encryption utilities
 */

export interface EncryptedData {
  iv: string;
  encryptedData: string;
  authTag: string;
  salt?: string;
}
