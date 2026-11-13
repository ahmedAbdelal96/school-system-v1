# 📖 Complete Testing Guide

> **Comprehensive guide for writing high-quality tests in the School Management System**

---

## 🎯 Testing Philosophy

### Why We Test

1. **Prevent Regressions**: Catch bugs before they reach production
2. **Documentation**: Tests describe how code should behave
3. **Refactoring Confidence**: Change code without fear
4. **Design Feedback**: Hard-to-test code is usually poorly designed

### Testing Pyramid

```
        /\
       /  \
      / E2E \          10% - Full system tests
     /______\
    /        \
   /Integration\       30% - Module interaction tests
  /____________\
 /              \
/   Unit Tests   \    60% - Individual function tests
/________________\
```

---

## 🧪 Test Types

### 1. Unit Tests

**Purpose**: Test individual functions/methods in isolation

**Characteristics**:

- Fast (milliseconds)
- No database access
- Mock all dependencies
- High coverage (80%+)

**Example**:

```typescript
// auth.service.spec.ts
describe('AuthService', () => {
  let service: AuthService;
  let mockPrisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [AuthService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    service = module.get(AuthService);
  });

  it('should hash password before saving', async () => {
    // Unit test - mocks everything
    const password = 'test123';
    const hashed = await service.hashPassword(password);

    expect(hashed).not.toBe(password);
    expect(hashed).toMatch(/^\$2[aby]\$/); // bcrypt format
  });
});
```

### 2. Integration Tests

**Purpose**: Test multiple modules working together

**Characteristics**:

- Medium speed (seconds)
- Real database (test instance)
- Test module interactions
- Medium coverage (30-40%)

**Example**:

```typescript
// users.integration.spec.ts
describe('Users Integration', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient();
  });

  it('should create user and student record together', async () => {
    // Integration test - real database
    const user = await service.create({
      email: 'student@test.com',
      password: 'test123',
      roleId: studentRoleId,
      gradeLevelId: gradeId,
    });

    // Verify both records created
    const student = await prisma.students.findUnique({
      where: { userId: user.id },
    });

    expect(student).toBeDefined();
    expect(student.userId).toBe(user.id);
  });
});
```

### 3. E2E (End-to-End) Tests

**Purpose**: Test complete user journeys

**Characteristics**:

- Slow (seconds to minutes)
- Full application stack
- HTTP requests
- Low coverage (10-20%)

**Example**:

```typescript
// auth.e2e-spec.ts
describe('Authentication Flow (e2e)', () => {
  let app: INestApplication;

  it('complete user journey: register → login → access protected route', async () => {
    // 1. Register
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .send(userData)
      .expect(201);

    // 2. Login
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: userData.email, password: userData.password })
      .expect(200);

    const { accessToken } = loginRes.body;

    // 3. Access protected route
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });
});
```

---

## 📝 Test Structure

### Naming Conventions

```typescript
// File naming
auth.service.spec.ts; // Unit test
auth.integration.spec.ts; // Integration test
auth.e2e - spec.ts; // E2E test

// Test naming
describe('ServiceName', () => {
  describe('methodName', () => {
    it('should [expected behavior] when [condition]', () => {
      // Test implementation
    });
  });
});

// Examples:
it('should return user when credentials are valid', () => {});
it('should throw UnauthorizedException when password is incorrect', () => {});
it('should lock account after 5 failed attempts', () => {});
```

### Test Organization

```typescript
describe('AuthService', () => {
  // Setup
  let service: AuthService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    // Create testing module
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Group related tests
  describe('login', () => {
    describe('successful login', () => {
      it('should return tokens with valid credentials', () => {});
      it('should reset failed attempts counter', () => {});
      it('should create login history record', () => {});
    });

    describe('failed login', () => {
      it('should throw error for invalid email', () => {});
      it('should throw error for invalid password', () => {});
      it('should increment failed attempts', () => {});
      it('should lock account after max attempts', () => {});
    });
  });

  describe('logout', () => {
    // Logout tests
  });
});
```

---

## ✅ AAA Pattern (Arrange-Act-Assert)

Every test should follow this structure:

