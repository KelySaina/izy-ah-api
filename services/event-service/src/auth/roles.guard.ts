import { Injectable, CanActivate, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export const SCOPES_KEY = 'scopes';
export const Scopes = (...scopes: string[]) => SetMetadata(SCOPES_KEY, scopes);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requiredScopes = this.reflector.getAllAndOverride<string[]>(SCOPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no roles/scopes specified, allow
    if (!requiredRoles && !requiredScopes) return true;

    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext();
    const user = req?.user;

    // In development without auth, allow
    if (!user && process.env.NODE_ENV === 'development') return true;
    if (!user) return false;

    // Check roles
    if (requiredRoles && user.role) {
      if (requiredRoles.includes(user.role)) return true;
    }

    // Check API key scopes
    if (requiredScopes && user.scopes) {
      if (requiredScopes.some((s: string) => user.scopes.includes(s))) return true;
    }

    return false;
  }
}
