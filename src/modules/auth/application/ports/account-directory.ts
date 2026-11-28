import type { Role } from '../../../../shared/kernel/role';

export interface Account {
  id: string;
  role: Role;
  isActive: boolean;
  tokenVersion: number;
}

export interface AccountDirectory {
  register(input: {
    email: string;
    name: string;
    password: string;
  }): Promise<Account>;
  /** Returns only active accounts. */
  verifyCredentials(
    email: string,
    password: string,
  ): Promise<Account | undefined>;
  findById(id: string): Promise<Account | undefined>;
  /** Like `findById`, but blocks deletion until the unit of work ends. */
  hold(id: string): Promise<Account | undefined>;
}

export const ACCOUNT_DIRECTORY = Symbol('ACCOUNT_DIRECTORY');
