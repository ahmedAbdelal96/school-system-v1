/**
 * Global E2E Test Setup
 *
 * This file runs before E2E tests and sets up:
 * - Test database
 * - Environment variables
 * - Global hooks
 */

import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Set NODE_ENV to test
process.env.NODE_ENV = 'test';

// Increase timeout for E2E tests
jest.setTimeout(60000);

// Global setup before all E2E tests
beforeAll(async () => {
  console.log('🧪 Starting E2E Test Suite...');
});

// Global cleanup after all E2E tests
afterAll(async () => {
  console.log('✅ E2E Test Suite Completed');
  // Allow time for cleanup
  await new Promise((resolve) => setTimeout(resolve, 1000));
});
