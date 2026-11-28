import type { Role } from '../../../shared/kernel/role';
import { InvalidUserError } from './user.errors';

export const EMAIL_MAX_LENGTH = 254;
export const USER_NAME_MAX_LENGTH = 120;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface UserSnapshot {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  /** Tokens issued for an older version are no longer accepted. */
  tokenVersion: number;
  /** Detects concurrent changes when the user is saved. */
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserChanges {
  email?: string;
  name?: string;
  role?: Role;
  isActive?: boolean;
}

/** Emails are compared and stored in lowercase. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function checkEmail(value: string): string {
  const email = normalizeEmail(value);
  if (
    email.length > EMAIL_MAX_LENGTH ||
    email.includes('\u0000') ||
    !EMAIL_PATTERN.test(email)
  ) {
    throw new InvalidUserError('email must be a valid email address');
  }
  return email;
}

function checkName(value: string): string {
  const name = value.trim();
  if (name === '') throw new InvalidUserError('name must not be blank');
  if (name.length > USER_NAME_MAX_LENGTH) {
    throw new InvalidUserError(
      `name must be at most ${USER_NAME_MAX_LENGTH} characters`,
    );
  }
  if (name.includes('\u0000')) {
    throw new InvalidUserError('name must not contain null characters');
  }
  return name;
}

/** Immutable: every instance satisfies the business rules. */
export class User {
  private constructor(private readonly state: Readonly<UserSnapshot>) {}

  static create(input: {
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    role: Role;
    now: Date;
  }): User {
    return new User({
      id: input.id,
      email: checkEmail(input.email),
      name: checkName(input.name),
      passwordHash: input.passwordHash,
      role: input.role,
      isActive: true,
      tokenVersion: 0,
      revision: 0,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  /** Rebuilds a user that was validated before it was stored. */
  static restore(snapshot: UserSnapshot): User {
    return new User({ ...snapshot });
  }

  /** Changing access (role or active state) signs the user out everywhere. */
  update(changes: UserChanges, now: Date): User {
    const role = changes.role ?? this.role;
    const isActive = changes.isActive ?? this.isActive;
    const accessChanged = role !== this.role || isActive !== this.isActive;

    return new User({
      ...this.state,
      email:
        changes.email === undefined ? this.email : checkEmail(changes.email),
      name: changes.name === undefined ? this.name : checkName(changes.name),
      role,
      isActive,
      tokenVersion: this.tokenVersion + (accessChanged ? 1 : 0),
      updatedAt: now,
    });
  }

  /** Changing the password signs the user out everywhere. */
  withPasswordHash(passwordHash: string, now: Date): User {
    return new User({
      ...this.state,
      passwordHash,
      tokenVersion: this.tokenVersion + 1,
      updatedAt: now,
    });
  }

  get id() {
    return this.state.id;
  }
  get email() {
    return this.state.email;
  }
  get name() {
    return this.state.name;
  }
  get passwordHash() {
    return this.state.passwordHash;
  }
  get role() {
    return this.state.role;
  }
  get isActive() {
    return this.state.isActive;
  }
  get tokenVersion() {
    return this.state.tokenVersion;
  }
  get createdAt() {
    return this.state.createdAt;
  }
  get updatedAt() {
    return this.state.updatedAt;
  }

  toSnapshot(): UserSnapshot {
    return { ...this.state };
  }
}
