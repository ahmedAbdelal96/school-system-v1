import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AppLoggerService } from '../logger/logger.service';

@Injectable()
export class BusinessLoggerInterceptor implements NestInterceptor {
  constructor(private readonly logger: AppLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const handler = context.getHandler();
    const controller = context.getClass();

    const methodName = `${controller.name}.${handler.name}`;

    return next.handle().pipe(
      tap((data) => {
        // Log successful operations only
        if (response.statusCode >= 200 && response.statusCode < 300) {
          this.logger.info(`SUCCESS: ${methodName} [${response.statusCode}]`);
        }
      }),
    );
  }
}
