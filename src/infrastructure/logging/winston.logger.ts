import { Injectable, LoggerService } from '@nestjs/common';
import * as winston from 'winston';
import { RequestContext } from '../../common/context/request-context';

@Injectable()
export class WinstonLogger implements LoggerService {
  private logger: winston.Logger;

  constructor() {
    const isProduction = process.env.NODE_ENV === 'production';

    this.logger = winston.createLogger({
      level: isProduction ? 'info' : 'debug',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
      defaultMeta: { service: 'task-management-platform' },
      transports: [
        new winston.transports.Console({
          format: isProduction
            ? winston.format.combine(
                winston.format.timestamp(),
                winston.format.json(),
              )
            : winston.format.combine(
                winston.format.timestamp(),
                winston.format.colorize(),
                winston.format.printf(({ timestamp, level, message, ...meta }) => {
                  const requestId = meta.requestId || RequestContext.getRequestId() || '-';
                  const service = meta.service || 'task-management-platform';
                  const traceStr = meta.trace ? `\nTrace: ${meta.trace}` : '';
                  return `[${timestamp}] [${level}] [req-id: ${requestId}] [${service}]: ${message}${traceStr}`;
                }),
              ),
        }),
      ],
    });
  }

  private getContextMetadata(meta?: Record<string, any>) {
    const requestId = RequestContext.getRequestId();
    const userId = RequestContext.getUserId();
    return {
      requestId,
      userId,
      ...meta,
    };
  }

  log(message: any, context?: string) {
    this.logger.info(message, this.getContextMetadata({ context }));
  }

  error(message: any, trace?: string, context?: string) {
    this.logger.error(message, this.getContextMetadata({ trace, context }));
  }

  warn(message: any, context?: string) {
    this.logger.warn(message, this.getContextMetadata({ context }));
  }

  debug(message: any, context?: string) {
    this.logger.debug(message, this.getContextMetadata({ context }));
  }

  verbose(message: any, context?: string) {
    this.logger.verbose(message, this.getContextMetadata({ context }));
  }
}
