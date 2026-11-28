import { jest } from '@jest/globals';
import {
  InvalidItemError,
  ItemNameTakenError,
  ItemNotFoundError,
} from '../../domain/item.errors';
import {
  InMemoryItemCache,
  InMemoryItemRepository,
} from '../testing/in-memory-item.ports';
import { CreateItemUseCase } from './create-item.use-case';
import { DeleteItemUseCase } from './delete-item.use-case';
import { GetItemUseCase } from './get-item.use-case';
import { ListItemsUseCase } from './list-items.use-case';
import { UpdateItemUseCase } from './update-item.use-case';

describe('item use cases', () => {
  let items: InMemoryItemRepository;
  let cache: InMemoryItemCache;
  let now: Date;
  let sequence: number;

  const clock = { now: () => now };
  const ids = { generate: () => `item-${(sequence += 1)}` };

  const create = (name: string) =>
    new CreateItemUseCase(items, clock, ids).execute({ name });
  const get = (id: string) => new GetItemUseCase(items, cache).execute(id);
  const update = (id: string, changes: { name?: string }) =>
    new UpdateItemUseCase(items, cache, clock).execute(id, changes);
  const remove = (id: string) =>
    new DeleteItemUseCase(items, cache).execute(id);

  beforeEach(() => {
    items = new InMemoryItemRepository();
    cache = new InMemoryItemCache();
    now = new Date('2030-01-01T00:00:00.000Z');
    sequence = 0;
  });

  describe('create', () => {
    it('stores a new item using the clock and ID generator', async () => {
      const item = await create('Lamp');

      expect(item).toMatchObject({ id: 'item-1', createdAt: now });
      expect(items.rows.get('item-1')).toBe(item);
    });

    it('rejects a name that is already taken, ignoring whitespace', async () => {
      await create('Lamp');

      await expect(create(' Lamp ')).rejects.toThrow(ItemNameTakenError);
      expect(items.rows.size).toBe(1);
    });

    it('passes on a conflict detected only by the repository', async () => {
      await create('Lamp');
      // Simulates a concurrent request that passed the check first.
      jest.spyOn(items, 'findByName').mockResolvedValue(undefined);

      await expect(create('Lamp')).rejects.toThrow(ItemNameTakenError);
    });

    it('rejects a blank name', async () => {
      await expect(create('  ')).rejects.toThrow(InvalidItemError);
    });
  });

  describe('get', () => {
    it('fills the cache and then reads from it', async () => {
      await create('Lamp');
      const findById = jest.spyOn(items, 'findById');

      await get('item-1');
      await get('item-1');

      expect(findById).toHaveBeenCalledTimes(1);
    });

    it('fails for an unknown item', async () => {
      await expect(get('missing')).rejects.toThrow(ItemNotFoundError);
    });
  });

  describe('list', () => {
    it('returns one page with the total', async () => {
      await create('A');
      await create('B');
      await create('C');

      const page = await new ListItemsUseCase(items).execute({
        limit: 2,
        offset: 2,
      });

      expect(page).toMatchObject({ total: 3, limit: 2, offset: 2 });
      expect(page.items.map((item) => item.name)).toEqual(['A']);
    });
  });

  describe('update', () => {
    it('changes the item and drops the cached copy', async () => {
      await create('Lamp');
      await get('item-1');
      now = new Date('2030-01-02T00:00:00.000Z');

      await update('item-1', { name: 'Desk lamp' });

      expect(cache.entries.size).toBe(0);
      await expect(get('item-1')).resolves.toMatchObject({
        name: 'Desk lamp',
        updatedAt: now,
      });
    });

    it('allows keeping the same name', async () => {
      await create('Lamp');

      await expect(update('item-1', { name: 'Lamp' })).resolves.toBeDefined();
    });

    it('rejects the name of another item', async () => {
      await create('Lamp');
      await create('Chair');

      await expect(update('item-2', { name: 'Lamp' })).rejects.toThrow(
        ItemNameTakenError,
      );
    });

    it('fails for an unknown item', async () => {
      await expect(update('missing', {})).rejects.toThrow(ItemNotFoundError);
    });

    it('fails when the item disappears before it is saved', async () => {
      await create('Lamp');
      jest.spyOn(items, 'update').mockResolvedValue(false);

      await expect(update('item-1', {})).rejects.toThrow(ItemNotFoundError);
    });
  });

  describe('delete', () => {
    it('removes the item and its cached copy', async () => {
      await create('Lamp');
      await get('item-1');

      await remove('item-1');

      await expect(get('item-1')).rejects.toThrow(ItemNotFoundError);
    });

    it('fails for an unknown item', async () => {
      await expect(remove('missing')).rejects.toThrow(ItemNotFoundError);
    });
  });
});
