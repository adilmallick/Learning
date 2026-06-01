import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import * as express from 'express';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { WinstonLogger } from '../../infrastructure/logging/winston.logger';

@Injectable()
export class HttpCacheInterceptor implements NestInterceptor {
  private readonly logger = new WinstonLogger();

  constructor(private readonly redisService: RedisService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<express.Request>();
    const { method, url, path } = request;

    // Only cache GET requests
    if (method === 'GET') {
      const cacheKey = `cache:${path}:${JSON.stringify(request.query)}`;
      const cachedResponse = await this.redisService.get(cacheKey);

      if (cachedResponse) {
        this.logger.log(`Cache hit for GET ${url}`, 'HttpCacheInterceptor');
        try {
          return of(JSON.parse(cachedResponse));
        } catch (e) {
          return next.handle();
        }
      }

      this.logger.log(`Cache miss for GET ${url}`, 'HttpCacheInterceptor');
      return next.handle().pipe(
        tap(async (response) => {
          if (response) {
            // Cache successful GET results for 60 seconds
            await this.redisService.set(cacheKey, JSON.stringify(response), 60);
          }
        }),
      );
    }

    // Invalidate caches when mutations occur
    if (['POST', 'PUT', 'DELETE'].includes(method)) {
      return next.handle().pipe(
        tap(async () => {
          const segments = path.split('/');
          if (segments.length >= 2) {
            const baseResource = segments[1];
            const pattern = `cache:/${baseResource}*`;
            await this.redisService.delByPattern(pattern);
            this.logger.log(`Cache invalidated for pattern "${pattern}" due to ${method} ${path}`, 'HttpCacheInterceptor');
          }
        }),
      );
    }

    return next.handle();
  }
}
