# 🧪 Testing Guide

Complete guide for testing the School Management System API.

---

## 📋 Table of Contents

- [Overview](#overview)
- [Test Structure](#test-structure)
- [Setup](#setup)
- [Running Tests](#running-tests)
- [Writing Tests](#writing-tests)
- [Test Helpers](#test-helpers)
- [Best Practices](#best-practices)
- [CI/CD Integration](#cicd-integration)

---

## 🎯 Overview

The project uses **Jest** as the testing framework with support for:

- **Unit Tests**: Test individual services and utilities in isolation
- **Integration Tests**: Test multiple modules working together with real database
- **E2E Tests**: Test complete user flows through HTTP endpoints

### Current Coverage Goals

- **Minimum**: 50% code coverage (enforced)
- **Target**: 70% code coverage
- **Critical Services**: 80%+ coverage

---

## 📁 Test Structure

```
test/
├── setup.ts                        # Global test setup
├── e2e-setup.ts                    # E2E test setup
├── README.md                       # This file
├── helpers/                        # Test utilities
│   ├── test-database.helper.ts    # Database management
│   ├── test-module.helper.ts      # NestJS module creation
│   ├── auth.helper.ts             # Authentication utilities
│   └── index.ts
├── factories/                      # Data factories
│   ├── user.factory.ts            # User creation
│   ├── school.factory.ts          # School creation
│   └── index.ts
├── integration/                    # Integration tests
│   ├── auth.integration.spec.ts
│   ├── users.integration.spec.ts
│   └── ...
└── e2e/                           # E2E tests
    └── app.e2e-spec.ts

src/
├── modules/
│   └── auth/
│       ├── auth.service.ts
│       └── auth.service.spec.ts   # Unit test next to source
```

---

## 🔧 Setup

### 1. Install Dependencies

All dependencies should already be installed. If not:

```bash
npm install
```

### 2. Configure Test Database

Create a test database (separate from development):

```sql
CREATE DATABASE smart_school_system_test;
```

### 3. Configure Environment

The `.env.test` file is already created with test configuration:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/smart_school_system_test"
NODE_ENV=test
# ... other test configs
```

### 4. Run Migrations

```bash
# Set test database URL
export DATABASE_URL="postgresql://postgres:password@localhost:5432/smart_school_system_test"

# Run migrations
npx prisma migrate deploy
```

---

## 🚀 Running Tests

### All Tests

```bash
npm test
```

### Unit Tests Only

```bash
npm run test:unit
```

### Integration Tests Only

```bash
npm run test:integration
```

### E2E Tests Only

```bash
npm run test:e2e
```

### Watch Mode

```bash
npm run test:watch
```

### Coverage Report

```bash
npm run test:cov
```

This will generate:

- Terminal summary
- HTML report in `coverage/` directory
- LCOV report for CI tools

### CI Mode

```bash
npm run test:ci
```

Optimized for CI/CD pipelines with:

- Limited workers
- No watch mode
- Coverage reports
- JUnit XML output

---

## ✍️ Writing Tests

### Unit Test Example

Create tests next to source files with `.spec.ts` extension:

```typescript
// src/modules/users/users.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../../database/prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prismaService: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: {
            users: {
              create: jest.fn(),
              findUnique: jest.fn(),
              // ... other mocked methods
            },
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prismaService = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user', async () => {
    const userData = { email: 'test@example.com', fullName: 'Test User' };
    prismaService.users.create.mockResolvedValue({ id: '1', ...userData });

    const result = await service.create(userData);

    expect(result).toHaveProperty('id');
    expect(prismaService.users.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: userData }),
    );
  });
});
```

### Integration Test Example

```typescript
// test/integration/users.integration.spec.ts
import { TestDatabaseHelper } from '../helpers';
import { UserFactory } from '../factories';

describe('Users Integration Tests', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient();
  });

  afterAll(async () => {
    await TestDatabaseHelper.disconnect();
  });

  beforeEach(async () => {
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.seed();
  });

  it('should create user in database', async () => {
    const user = await UserFactory.create(prisma, {
      email: 'test@example.com',
    });

    expect(user.id).toBeDefined();
    expect(user.email).toBe('test@example.com');

    // Verify in database
    const dbUser = await prisma.users.findUnique({
      where: { id: user.id },
    });
    expect(dbUser).toBeTruthy();
  });
});
```

### E2E Test Example

```typescript
// test/e2e/auth.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Authentication (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/api/v1/auth/login (POST)', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'password123',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('accessToken');
        expect(res.body).toHaveProperty('refreshToken');
      });
  });
});
```

---

## 🛠️ Test Helpers

### TestDatabaseHelper

Manage test database lifecycle:

```typescript
import { TestDatabaseHelper } from '../helpers';

