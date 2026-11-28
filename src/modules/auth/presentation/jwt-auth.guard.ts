import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AuthenticatedRequest,
  Public,
} from '../../../shared/http/auth.decorators';
import { AuthenticateUseCase } from '../application/use-cases/authenticate.use-case';
import { InvalidAccessTokenError } from '../domain/auth.errors';

/** Registered globally: a route is protected unless it is marked `Public`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticate: AuthenticateUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride(Public, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw new InvalidAccessTokenError();
    }

    request.principal = await this.authenticate.execute(token);
    return true;
  }
}
