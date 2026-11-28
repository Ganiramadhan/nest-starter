import type { Role } from './role';

/** The authenticated caller of a request. */
export interface Principal {
  id: string;
  role: Role;
}
