import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNumber, IsString, validateSync, IsOptional } from 'class-validator';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
  Provision = 'provision',
}

class EnvironmentVariables {
  @IsEnum(Environment)
  @IsOptional()
  NODE_ENV: Environment = Environment.Development;

  @IsNumber()
  PORT: number = 3000;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  REDIS_HOST: string;

  @IsNumber()
  REDIS_PORT: number = 6379;

  @IsString()
  @IsOptional()
  REDIS_PASSWORD?: string;

  @IsString()
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRATION_TIME: string;

  @IsString()
  JWT_REFRESH_SECRET: string;

  @IsString()
  JWT_REFRESH_EXPIRATION_TIME: string;

  @IsString()
  RABBITMQ_URL: string;
}

export function validate(config: Record<string, unknown>) {
  const convertedConfig = { ...config };
  if (convertedConfig.PORT) {
    convertedConfig.PORT = Number(convertedConfig.PORT);
  }
  if (convertedConfig.REDIS_PORT) {
    convertedConfig.REDIS_PORT = Number(convertedConfig.REDIS_PORT);
  }

  const validatedConfig = plainToInstance(
    EnvironmentVariables,
    convertedConfig,
    { enableImplicitConversion: true },
  );
  
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    const errorMsg = errors.map(err => {
      const constraints = err.constraints ? Object.values(err.constraints).join(', ') : 'unknown validation issue';
      return `[${err.property}]: ${constraints}`;
    }).join('\n');
    throw new Error(`Environment validation failed:\n${errorMsg}`);
  }
  return validatedConfig;
}
