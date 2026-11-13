# 📊 Advanced Logging System

## Overview

This NestJS application features a comprehensive, enterprise-grade logging system built with Winston that provides complete visibility into all system operations, requests, and performance metrics.

## 🚀 Features

### ✅ Complete Request/Response Logging

- **All HTTP requests** with query parameters, headers, and body
- **Response logging** with status codes and response times
- **Automatic sanitization** of sensitive data (passwords, tokens, etc.)

### ✅ Performance Monitoring

- **Response time tracking** for all endpoints
- **Database query performance** logging
- **Method-level performance** metrics

### ✅ Business Logic Logging

- **Business events** tracking (user actions, data changes)
- **Authentication events** logging
- **Error tracking** with full context

### ✅ Security & Privacy

- **Automatic data sanitization** (passwords, tokens, API keys)
- **Header sanitization** (authorization, cookies)
- **Recursive object cleaning** for nested data

## 📁 Log Files Structure

```
logs/
├── api-2025-11-12.log          # All API requests/responses
├── performance-2025-11-12.log  # Performance metrics
├── combined-2025-11-12.log     # General logs (info, warn, error)
├── error-2025-11-12.log        # Error logs only
├── debug-2025-11-12.log        # Debug logs (development only)
├── exceptions-2025-11-12.log   # Uncaught exceptions
└── rejections-2025-11-12.log   # Unhandled promise rejections
```

## 🔧 Configuration

### Environment Variables

```bash
# Logging Configuration
LOG_LEVEL=info          # debug, info, warn, error
LOG_DIR=logs           # Log files directory
NODE_ENV=production    # Affects console logging
```

## 📊 Log Types & Examples

### HTTP Request Logging

```json
{
  "timestamp": "2025-11-12T10:30:45.123Z",
  "level": "debug",
  "message": "HTTP Request",
  "context": "HTTP",
  "method": "GET",
  "url": "/api/v1/subjects?page=1&limit=10",
  "query": { "page": "1", "limit": "10", "includeDeleted": "false" },
  "headers": {
    "content-type": "application/json",
    "authorization": "[REDACTED]"
  },
  "ip": "192.168.1.100",
  "userAgent": "Mozilla/5.0..."
}
```

### API Response Logging

```json
{
  "timestamp": "2025-11-12T10:30:45.145Z",
  "level": "debug",
  "message": "API Response",
  "context": "API",
  "method": "GET",
  "url": "/api/v1/subjects?page=1&limit=10",
  "statusCode": 200,
  "responseTime": "22ms"
}
```

### Performance Logging

```json
{
  "timestamp": "2025-11-12T10:30:45.145Z",
  "level": "info",
  "message": "Performance Metric",
  "context": "Performance",
  "operation": "SubjectsController.findAll",
  "duration": "22ms",
  "method": "GET",
  "url": "/api/v1/subjects?page=1&limit=10",
  "statusCode": 200
}
```

### Business Event Logging

```json
{
  "timestamp": "2025-11-12T10:30:45.200Z",
  "level": "info",
  "message": "Business Event: subject_created",
  "context": "Business",
  "subjectId": "123e4567-e89b-12d3-a456-426614174000",
  "schoolId": "456e7890-e89b-12d3-a456-426614174001",
  "subjectCode": "MATH101",
  "subjectName": "Mathematics"
}
```

## 🛠️ Usage in Code

### Using Logger in Services

```typescript
import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../logger/logger.service';

@Injectable()
export class ExampleService {
  constructor(private readonly logger: AppLoggerService) {
    this.logger.setContext('ExampleService');
  }

  async createItem(data: any) {
    try {
      // Business logic
      const result = await this.doSomething(data);

      // Log successful business event
      this.logger.business('item_created', {
        itemId: result.id,
        userId: data.userId,
      });

      return result;
    } catch (error) {
      // Log error with context
      this.logger.error(`Failed to create item: ${error.message}`, error.stack);
      throw error;
    }
  }
}
```

### Performance Logging

```typescript
async getData() {
  const startTime = Date.now();

  try {
    const result = await this.databaseQuery();
    const duration = Date.now() - startTime;

    // Manual performance logging
    this.logger.performance('database_query', duration, {
      query: 'SELECT * FROM items',
      resultCount: result.length
    });

    return result;
  } catch (error) {
    this.logger.error('Database query failed', error.stack);
    throw error;
  }
}
```

