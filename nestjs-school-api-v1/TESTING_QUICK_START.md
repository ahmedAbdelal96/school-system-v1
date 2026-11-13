# 🚀 Testing Quick Start Guide

> **Get up and running with testing in 5 minutes**

---

## ⚡ Quick Commands

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:cov

# Run tests in watch mode
npm run test:watch

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration

# Run only E2E tests
npm run test:e2e

# Run specific test file
npm test -- auth.service.spec.ts

# Run tests matching pattern
npm test -- --testNamePattern="login"
```

---

## 📋 Setup Checklist

### 1. Create Test Database

```sql
CREATE DATABASE smart_school_system_test;
```

### 2. Configure Environment

The `.env.test` file is already configured. Update if needed:

```bash
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/smart_school_system_test"
```

### 3. Run Migrations

```bash
# Temporarily set test database
export DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/smart_school_system_test"

# Run migrations
npx prisma migrate deploy

# Or on Windows PowerShell
$env:DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/smart_school_system_test"
npx prisma migrate deploy
```

### 4. Run Tests

```bash
npm test
```

---

## 📝 Writing Your First Test

### Unit Test Example

Create a file next to your service: `users.service.spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../../database/prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    // Create mock Prisma service
    const mockPrisma = {
      users: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
    };

    // Create testing module
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'password123',
      fullName: 'Test User',
    };

    const mockUser = { id: '1', ...userData };
    prisma.users.create.mockResolvedValue(mockUser);

    const result = await service.create(userData);

    expect(result).toEqual(mockUser);
    expect(prisma.users.create).toHaveBeenCalled();
  });
});
```

### Integration Test Example

Create file in `test/integration/users.integration.spec.ts`

```typescript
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

    // Verify in database
    const dbUser = await prisma.users.findUnique({
      where: { id: user.id },
    });

    expect(dbUser).toBeTruthy();
  });
});
```

---

## 🎯 Common Testing Patterns

### Test Success Case

```typescript
it('should successfully do something', async () => {
  // Arrange
  const input = {
    /* test data */
  };
  mockService.method.mockResolvedValue(expectedOutput);

  // Act
  const result = await service.doSomething(input);

  // Assert
  expect(result).toEqual(expectedOutput);
});
```

### Test Error Case

```typescript
it('should throw error for invalid input', async () => {
  const invalidInput = {
    /* invalid data */
  };

  await expect(service.doSomething(invalidInput)).rejects.toThrow(BadRequestException);
});
```

### Test with Database

```typescript
it('should save to database', async () => {
  // Using factory
  const user = await UserFactory.create(prisma, {
    email: 'test@example.com',
  });

  // Verify
  expect(user.id).toBeDefined();

  // Check in database
  const saved = await prisma.users.findUnique({
    where: { id: user.id },
  });

  expect(saved.email).toBe('test@example.com');
});
```

---

## 🛠️ Using Test Helpers

### Database Helper

```typescript
import { TestDatabaseHelper } from '../helpers';

// Initialize once
await TestDatabaseHelper.initialize();

// Get Prisma client
const prisma = TestDatabaseHelper.getPrismaClient();

// Clean data between tests
await TestDatabaseHelper.cleanup();

// Seed minimal data
await TestDatabaseHelper.seed();

// Disconnect when done
await TestDatabaseHelper.disconnect();
```

### Factories

```typescript
import { UserFactory, SchoolFactory } from '../factories';

// Create user
const user = await UserFactory.create(prisma);

// Create admin user
const admin = await UserFactory.createAdmin(prisma, schoolId, roleId);

// Create 10 users
const users = await UserFactory.createMany(prisma, 10);

// Create school
const school = await SchoolFactory.create(prisma);
```

### Auth Helper

```typescript
import { AuthHelper } from '../helpers';

// Generate token
const token = AuthHelper.generateAccessToken(user);

// Create auth header
const headers = AuthHelper.createAuthHeader(user);

