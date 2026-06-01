import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Request } from 'express';
import { WinstonLogger } from '../../infrastructure/logging/winston.logger';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new WinstonLogger();

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const method = request.method;
    const url = request.url;
    const startTime = Date.now();

    // Redact password fields in logs for security compliance
    const bodyCopy = { ...request.body };
    if (bodyCopy.password) {
      bodyCopy.password = '********';
    }

    this.logger.log(
      `Incoming Request: ${method} ${url} - Query: ${JSON.stringify(request.query)} - Body: ${JSON.stringify(bodyCopy)}`,
      'LoggingInterceptor',
    );

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        this.logger.log(
          `Outgoing Response: ${method} ${url} completed in ${duration}ms`,
          'LoggingInterceptor',
        );
      }),
      map((data) => {
        if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
          return data;
        }
        return {
          success: true,
          data: data !== undefined ? data : null,
        };
      }),
    );
  }
}