### API Logging

```typescript
async callExternalAPI(endpoint: string, data: any) {
  const startTime = Date.now();

  try {
    // Log outgoing API request
    this.logger.apiRequest('POST', endpoint, {}, data);

    const response = await this.httpService.post(endpoint, data);
    const duration = Date.now() - startTime;

    // Log API response
    this.logger.apiResponse('POST', endpoint, response.status, duration);

    return response.data;
  } catch (error) {
    this.logger.error(`External API call failed: ${endpoint}`, error.stack);
    throw error;
  }
}
```

## 🔒 Security Features

### Data Sanitization

- **Passwords**: Automatically replaced with `[REDACTED]`
- **Tokens**: API keys, JWT tokens, auth tokens
- **Headers**: Authorization, cookies, API keys
- **Recursive**: Cleans nested objects and arrays

### Sensitive Fields Detected:

```
Passwords: password, passwd, pwd
Tokens: token, apikey, secret, key
Auth: authorization, bearer, jwt
Cookies: cookie, sessionid
```

## 📈 Monitoring & Analytics

### Log Analysis Commands

```bash
# Count requests by endpoint
grep "HTTP Request" logs/api-*.log | grep -o '"url":"[^"]*"' | sort | uniq -c | sort -nr

# Find slow requests (>500ms)
grep "responseTime" logs/api-*.log | grep -E '"responseTime":"[5-9][0-9][0-9]ms"\|"[1-9][0-9][0-9][0-9]ms"'

# Count errors by endpoint
grep "statusCode":[4-5] logs/api-*.log | grep -o '"url":"[^"]*"' | sort | uniq -c | sort -nr

# Monitor business events
grep "Business Event" logs/combined-*.log | jq '.message' | sort | uniq -c
```

## 🚨 Alerting & Monitoring

### Recommended Alerts:

1. **High Response Times**: >1000ms for API endpoints
2. **High Error Rates**: >5% error rate per endpoint
3. **Security Events**: Failed authentication attempts
4. **Business Anomalies**: Unusual patterns in business events

### Integration with Monitoring Tools:

- **ELK Stack**: Elasticsearch, Logstash, Kibana
- **Grafana + Loki**: For log aggregation and visualization
- **Prometheus**: For metrics collection
- **DataDog/New Relic**: Enterprise monitoring

## 🧪 Testing

### Unit Tests for Logging

```typescript
describe('AppLoggerService', () => {
  let logger: AppLoggerService;

  beforeEach(() => {
    logger = new AppLoggerService();
  });

  it('should sanitize sensitive data', () => {
    const data = { password: 'secret', token: 'abc123', name: 'John' };
    const sanitized = (logger as any).sanitizeData(data);

    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.token).toBe('[REDACTED]');
    expect(sanitized.name).toBe('John');
  });
});
```

## 📚 Best Practices

### 1. Consistent Context Setting

```typescript
constructor(private readonly logger: AppLoggerService) {
  this.logger.setContext('ServiceName');
}
```

### 2. Structured Logging

```typescript
// Good: Structured data
this.logger.business('user_login', { userId, ip, userAgent });

// Bad: String concatenation
this.logger.info(`User ${userId} logged in from ${ip}`);
```

### 3. Appropriate Log Levels

- **DEBUG**: Detailed debugging info
- **INFO**: General information, business events
- **WARN**: Warning conditions
- **ERROR**: Error conditions

### 4. Performance Considerations

- Avoid logging large objects in production
- Use sampling for high-volume logs
- Consider async logging for better performance

### 5. Security First

- Always sanitize sensitive data
- Never log passwords or tokens
- Use proper log rotation to prevent disk space issues

## 🔧 Maintenance

### Log Rotation

- Files rotate daily
- Automatic compression (gzip)
- Configurable retention periods
- Automatic cleanup of old logs

### Log Analysis

- Use tools like `jq` for JSON log parsing
- Create dashboards for key metrics
- Set up alerts for critical events
- Regular log review for security incidents

---

This logging system provides enterprise-grade observability for your NestJS application, ensuring you have complete visibility into all system operations while maintaining security and performance standards. 🎯
