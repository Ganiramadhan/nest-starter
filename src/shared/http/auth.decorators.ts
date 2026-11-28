import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Principal } from '../kernel/principal';
import type { Role } from '../kernel/role';

// Contracts between controllers and the authentication guards. Controllers use
// these without depending on the module that enforces them.

/** Skips authentication. Every other route requires a valid access token. */
export const Public = Reflector.createDecorator<true>({
  transform: () => true,
});

/** Restricts a route or controller to the listed roles. */
export const Roles = Reflector.createDecorator<Role[]>();

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  principal?: Principal;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Principal | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().principal,
);
