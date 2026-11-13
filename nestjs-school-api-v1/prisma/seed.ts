import { runEgyptLargeSeed } from './seed/egypt/run';

runEgyptLargeSeed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});

/**
 * Main seed entry point.
 * This file uses the TypeScript Egypt development seed directly so the
 * source seed remains the runtime contract rather than a stale compiled JS
 * artifact.
 */
