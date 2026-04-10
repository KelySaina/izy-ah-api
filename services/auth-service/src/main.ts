import { initTracing } from '@eventhub/shared-utils/src/tracing';
initTracing('auth-service');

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

  // gRPC microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'auth',
      protoPath: join(__dirname, '../../../protos/auth.proto'),
      url: `0.0.0.0:${process.env.GRPC_PORT || 50051}`,
    },
  });

  await app.startAllMicroservices();

  const port = process.env.PORT || 4001;
  await app.listen(port);
  logger.log(`Auth service running on port ${port}, gRPC on ${process.env.GRPC_PORT || 50051}`);
}
bootstrap();
