import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { WinstonLogger } from './infrastructure/logging/winston.logger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const logger = new WinstonLogger();
  
  const app = await NestFactory.create(AppModule, {
    logger,
    bufferLogs: true,
  });

  const configService = app.get(ConfigService);

  // Parse cookies for secure HTTP-only refresh tokens
  app.use(cookieParser());

  // Global DTO input schema validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global filter & interceptor hooks
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Enable CORS with credentials support (mandatory for cookie sharing)
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Swagger integration
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Task Management Platform API')
    .setDescription('Production-grade NestJS task management backend platform documentation')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = configService.get<number>('app.port') || 3000;
  
  await app.listen(port);
  logger.log(`Task Management Platform backend running on port ${port} in ${configService.get('app.env')} mode`, 'Bootstrap');
  logger.log(`Swagger documentation available at http://localhost:${port}/api/docs`, 'Bootstrap');
}
bootstrap();
