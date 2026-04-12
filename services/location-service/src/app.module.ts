import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { LocationsModule } from './locations/locations.module';
import { EventLocationExtension } from './locations/models/event-extension.model';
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
        orphanedTypes: [EventLocationExtension],
      },
    }),
    PrismaModule,
    NatsModule,
    LocationsModule,
    GrpcModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware, UserContextMiddleware).forRoutes('*');
  }
}
