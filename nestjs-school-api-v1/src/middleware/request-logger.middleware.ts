import { Request, Response, NextFunction } from 'express';
import { AppLoggerService } from '../logger/logger.service';

/**
 * Request Logger Middleware Function
 * Logs all incoming HTTP requests with their query parameters
 */
export function createRequestLoggerMiddleware(logger: AppLoggerService) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { method, originalUrl, query } = req;
    const queryStr =
      Object.keys(query).length > 0 ? `?${new URLSearchParams(query as any).toString()}` : '';

    // Log simple request
    logger.debug(`REQ: ${method} ${originalUrl}${queryStr}`);

    // Capture response details
    const startTime = Date.now();
    const originalSend = res.send;

    res.send = function (body) {
      const responseTime = Date.now() - startTime;
      const statusIcon =
        res.statusCode >= 200 && res.statusCode < 300
          ? '[OK]'
          : res.statusCode >= 300 && res.statusCode < 400
            ? '[REDIRECT]'
            : res.statusCode >= 400 && res.statusCode < 500
              ? '[CLIENT_ERR]'
              : '[SERVER_ERR]';

      // Log simple response
      logger.debug(`RES: ${method} ${originalUrl} [${res.statusCode}] (${responseTime}ms)`);

      // Call original send
      return originalSend.call(this, body);
    };

    next();
  };
}

/**
 * Sanitize request body to remove sensitive information
 */
function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') {
    return body;
  }

  const sensitiveFields = ['password', 'token', 'secret', 'key', 'authorization'];
  const sanitized = { ...body };

  // Remove sensitive fields
  sensitiveFields.forEach((field) => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });

  // Recursively sanitize nested objects
  Object.keys(sanitized).forEach((key) => {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeBody(sanitized[key]);
    }
  });

  return sanitized;
}