// Initialize database
await TestDatabaseHelper.initialize();

// Get Prisma client
const prisma = TestDatabaseHelper.getPrismaClient();

// Clean all data
await TestDatabaseHelper.cleanup();

// Seed minimal data
await TestDatabaseHelper.seed();

// Reset (cleanup + seed)
await TestDatabaseHelper.reset();

// Disconnect
await TestDatabaseHelper.disconnect();
```

### Factories

Create test data easily:

```typescript
import { UserFactory, SchoolFactory } from '../factories';

// Create a user
const user = await UserFactory.create(prisma, {
  email: 'custom@example.com',
});

// Create an admin user
const admin = await UserFactory.createAdmin(prisma, schoolId, roleId);

// Create multiple users
const users = await UserFactory.createMany(prisma, 10);

// Create a school
const school = await SchoolFactory.create(prisma, {
  nameEn: 'Test School',
});
```

### AuthHelper

Authentication utilities:

```typescript
import { AuthHelper } from '../helpers';

// Generate access token
const token = AuthHelper.generateAccessToken(user);

// Create auth header
const headers = AuthHelper.createAuthHeader(user);

// Use in request
await request(app.getHttpServer()).get('/api/v1/users/me').set(headers).expect(200);
```

---

## ✅ Best Practices

### 1. Test Organization

```typescript
describe('ServiceName', () => {
  describe('methodName', () => {
    it('should do something when condition', () => {
      // Test implementation
    });

    it('should throw error when invalid input', () => {
      // Test error case
    });
  });
});
```

### 2. AAA Pattern (Arrange-Act-Assert)

```typescript
it('should create a user', async () => {
  // Arrange
  const userData = { email: 'test@example.com' };
  prismaService.users.create.mockResolvedValue({ id: '1', ...userData });

  // Act
  const result = await service.create(userData);

  // Assert
  expect(result).toBeDefined();
  expect(result.email).toBe(userData.email);
});
```

### 3. Mock External Dependencies

```typescript
// Good: Mock external services
jest.mock('@nestjs/jwt');
jest.mock('bcrypt');

// Bad: Don't mock code you own (use integration tests instead)
```

### 4. Test Edge Cases

```typescript
describe('create', () => {
  it('should create user with valid data', () => {
    /* ... */
  });
  it('should throw error for duplicate email', () => {
    /* ... */
  });
  it('should throw error for invalid email format', () => {
    /* ... */
  });
  it('should throw error for weak password', () => {
    /* ... */
  });
  it('should hash password before saving', () => {
    /* ... */
  });
});
```

### 5. Clean Up

```typescript
afterEach(() => {
  jest.clearAllMocks(); // Clear mock calls
});

afterAll(async () => {
  await TestDatabaseHelper.cleanup(); // Clean database
  await app.close(); // Close app
});
```

### 6. Use Descriptive Names

```typescript
// Good
it('should throw UnauthorizedException when password is incorrect', () => {});

// Bad
it('test login', () => {});
```

---

## 🔄 CI/CD Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_DB: smart_school_system_test
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run migrations
        run: npx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/smart_school_system_test

      - name: Run tests
        run: npm run test:ci
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/smart_school_system_test

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
```

---

## 📊 Coverage Reports

### View HTML Report

After running `npm run test:cov`:

```bash
# Open in browser (Windows)
start coverage/index.html

# Open in browser (Mac)
open coverage/index.html

# Open in browser (Linux)
xdg-open coverage/index.html
```

### Understanding Coverage Metrics

- **Statements**: Individual lines of code
- **Branches**: If/else conditions
- **Functions**: Function definitions
- **Lines**: Similar to statements

**Target**: All metrics > 70%

---

## 🐛 Debugging Tests

### Debug Single Test

```bash
npm run test:debug -- auth.service.spec.ts
```

Then attach your debugger to the Node.js process.

### VSCode Debug Configuration

Add to `.vscode/launch.json`:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Jest Debug",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["--runInBand", "--config=jest.config.ts", "${file}"],
  "console": "integratedTerminal",
  "internalConsoleOptions": "neverOpen"
}
```

---

## 📚 Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
- [Testing Best Practices](https://testingjavascript.com/)
- [Prisma Testing](https://www.prisma.io/docs/guides/testing)

---

## 🤝 Contributing

When adding new features:

1. Write tests first (TDD approach)
2. Ensure coverage doesn't drop below 50%
3. Run `npm run test:all` before committing
4. Update this guide if adding new test utilities

---

**Happy Testing! 🚀**