```typescript
it('should create user successfully', async () => {
  // ARRANGE: Setup test data and mocks
  const userData = {
    email: 'test@example.com',
    password: 'password123',
    fullName: 'Test User',
  };

  mockPrisma.users.create.mockResolvedValue({
    id: '1',
    ...userData,
    passwordHash: 'hashed',
  });

  // ACT: Execute the function being tested
  const result = await service.create(userData);

  // ASSERT: Verify the results
  expect(result).toBeDefined();
  expect(result.id).toBe('1');
  expect(result.email).toBe(userData.email);
  expect(mockPrisma.users.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        email: userData.email,
      }),
    }),
  );
});
```

---

## 🎭 Mocking Strategies

### 1. Mock External Libraries

```typescript
// Mock bcrypt
jest.mock('bcrypt');
import * as bcrypt from 'bcrypt';

beforeEach(() => {
  (bcrypt.hash as jest.Mock).mockResolvedValue('$2b$10$hashed');
  (bcrypt.compare as jest.Mock).mockResolvedValue(true);
});
```

### 2. Mock Services

```typescript
const mockPrismaService = {
  users: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

const module = await Test.createTestingModule({
  providers: [UsersService, { provide: PrismaService, useValue: mockPrismaService }],
}).compile();
```

### 3. Mock Functions

```typescript
const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
};
```

### 4. Partial Mocks

```typescript
// Mock only specific methods
jest.spyOn(service, 'findOne').mockResolvedValue(mockUser);
```

---

## 🧩 Testing Different Scenarios

### Testing Success Cases

```typescript
describe('create user', () => {
  it('should create user with valid data', async () => {
    const result = await service.create(validData);
    expect(result).toBeDefined();
  });

  it('should hash password before saving', async () => {
    await service.create(validData);
    expect(bcrypt.hash).toHaveBeenCalled();
  });

  it('should create student record for student role', async () => {
    await service.create({ ...validData, roleId: studentRoleId });
    expect(mockPrisma.students.create).toHaveBeenCalled();
  });
});
```

### Testing Error Cases

```typescript
describe('error handling', () => {
  it('should throw ConflictException for duplicate email', async () => {
    mockPrisma.users.findFirst.mockResolvedValue(existingUser);

    await expect(service.create(userData)).rejects.toThrow(ConflictException);
  });

  it('should throw NotFoundException for invalid role', async () => {
    mockPrisma.roles.findUnique.mockResolvedValue(null);

    await expect(service.create(userData)).rejects.toThrow(NotFoundException);
  });

  it('should throw BadRequestException for weak password', async () => {
    const weakPasswordData = { ...userData, password: '123' };

    await expect(service.create(weakPasswordData)).rejects.toThrow(BadRequestException);
  });
});
```

### Testing Edge Cases

```typescript
describe('edge cases', () => {
  it('should handle empty result set', async () => {
    mockPrisma.users.findMany.mockResolvedValue([]);

    const result = await service.findAll();

    expect(result.data).toEqual([]);
    expect(result.pagination.total).toBe(0);
  });

  it('should handle undefined optional parameters', async () => {
    const result = await service.findAll({ page: undefined });
    expect(result).toBeDefined();
  });

  it('should handle concurrent requests', async () => {
    const promises = Array(10)
      .fill(null)
      .map(() => service.create(userData));

    const results = await Promise.all(promises);
    expect(results).toHaveLength(10);
  });
});
```

### Testing Async Operations

```typescript
describe('async operations', () => {
  it('should handle promise rejection', async () => {
    mockPrisma.users.create.mockRejectedValue(new Error('Database error'));

    await expect(service.create(userData)).rejects.toThrow('Database error');
  });

  it('should wait for all operations to complete', async () => {
    const result = await service.createWithRelations(data);

    expect(mockPrisma.users.create).toHaveBeenCalled();
    expect(mockPrisma.students.create).toHaveBeenCalled();
  });
});
```

---

## 🎯 Coverage Goals

### Target Coverage by Component

| Component   | Target | Minimum |
| ----------- | ------ | ------- |
| Services    | 80%    | 70%     |
| Controllers | 70%    | 60%     |
| Utilities   | 90%    | 80%     |
| Guards      | 80%    | 70%     |
| Pipes       | 80%    | 70%     |
| Overall     | 70%    | 50%     |

### What to Exclude from Coverage

