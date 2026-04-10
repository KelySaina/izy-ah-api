import { initTracing } from '@eventhub/shared-utils/src/tracing';
initTracing('event-service');

import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { PinoLogger } from '@eventhub/shared-utils/src/logger';
import { formatMetrics } from '@eventhub/shared-utils/src/metrics';

async function bootstrap() {
  const logger = new PinoLogger();
  const app = await NestFactory.create(AppModule, { logger });

  // Security
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Validation
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // CORS
  app.enableCors({
    origin: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
    credentials: true,
  });

  // Prometheus metrics endpoint
  app.getHttpAdapter().get('/metrics', (_req: any, res: any) => {
    res.set('Content-Type', 'text/plain');
    res.send(formatMetrics());
  });

  const port = process.env.PORT || 4002;
  await app.listen(port);
  logger.log(`Event service running on port ${port}`);

  // gRPC microservice
  const grpcPort = process.env.GRPC_PORT || '50052';
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'event',
      protoPath: join(__dirname, '../../../protos/event.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });
  await app.startAllMicroservices();
  logger.log(`Event gRPC service running on port ${grpcPort}`);
}
bootstrap();
