# 🧪 Testing Cheat Sheet

> **Quick reference for common testing tasks**

---

## ⚡ Quick Commands

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# E2E tests only
npm run test:e2e

# Specific file
npm test -- auth.service.spec.ts

# Specific test name
npm test -- --testNamePattern="login"

# CI mode
npm run test:ci
```

---

## 📝 Test Templates

### Unit Test Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ServiceName } from './service-name.service';

describe('ServiceName', () => {
  let service: ServiceName;
  let mockDependency: jest.Mocked<DependencyType>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ServiceName, { provide: DependencyType, useValue: mockDependency }],
    }).compile();

    service = module.get<ServiceName>(ServiceName);
    mockDependency = module.get(DependencyType);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should do something when condition', () => {
    // Arrange
    const input = {
      /* ... */
    };
    mockDependency.method.mockResolvedValue(expected);

    // Act
    const result = await service.method(input);

    // Assert
    expect(result).toEqual(expected);
  });
});
```

### Integration Test Template

```typescript
import { TestDatabaseHelper } from '../helpers';
import { UserFactory } from '../factories';

describe('Integration Tests', () => {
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

  it('should test with real database', async () => {
    const user = await UserFactory.create(prisma);
    expect(user.id).toBeDefined();
  });
});
```

### E2E Test Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('E2E Tests', () => {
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

  it('/endpoint (METHOD)', () => {
    return request(app.getHttpServer()).post('/api/v1/endpoint').send({ data }).expect(200);
  });
});
```

---

## 🎯 Common Assertions

```typescript
// Equality
expect(value).toBe(expected); // Exact equality
expect(value).toEqual(expected); // Deep equality
expect(value).not.toBe(unexpected);

// Truthiness
expect(value).toBeTruthy();
expect(value).toBeFalsy();
expect(value).toBeNull();
expect(value).toBeUndefined();
expect(value).toBeDefined();

// Numbers
expect(value).toBeGreaterThan(5);
expect(value).toBeGreaterThanOrEqual(5);
expect(value).toBeLessThan(10);
expect(value).toBeCloseTo(0.3, 5); // Floating point

// Strings
expect(value).toMatch(/pattern/);
expect(value).toContain('substring');

// Arrays
expect(array).toContain(item);
expect(array).toHaveLength(3);
expect(array).toEqual(expect.arrayContaining([1, 2]));

// Objects
expect(obj).toHaveProperty('key');
expect(obj).toHaveProperty('key', value);
expect(obj).toMatchObject({ key: value });

// Exceptions
expect(() => fn()).toThrow();
expect(() => fn()).toThrow(Error);
expect(() => fn()).toThrow('error message');
await expect(asyncFn()).rejects.toThrow();

// Mock functions
expect(mockFn).toHaveBeenCalled();
expect(mockFn).toHaveBeenCalledTimes(2);
expect(mockFn).toHaveBeenCalledWith(arg1, arg2);
expect(mockFn).toHaveBeenLastCalledWith(arg);
```

---

## 🎭 Mocking

### Mock a Module

```typescript
jest.mock('bcrypt');
import * as bcrypt from 'bcrypt';

