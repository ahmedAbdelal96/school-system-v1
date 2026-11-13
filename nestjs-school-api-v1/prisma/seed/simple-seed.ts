import { runEgyptLargeSeed } from './egypt/run';

runEgyptLargeSeed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});

