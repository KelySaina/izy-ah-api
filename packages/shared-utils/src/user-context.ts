import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Middleware that extracts user context from headers set by the API Gateway.
 * The gateway forwards authenticated user info as x-user-id, x-user-role, x-user-scopes headers.
 */
@Injectable()
export class UserContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    const userId = req.headers['x-user-id'] as string;
    const role = req.headers['x-user-role'] as string;
    const scopesHeader = req.headers['x-user-scopes'] as string;

    if (userId) {
      const user: any = { userId };
      if (role) user.role = role;
      if (scopesHeader) {
        try {
          user.scopes = JSON.parse(scopesHeader);
        } catch {
          user.scopes = [];
        }
      }
      (req as any).user = user;
    }

    next();
  }
}
