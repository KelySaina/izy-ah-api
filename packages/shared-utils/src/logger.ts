import { LoggerService } from '@nestjs/common';
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport:
    process.env.NODE_ENV !== 'production'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export class PinoLogger implements LoggerService {
  private context?: string;

  setContext(context: string) {
    this.context = context;
  }

  log(message: string, ...optionalParams: any[]) {
    logger.info({ context: this.context, ...this.extractMeta(optionalParams) }, message);
  }

  error(message: string, ...optionalParams: any[]) {
    const trace = optionalParams[0];
    logger.error({ context: this.context, trace, ...this.extractMeta(optionalParams.slice(1)) }, message);
  }

  warn(message: string, ...optionalParams: any[]) {
    logger.warn({ context: this.context, ...this.extractMeta(optionalParams) }, message);
  }

  debug(message: string, ...optionalParams: any[]) {
    logger.debug({ context: this.context, ...this.extractMeta(optionalParams) }, message);
  }

  verbose(message: string, ...optionalParams: any[]) {
    logger.trace({ context: this.context, ...this.extractMeta(optionalParams) }, message);
  }

  private extractMeta(params: any[]): Record<string, any> {
    if (params.length === 1 && typeof params[0] === 'string') {
      return { context: params[0] };
    }
    return {};
  }
}

export { logger as pinoInstance };
