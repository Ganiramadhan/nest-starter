import { InvalidItemError } from './item.errors';

export const ITEM_NAME_MAX_LENGTH = 120;
export const ITEM_DESCRIPTION_MAX_LENGTH = 1_000;

export interface ItemSnapshot {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ItemChanges {
  name?: string;
  description?: string;
}

function checkText(field: string, value: string, maxLength: number): string {
  const text = value.trim();
  if (text.length > maxLength) {
    throw new InvalidItemError(
      `${field} must be at most ${maxLength} characters`,
    );
  }
  // PostgreSQL cannot store this character.
  if (text.includes('\u0000')) {
    throw new InvalidItemError(`${field} must not contain null characters`);
  }
  return text;
}

function checkName(value: string): string {
  const name = checkText('name', value, ITEM_NAME_MAX_LENGTH);
  if (name === '') throw new InvalidItemError('name must not be blank');
  return name;
}

function checkDescription(value: string): string {
  return checkText('description', value, ITEM_DESCRIPTION_MAX_LENGTH);
}

/** Immutable: every instance satisfies the business rules. */
export class Item {
  private constructor(private readonly state: Readonly<ItemSnapshot>) {}

  static create(input: {
    id: string;
    name: string;
    description?: string;
    now: Date;
  }): Item {
    return new Item({
      id: input.id,
      name: checkName(input.name),
      description: checkDescription(input.description ?? ''),
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  /** Rebuilds an item that was validated before it was stored. */
  static restore(snapshot: ItemSnapshot): Item {
    return new Item({ ...snapshot });
  }

  update(changes: ItemChanges, now: Date): Item {
    return new Item({
      ...this.state,
      name: changes.name === undefined ? this.name : checkName(changes.name),
      description:
        changes.description === undefined
          ? this.description
          : checkDescription(changes.description),
      updatedAt: now,
    });
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get description(): string {
    return this.state.description;
  }

  get createdAt(): Date {
    return this.state.createdAt;
  }

  get updatedAt(): Date {
    return this.state.updatedAt;
  }

  toSnapshot(): ItemSnapshot {
    return { ...this.state };
  }
}
