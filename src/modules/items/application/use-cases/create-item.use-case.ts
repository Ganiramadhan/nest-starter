import type { Clock } from '../../../../shared/kernel/clock';
import type { IdGenerator } from '../../../../shared/kernel/id-generator';
import { Item } from '../../domain/item';
import { ItemNameTakenError } from '../../domain/item.errors';
import type { ItemRepository } from '../ports/item.repository';

export interface CreateItemInput {
  name: string;
  description?: string;
}

export class CreateItemUseCase {
  constructor(
    private readonly items: ItemRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: CreateItemInput): Promise<Item> {
    const item = Item.create({
      ...input,
      id: this.ids.generate(),
      now: this.clock.now(),
    });

    // Gives the common case a clear error. Concurrent requests can still pass
    // this check, so the repository enforces the rule as well.
    if (await this.items.findByName(item.name)) throw new ItemNameTakenError();

    await this.items.insert(item);
    return item;
  }
}
