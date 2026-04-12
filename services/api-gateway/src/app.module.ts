import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { IntrospectAndCompose, RemoteGraphQLDataSource } from '@apollo/gateway';
import { AuthGuardModule } from './auth/auth-guard.module';
import { RateLimitingModule } from './rate-limiting/rate-limiting.module';
import { HealthModule } from './health/health.module';
import { complexityPlugin } from './complexity/complexity.plugin';
import { CorrelationIdMiddleware } from '@eventhub/shared-utils';
import { AuthMiddleware } from './auth/auth.middleware';

class AuthenticatedDataSource extends RemoteGraphQLDataSource {
  override willSendRequest({
    request,
    context,
  }: {
    request: any;
    context: any;
  }) {
    if (context?.req?.headers) {
      const headers = context.req.headers;
      if (headers['authorization']) {
        request.http.headers.set('authorization', headers['authorization']);
      }
      if (headers['x-api-key']) {
        request.http.headers.set('x-api-key', headers['x-api-key']);
      }
      if (headers['x-correlation-id']) {
        request.http.headers.set('x-correlation-id', headers['x-correlation-id']);
      }
    }
    // Forward authenticated user info to subgraphs
    if (context?.req?.user) {
      const user = context.req.user;
      if (user.userId) {
        request.http.headers.set('x-user-id', user.userId);
      }
      if (user.role) {
        request.http.headers.set('x-user-role', user.role);
      }
      if (user.scopes) {
        request.http.headers.set('x-user-scopes', JSON.stringify(user.scopes));
      }
    }
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      server: {
        context: async ({ req }: { req: any }) => ({ req }),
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
        buildService({ url }) {
          return new AuthenticatedDataSource({ url });
        },
      },
    }),
    AuthGuardModule,
    RateLimitingModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware, AuthMiddleware).forRoutes('*');
  }
}
