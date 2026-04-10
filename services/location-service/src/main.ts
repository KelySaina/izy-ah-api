import { initTracing } from '@eventhub/shared-utils/src/tracing';
initTracing('location-service');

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

  app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false, crossOriginEmbedderPolicy: false }));
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.enableCors({ origin: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(','), credentials: true });

  app.getHttpAdapter().get('/metrics', (_req: any, res: any) => {
    res.set('Content-Type', 'text/plain');
    res.send(formatMetrics());
  });

  const port = process.env.PORT || 4003;
  await app.listen(port);
  logger.log(`Location service running on port ${port}`);

  const grpcPort = process.env.GRPC_PORT || '50053';
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'location',
      protoPath: join(__dirname, '../../../protos/location.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });
  await app.startAllMicroservices();
  logger.log(`Location gRPC service running on port ${grpcPort}`);
}
bootstrap();
