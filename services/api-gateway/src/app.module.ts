import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { IntrospectAndCompose } from '@apollo/gateway';
import { AuthGuardModule } from './auth/auth-guard.module';
import { RateLimitingModule } from './rate-limiting/rate-limiting.module';
import { HealthModule } from './health/health.module';
import { complexityPlugin } from './complexity/complexity.plugin';
import { CorrelationIdMiddleware } from '@eventhub/shared-utils';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      server: {
        plugins: [
          complexityPlugin({ maxDepth: 10, maxComplexity: 1000 }),
        ],
      },
      gateway: {
        supergraphSdl: new IntrospectAndCompose({
          subgraphs: [
            { name: 'auth', url: process.env.AUTH_SERVICE_URL || 'http://localhost:4001/graphql' },
            { name: 'events', url: process.env.EVENT_SERVICE_URL || 'http://localhost:4002/graphql' },
            { name: 'locations', url: process.env.LOCATION_SERVICE_URL || 'http://localhost:4003/graphql' },
            { name: 'attendance', url: process.env.ATTENDANCE_SERVICE_URL || 'http://localhost:4004/graphql' },
            { name: 'notifications', url: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:4005/graphql' },
            { name: 'payments', url: process.env.PAYMENT_SERVICE_URL || 'http://localhost:4006/graphql' },
          ],
          pollIntervalInMs: 10000,
        }),
      },
    }),
    AuthGuardModule,
    RateLimitingModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
