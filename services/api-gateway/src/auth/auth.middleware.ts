import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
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
      console.warn('gRPC auth client not initialized in middleware');
    }
  }

  async use(req: Request, _res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    const apiKey = req.headers['x-api-key'] as string;

    if (authHeader?.startsWith('Bearer ') && this.authClient) {
      const token = authHeader.substring(7);
      try {
        const result = await this.verifyToken(token);
        if (result.valid) {
          (req as any).user = { userId: result.userId, role: result.role };
        }
      } catch {
        // Token verification failed, continue without user context
      }
    } else if (apiKey && this.authClient) {
      try {
        const result = await this.verifyApiKey(apiKey);
        if (result.valid) {
          (req as any).user = { userId: result.userId, scopes: result.scopes };
        }
      } catch {
        // API key verification failed, continue without user context
      }
    }

    next();
  }

  private verifyToken(token: string): Promise<{ valid: boolean; userId: string; role: string }> {
    return new Promise((resolve) => {
      this.authClient.VerifyToken({ token }, (err: any, response: any) => {
        if (err) resolve({ valid: false, userId: '', role: '' });
        else resolve(response);
      });
    });
  }

  private verifyApiKey(apiKey: string): Promise<{ valid: boolean; userId: string; scopes: string[] }> {
    return new Promise((resolve) => {
      this.authClient.VerifyApiKey({ api_key: apiKey }, (err: any, response: any) => {
        if (err) resolve({ valid: false, userId: '', scopes: [] });
        else resolve(response);
      });
    });
  }
}
