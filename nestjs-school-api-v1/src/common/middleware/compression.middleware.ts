/**
 * Compression Middleware
 *
 * Enables gzip compression for HTTP responses
 * Reduces response size by 70-90%
 */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import compression from 'compression';

@Injectable()
export class CompressionMiddleware implements NestMiddleware {
  private compression = compression({
    // Compression level (0-9, 6 is default, 9 is maximum)
    level: 6,

    // Minimum size to compress (in bytes)
    threshold: 1024, // 1KB

    // Filter function to determine if response should be compressed
    filter: (req: Request, res: Response) => {
      // Don't compress if client doesn't accept encoding
      if (req.headers['x-no-compression']) {
        return false;
      }

      // Use compression's default filter
      return compression.filter(req, res);
    },
  });

  use(req: Request, res: Response, next: NextFunction) {
    this.compression(req, res, next);
  }
}
