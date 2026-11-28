import { DomainError } from '../../../shared/kernel/domain-error';

export class InvalidCredentialsError extends DomainError {
  readonly kind = 'unauthorized';

  constructor() {
    // The same message for every cause, so accounts cannot be discovered.
    super('Invalid email or password');
  }
}

export class AccountUnavailableError extends DomainError {
  readonly kind = 'unauthorized';

  constructor() {
    super('This account is no longer available');
  }
}

export class InvalidAccessTokenError extends DomainError {
  readonly kind = 'unauthorized';

  constructor() {
    super('Missing or invalid access token');
  }
}

export class InvalidRefreshTokenError extends DomainError {
  readonly kind = 'unauthorized';

  constructor() {
    super('Invalid or expired refresh token');
  }
}
