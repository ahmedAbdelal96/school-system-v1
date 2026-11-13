# GitHub Actions Workflows

This directory contains automated CI/CD workflows for the School Management System.

## 📋 Available Workflows

### 1. Tests Workflow (`test.yml`)

Runs on every push and pull request to `main` and `develop` branches.

**Jobs:**

#### Test Job

- **Services**: PostgreSQL 15, Redis 7
- **Steps**:
  1. Checkout code
  2. Setup Node.js 20.x
  3. Install dependencies
  4. Generate Prisma Client
  5. Run database migrations
  6. Run ESLint
  7. Run unit tests
  8. Run integration tests
  9. Run E2E tests
  10. Generate coverage report
  11. Upload coverage to Codecov
  12. Upload artifacts

#### Build Job

- **Depends on**: Test job
- **Steps**:
  1. Build the project
  2. Verify dist output

#### Security Job

- **Steps**:
  1. Run npm audit
  2. Run Snyk security scan (optional)

## 🔐 Required Secrets

Add these secrets in GitHub repository settings (Settings > Secrets > Actions):

```
SNYK_TOKEN         # Optional: For Snyk security scanning
CODECOV_TOKEN      # Optional: For Codecov integration
```

## 📊 Status Badges

Add these badges to your README.md:

```markdown
![Tests](https://github.com/YOUR_USERNAME/YOUR_REPO/actions/workflows/test.yml/badge.svg)
[![codecov](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO/branch/main/graph/badge.svg)](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO)
```

## 🚀 Workflow Triggers

### Automatic Triggers

- Push to `main` branch
- Push to `develop` branch
- Pull requests to `main` branch
- Pull requests to `develop` branch

### Manual Trigger

You can also trigger workflows manually from GitHub Actions tab.

## 📈 Coverage Reports

Coverage reports are:

1. Uploaded to Codecov
2. Stored as artifacts (accessible for 30 days)
3. Displayed in PR comments (if configured)

## ⚙️ Customization

### Change Node.js Version

```yaml
strategy:
  matrix:
    node-version: [18.x, 20.x] # Test multiple versions
```

### Change Coverage Threshold

```yaml
- name: Check coverage thresholds
  run: |
    npm run test:cov -- --coverageThreshold='{"global":{"branches":70,"functions":70,"lines":70,"statements":70}}'
```

### Add More Services

```yaml
services:
  postgres:
    # ... existing config

  mongodb:
    image: mongo:7
    ports:
      - 27017:27017
```

## 🐛 Troubleshooting

### Tests Failing in CI but Passing Locally

1. Check environment variables
2. Verify database connection
3. Check Node.js version
4. Review logs in Actions tab

### Database Connection Issues

Ensure `DATABASE_URL` in workflow matches the service configuration:

```yaml
DATABASE_URL: postgresql://postgres:postgres@localhost:5432/smart_school_system_test
```

### Coverage Upload Failing

1. Check CODECOV_TOKEN is set
2. Verify lcov.info exists
3. Check Codecov configuration

## 📚 Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [PostgreSQL Service](https://docs.github.com/en/actions/using-containerized-services/creating-postgresql-service-containers)
- [Codecov Action](https://github.com/codecov/codecov-action)
- [Snyk Action](https://github.com/snyk/actions)

## ✅ Pre-commit Checks

To ensure your code passes CI before pushing:

```bash
# Run all tests
npm run test:all

# Check lint
npm run lint

# Build project
npm run build
```

## 🔄 Future Enhancements

- [ ] Add deploy workflow
- [ ] Add Docker build workflow
- [ ] Add changelog generation
- [ ] Add release automation
- [ ] Add performance testing
- [ ] Add scheduled security scans