beforeEach(() => {
  (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
});
```

### Mock a Service

```typescript
const mockService = {
  method: jest.fn(),
  anotherMethod: jest.fn(),
};

const module = await Test.createTestingModule({
  providers: [MyService, { provide: DependencyService, useValue: mockService }],
}).compile();
```

### Mock Return Values

```typescript
mockService.method.mockReturnValue('value');
mockService.method.mockResolvedValue('async value');
mockService.method.mockRejectedValue(new Error('error'));

// Multiple calls
mockService.method
  .mockReturnValueOnce('first')
  .mockReturnValueOnce('second')
  .mockReturnValue('default');
```

### Spy on Methods

```typescript
const spy = jest.spyOn(service, 'method');
spy.mockReturnValue('mocked');

// Restore original
spy.mockRestore();
```

---

## 🛠️ Test Helpers

### Database

```typescript
import { TestDatabaseHelper } from '../helpers';

// Initialize
await TestDatabaseHelper.initialize();

// Get client
const prisma = TestDatabaseHelper.getPrismaClient();

// Clean data
await TestDatabaseHelper.cleanup();

// Seed data
await TestDatabaseHelper.seed();

// Reset (clean + seed)
await TestDatabaseHelper.reset();

// Disconnect
await TestDatabaseHelper.disconnect();
```

### Factories

```typescript
import { UserFactory, SchoolFactory } from '../factories';

// Create user
const user = await UserFactory.create(prisma, {
  email: 'custom@example.com',
});

// Create admin
const admin = await UserFactory.createAdmin(prisma, schoolId, roleId);

// Create multiple
const users = await UserFactory.createMany(prisma, 10);

// Create school
const school = await SchoolFactory.create(prisma);
```

### Auth

```typescript
import { AuthHelper } from '../helpers';

// Generate token
const token = AuthHelper.generateAccessToken(user);

// Create header
const headers = AuthHelper.createAuthHeader(user);

// Use in request
await request(app.getHttpServer()).get('/api/v1/protected').set(headers).expect(200);
```

---

## 🔍 Debugging

### Run Single Test

```typescript
it.only('should test this', () => {
  // Only this test runs
});
```

### Skip Test

```typescript
it.skip('should skip this', () => {
  // This test is skipped
});
```

### Console Output

```typescript
it('debug test', () => {
  console.log('Value:', value);
  expect(value).toBe(expected);
});
```

### Debug Mode

```bash
npm run test:debug -- auth.service.spec.ts
```

---

## 📊 Coverage

### View Coverage

```bash
# Generate report
npm run test:cov

# Open HTML report (Windows)
start coverage/index.html

# Open HTML report (Mac)
open coverage/index.html

# Open HTML report (Linux)
xdg-open coverage/index.html
```

### Coverage Thresholds

```typescript
// jest.config.ts
coverageThresholds: {
  global: {
    branches: 50,
    functions: 50,
    lines: 50,
    statements: 50,
  },
}
```

---

## 🚀 Best Practices

### ✅ DO

```typescript
// Descriptive test names
it('should throw UnauthorizedException when password is incorrect');

// AAA pattern
it('should create user', async () => {
  // Arrange
  const data = {
    /* ... */
  };

  // Act
  const result = await service.create(data);

  // Assert
  expect(result).toBeDefined();
});

// Clean up
afterEach(() => {
  jest.clearAllMocks();
});

// Test error cases
it('should throw error for invalid input', async () => {
  await expect(service.method(invalid)).rejects.toThrow();
});
```

### ❌ DON'T

```typescript
// Vague test names
it('test login');

// Multiple assertions without clear purpose
it('should do everything', () => {
  expect(a).toBe(1);
  expect(b).toBe(2);
  expect(c).toBe(3);
  // Too many unrelated assertions
});

// No cleanup
// Missing afterEach/afterAll

// Testing implementation details
expect(service['privateMethod']).toHaveBeenCalled();
```

---

## 📝 File Naming

```
service-name.service.ts           # Source file
service-name.service.spec.ts      # Unit test
service-name.integration.spec.ts  # Integration test
service-name.e2e-spec.ts          # E2E test
```

---

## 🎓 Quick Tips

1. **One assertion per test** (generally)
2. **Test behavior, not implementation**
3. **Mock external dependencies**
4. **Use factories for test data**
5. **Clean up after tests**
6. **Write tests first (TDD)**
7. **Keep tests fast**
8. **Test edge cases**
9. **Use descriptive names**
10. **Don't test framework code**

---

## 📚 More Info

- Full Guide: `test/README.md`
- Best Practices: `docs/TESTING_GUIDE.md`
- Quick Start: `TESTING_QUICK_START.md`
- Summary: `TESTING_INFRASTRUCTURE_SUMMARY.md`

---

**Happy Testing! 🚀**
