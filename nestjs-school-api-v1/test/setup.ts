/**
 * Global Test Setup for Unit & Integration Tests
 *
 * This file runs before all tests and sets up:
 * - Environment variables
 * - Global mocks
 * - Test utilities
 * - Database connection (for integration tests)
 */

import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Set NODE_ENV to test
process.env.NODE_ENV = 'test';

// Jest + uuid@13 (ESM-only) compatibility:
// Keep integration/unit tests in CommonJS mode by mocking uuid once globally.
jest.mock('uuid', () => ({
  v4: () => 'test-uuid',
}));

// Increase timeout for slower operations
jest.setTimeout(30000);

// Mock console methods to reduce noise in tests (optional)
global.console = {
  ...console,
  // Uncomment below to suppress console output during tests
  // log: jest.fn(),
  // debug: jest.fn(),
  // info: jest.fn(),
  // warn: jest.fn(),
  // error: jest.fn(),
};

// Global test utilities
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Clean up after all tests
afterAll(async () => {
  // Close any open connections
  await new Promise((resolve) => setTimeout(resolve, 500));
});