```typescript
// jest.config.ts
collectCoverageFrom: [
  'src/**/*.{js,ts}',
  '!src/main.ts',              // Bootstrap file
  '!src/**/*.module.ts',       // Module definitions
  '!src/**/*.interface.ts',    // Type definitions
  '!src/**/*.dto.ts',          // DTOs
  '!src/**/*.entity.ts',       // Entities
  '!src/**/*.enum.ts',         // Enums
  '!src/**/*.config.ts',       // Config files
  '!src/**/*.decorator.ts',    // Simple decorators
  '!src/**/index.ts',          // Export files
],
```

---

## 🚀 Performance Optimization

### 1. Parallel Execution

```bash
# Run tests in parallel (default)
npm test

# Limit workers for CI
npm run test:ci -- --maxWorkers=2
```

### 2. Test Isolation

```typescript
// Bad: Shared state between tests
let user;

beforeAll(() => {
  user = createUser(); // All tests share same user
});

// Good: Fresh state per test
beforeEach(() => {
  user = createUser(); // Each test gets new user
});
```

### 3. Database Optimization

```typescript
// Use transactions for test isolation
beforeEach(async () => {
  await prisma.$executeRaw`BEGIN`;
});

afterEach(async () => {
  await prisma.$executeRaw`ROLLBACK`;
});
```

### 4. Mock Heavy Operations

```typescript
// Mock image processing (slow)
jest.mock('sharp');

// Mock email sending (network)
jest.mock('nodemailer');

// Mock external APIs
jest.mock('axios');
```

---

## 🐛 Debugging Tests

### VSCode Debugging

1. Add breakpoint in test
2. Run debug configuration
3. Step through code

```json
// .vscode/launch.json
{
  "type": "node",
  "request": "launch",
  "name": "Jest Debug Current File",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["${fileBasenameNoExtension}", "--config=jest.config.ts", "--runInBand"],
  "console": "integratedTerminal"
}
```

### Console Logging

```typescript
it('debug test', () => {
  console.log('Debug:', value);
  expect(value).toBe(expected);
});
```

### Test Only Mode

```typescript
// Run only this test
it.only('should test this specific case', () => {
  // Test implementation
});

// Skip this test
it.skip('should skip this test', () => {
  // Skipped
});
```

---

## 📊 CI/CD Integration

### Pre-commit Hook

```json
// package.json
{
  "husky": {
    "hooks": {
      "pre-commit": "npm run test:unit"
    }
  }
}
```

### GitHub Actions

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run test:ci
      - uses: codecov/codecov-action@v3
```

---

## 🎓 Advanced Patterns

### Testing with Transactions

```typescript
describe('Transaction Tests', () => {
  it('should rollback on error', async () => {
    await expect(service.createUserWithStudentRecord(invalidData)).rejects.toThrow();

    // Verify nothing was created
    const user = await prisma.users.findUnique({
      where: { email: invalidData.email },
    });
    expect(user).toBeNull();
  });
});
```

### Testing Guards

```typescript
describe('RolesGuard', () => {
  it('should allow access for authorized role', async () => {
    const context = createMockExecutionContext({
      user: { roleId: adminRoleId },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
  });

  it('should deny access for unauthorized role', async () => {
    const context = createMockExecutionContext({
      user: { roleId: studentRoleId },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(false);
  });
});
```

### Testing Interceptors

```typescript
describe('LoggingInterceptor', () => {
  it('should log request and response', async () => {
    const context = createMockExecutionContext();
    const next = createMockCallHandler();

    await interceptor.intercept(context, next);

    expect(logger.log).toHaveBeenCalledWith(expect.stringContaining('Request:'));
  });
});
```

---

## 📚 Resources

- [Jest Documentation](https://jestjs.io/)
- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
- [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)
- [Test Driven Development](https://www.amazon.com/Test-Driven-Development-Kent-Beck/dp/0321146530)

---

## ✅ Checklist for New Features

- [ ] Write unit tests for all new services
- [ ] Write integration tests for module interactions
- [ ] Write E2E tests for user-facing features
- [ ] Ensure coverage doesn't drop below 50%
- [ ] Run all tests before committing
- [ ] Update test documentation if needed

---

**Remember: Good tests are an investment, not a cost!** 🚀
