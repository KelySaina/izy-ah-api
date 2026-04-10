import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

@Injectable()
export class AuthGuard implements CanActivate {
  private authClient: any;

  constructor() {
    this.initGrpcClient();
  }

  private initGrpcClient() {
    try {
      const protoPath = join(__dirname, '../../../../protos/auth.proto');
      const packageDefinition = protoLoader.loadSync(protoPath, {
        keepCase: false,
        longs: String,
        enums: String,
        defaults: true,
        oneofs: true,
      });
      const proto = grpc.loadPackageDefinition(packageDefinition) as any;
      const url = process.env.AUTH_GRPC_URL || 'localhost:50051';
      this.authClient = new proto.auth.AuthService(
        url,
        grpc.credentials.createInsecure(),
      );
    } catch {
      console.warn('gRPC auth client not initialized — running without auth verification');
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext();

    // Allow introspection and health queries without auth
    const operationName = req?.body?.operationName;
    if (operationName === 'IntrospectionQuery') return true;

    // Check for public mutations (register, login)
    const query = req?.body?.query || '';
    if (query.includes('register') || query.includes('login') || query.includes('refreshToken')) {
      return true;
    }

    const authHeader = req?.headers?.authorization;
    const apiKey = req?.headers?.['x-api-key'];

    if (authHeader?.startsWith('Bearer ') && this.authClient) {
      const token = authHeader.substring(7);
      const result = await this.verifyToken(token);
      if (result.valid) {
        req.user = { userId: result.userId, role: result.role };
        return true;
      }
    }

    if (apiKey && this.authClient) {
      const result = await this.verifyApiKey(apiKey);
      if (result.valid) {
        req.user = { userId: result.userId, scopes: result.scopes };
        return true;
      }
    }

    // If no auth client, allow requests in development
    if (!this.authClient && process.env.NODE_ENV === 'development') {
      return true;
    }

    throw new UnauthorizedException('Authentication required');
  }

  private verifyToken(token: string): Promise<{ valid: boolean; userId: string; role: string }> {
    return new Promise((resolve, reject) => {
      this.authClient.VerifyToken({ token }, (err: any, response: any) => {
        if (err) resolve({ valid: false, userId: '', role: '' });
        else resolve(response);
      });
    });
  }

  private verifyApiKey(apiKey: string): Promise<{ valid: boolean; userId: string; scopes: string[] }> {
    return new Promise((resolve, reject) => {
      this.authClient.VerifyApiKey({ api_key: apiKey }, (err: any, response: any) => {
        if (err) resolve({ valid: false, userId: '', scopes: [] });
        else resolve(response);
      });
    });
  }
}
