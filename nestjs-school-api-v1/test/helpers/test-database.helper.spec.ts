import { TestDatabaseHelper } from './test-database.helper';

describe('TestDatabaseHelper destructive-operation guard', () => {
  const original = { ...process.env };

  beforeEach(() => {
    process.env.RUN_DB_INTEGRATION = 'true';
    process.env.ALLOW_DESTRUCTIVE_TEST_DB = 'true';
    process.env.DATABASE_URL =
      'postgresql://postgres:password@localhost:5432/smart_school_system_test?schema=public';
  });

  afterAll(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in original)) delete process.env[key];
    }
    Object.assign(process.env, original);
  });

  it('accepts only the explicit local disposable test database', () => {
    expect(() => TestDatabaseHelper.assertDisposableEnvironment()).not.toThrow();
  });

  it.each([
    ['missing opt-in', { ALLOW_DESTRUCTIVE_TEST_DB: undefined }],
    [
      'shared development database',
      { DATABASE_URL: 'postgresql://postgres:password@localhost:5432/school_system?schema=public' },
    ],
    [
      'production host',
      {
        DATABASE_URL:
          'postgresql://postgres:password@db.example.test:5432/smart_school_system_test?schema=public',
      },
    ],
    ['missing database URL', { DATABASE_URL: undefined }],
  ])('rejects %s', (_label, changes) => {
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }

    expect(() => TestDatabaseHelper.assertDisposableEnvironment()).toThrow();
  });
});
