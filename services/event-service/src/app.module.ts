import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { EventsModule } from './events/events.module';
import { RecurrenceModule } from './recurrence/recurrence.module';
import { UserExtension } from './events/models/user-extension.model';
import { GrpcModule } from './grpc/grpc.module';
import { PrismaModule } from './prisma/prisma.module';
import { NatsModule } from './nats/nats.module';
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
        orphanedTypes: [UserExtension],
      },
    }),
    PrismaModule,
    NatsModule,
    EventsModule,
    RecurrenceModule,
    GrpcModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware, UserContextMiddleware).forRoutes('*');
  }
}
