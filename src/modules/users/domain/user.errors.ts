import { DomainError } from '../../../shared/kernel/domain-error';

export class InvalidUserError extends DomainError {
  readonly kind = 'invalid';
}

export class WrongCurrentPasswordError extends DomainError {
  // Not `unauthorized`: the caller's session is still valid.
  readonly kind = 'invalid';

  constructor() {
    super('Current password is incorrect');
  }
}

export class AdministratorRequiredError extends DomainError {
  readonly kind = 'forbidden';

  constructor() {
    super('Only an active administrator can do this');
  }
}

export class UserNotFoundError extends DomainError {
  readonly kind = 'not_found';

  constructor() {
    super('User not found');
  }
}

export class EmailTakenError extends DomainError {
  readonly kind = 'conflict';

  constructor() {
    super('A user with this email already exists');
  }
}

export class UserChangedError extends DomainError {
  readonly kind = 'conflict';

  constructor() {
    super('The user was changed by another request, try again');
  }
}

export class SelfAdministrationError extends DomainError {
  readonly kind = 'forbidden';

  constructor() {
    super('You cannot delete, deactivate, or change the role of yourself');
  }
}