// Use in E2E test
await request(app.getHttpServer()).get('/api/v1/protected-route').set(headers).expect(200);
```

---

## 📊 Viewing Coverage

### Generate Coverage Report

```bash
npm run test:cov
```

### View HTML Report

```bash
# Windows
start coverage/index.html

# Mac
open coverage/index.html

# Linux
xdg-open coverage/index.html
```

### Coverage in Terminal

Coverage summary is shown after running `npm run test:cov`:

```
---------------------------|---------|----------|---------|---------|
File                       | % Stmts | % Branch | % Funcs | % Lines |
---------------------------|---------|----------|---------|---------|
All files                  |   72.45 |    65.23 |   68.91 |   73.12 |
 auth                      |   85.71 |    78.26 |   82.35 |   86.96 |
  auth.service.ts          |   88.24 |    80.00 |   85.71 |   89.47 |
 users                     |   78.43 |    70.59 |   75.00 |   79.17 |
  users.service.ts         |   81.82 |    73.68 |   78.57 |   82.61 |
---------------------------|---------|----------|---------|---------|
```

---

## 🐛 Troubleshooting

### Tests Fail to Connect to Database

**Solution**: Check your `.env.test` file and ensure database URL is correct.

```bash
# Test connection manually
psql "postgresql://postgres:password@localhost:5432/smart_school_system_test"
```

### "Cannot find module" Errors

**Solution**: Clear Jest cache

```bash
npx jest --clearCache
npm test
```

### Tests Timeout

**Solution**: Increase timeout in problematic test

```typescript
it('slow operation', async () => {
  // Test code
}, 10000); // 10 seconds timeout
```

### Database State Issues

**Solution**: Use proper cleanup

```typescript
beforeEach(async () => {
  await TestDatabaseHelper.cleanup();
  await TestDatabaseHelper.seed();
});
```

---

## 📚 Next Steps

1. **Read Full Guide**: Check [`test/README.md`](./test/README.md)
2. **Best Practices**: Read [`docs/TESTING_GUIDE.md`](./docs/TESTING_GUIDE.md)
3. **Write More Tests**: Aim for 70% coverage
4. **Run Tests Before Commit**: Make it a habit

---

## 💡 Tips

### 1. Test Names Should Be Descriptive

```typescript
// ✅ Good
it('should throw UnauthorizedException when password is incorrect');

// ❌ Bad
it('test login');
```

### 2. One Assertion Per Test (Generally)

```typescript
// ✅ Good - focused test
it('should create user with correct email', async () => {
  const user = await service.create(data);
  expect(user.email).toBe(data.email);
});

it('should create user with hashed password', async () => {
  const user = await service.create(data);
  expect(user.passwordHash).not.toBe(data.password);
});

// ❌ Bad - testing too many things
it('should create user', async () => {
  const user = await service.create(data);
  expect(user.email).toBe(data.email);
  expect(user.passwordHash).not.toBe(data.password);
  expect(user.status).toBe('Active');
  expect(user.createdAt).toBeDefined();
  // Too many assertions
});
```

### 3. Use Factories for Test Data

```typescript
// ✅ Good - using factory
const user = await UserFactory.create(prisma);

// ❌ Bad - manual data creation
const user = await prisma.users.create({
  data: {
    email: 'test@example.com',
    password: 'hashed',
    fullName: 'Test',
    // lots of fields...
  },
});
```

### 4. Clean Up After Tests

```typescript
afterEach(async () => {
  jest.clearAllMocks();
});

afterAll(async () => {
  await TestDatabaseHelper.cleanup();
  await TestDatabaseHelper.disconnect();
});
```

---

## 🎓 Learning Resources

- **In this repo**:
  - [`test/README.md`](./test/README.md) - Complete testing guide
  - [`docs/TESTING_GUIDE.md`](./docs/TESTING_GUIDE.md) - Best practices
  - Example tests in `src/` and `test/` directories

- **External**:
  - [Jest Documentation](https://jestjs.io/)
  - [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
  - [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)

---

## ✅ Ready to Test!

You're all set! Start writing tests and building confidence in your code.

```bash
# Start testing now!
npm test
```

**Happy Testing! 🎉**
