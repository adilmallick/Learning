import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { WinstonLogger } from '../logging/winston.logger';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;
  private readonly logger = new WinstonLogger();

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('redis.host') || 'localhost';
    const port = this.configService.get<number>('redis.port') || 6379;
    const password = this.configService.get<string>('redis.password');

    this.client = new Redis({
      host,
      port,
      password,
      retryStrategy: (times) => {
        if (times > 3) {
          this.logger.warn('Redis connection failed permanently. Application continuing with fallback operations.', 'RedisService');
          return null; // stop retrying
        }
        return Math.min(times * 100, 2000);
      },
    });

    this.client.on('connect', () => {
      this.logger.log('Redis connected successfully', 'RedisService');
    });

    this.client.on('error', (err) => {
      this.logger.warn(`Redis connection error: ${err.message}`, 'RedisService');
    });
  }

  onModuleInit() {
    // Connect logic is started in constructor
  }

  async onModuleDestroy() {
    try {
      await this.client.quit();
    } catch (err) {
      this.client.disconnect();
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Redis GET error for key ${key}: ${errorMsg}`, undefined, 'RedisService');
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Redis SET error for key ${key}: ${errorMsg}`, undefined, 'RedisService');
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Redis DEL error for key ${key}: ${errorMsg}`, undefined, 'RedisService');
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Redis EXISTS error for key ${key}: ${errorMsg}`, undefined, 'RedisService');
      return false;
    }
  }

  async delByPattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(...keys);
        this.logger.log(`Invalidated cache pattern "${pattern}": deleted ${keys.length} keys`, 'RedisService');
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Redis delByPattern error for ${pattern}: ${errorMsg}`, undefined, 'RedisService');
    }
  }
}
