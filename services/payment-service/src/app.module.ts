import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { PaymentsModule } from './payments/payments.module';
import { AttendancePaymentExtension } from './payments/models/attendance-extension.model';
import { PrismaModule } from './prisma/prisma.module';
import { NatsModule } from './nats/nats.module';
import { GrpcClientModule } from './grpc/grpc-client.module';
import { HealthModule } from './health/health.module';
import { CorrelationIdMiddleware, UserContextMiddleware } from '@eventhub/shared-utils';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: process.env.NODE_ENV !== 'production',
      buildSchemaOptions: {
        orphanedTypes: [AttendancePaymentExtension],
      },
    }),
    PrismaModule,
    NatsModule,
    GrpcClientModule,
    PaymentsModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware, UserContextMiddleware).forRoutes('*');
  }
}
