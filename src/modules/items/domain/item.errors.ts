import { DomainError } from '../../../shared/kernel/domain-error';

export class InvalidItemError extends DomainError {
  readonly kind = 'invalid';
}

export class ItemNotFoundError extends DomainError {
  readonly kind = 'not_found';

  constructor() {
    super('Item not found');
  }
}

export class ItemNameTakenError extends DomainError {
  readonly kind = 'conflict';

  constructor() {
    super('An item with this name already exists');
  }
}
