import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { WinstonLogger } from '../../infrastructure/logging/winston.logger';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new WinstonLogger();

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: string[] = [];

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resBody = exception.getResponse();

      if (typeof resBody === 'string') {
        message = resBody;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const obj = resBody as Record<string, any>;
        if (Array.isArray(obj.message)) {
          errors = obj.message;
          message = 'Validation failed';
        } else {
          message = obj.message || exception.message;
        }
      } else {
        message = exception.message;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Log the error using our Winston logger
    this.logger.error(
      `Request failed with status ${status}: ${message}`,
      exception instanceof Error ? exception.stack : undefined,
      'HttpExceptionFilter',
    );

    response.status(status).json({
      success: false,
      message,
      errors,
    });
  }
}
