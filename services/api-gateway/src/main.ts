import { initTracing } from '@eventhub/shared-utils/src/tracing';
initTracing('api-gateway');

import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { PinoLogger } from '@eventhub/shared-utils/src/logger';
import { formatMetrics } from '@eventhub/shared-utils/src/metrics';

async function bootstrap() {
  const logger = new PinoLogger();
  const maxRetries = 10;
  const retryDelayMs = 5000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const app = await NestFactory.create(AppModule, { logger });

      app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false, crossOriginEmbedderPolicy: false }));

      const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(',');
      app.enableCors({ origin: allowedOrigins, credentials: true });

      app.getHttpAdapter().get('/metrics', (_req: any, res: any) => {
        res.set('Content-Type', 'text/plain');
        res.send(formatMetrics());
      });

      const port = process.env.GATEWAY_PORT || 4000;
      await app.listen(port);
      logger.log(`API Gateway running on port ${port}`);
      return;
    } catch (error: any) {
      logger.error(`Gateway startup attempt ${attempt}/${maxRetries} failed: ${error.message}`);
      if (attempt < maxRetries) {
        logger.log(`Retrying in ${retryDelayMs / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, retryDelayMs));
      } else {
        logger.error('Gateway failed to start after all retries');
        process.exit(1);
      }
    }
  }
}
bootstrap();
