import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Principal } from '../kernel/principal';
import type { Role } from '../kernel/role';

export const Public = Reflector.createDecorator<true>({
  transform: () => true,
});

export const Roles = Reflector.createDecorator<Role[]>();

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  principal?: Principal;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Principal | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().principal,
);
