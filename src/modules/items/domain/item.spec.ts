import { Item } from './item';
import { InvalidItemError } from './item.errors';

describe('Item', () => {
  const now = new Date('2030-01-01T00:00:00.000Z');
  const create = (name: string, description?: string) =>
    Item.create({ id: 'item-1', name, description, now });

  it('trims text and defaults the description', () => {
    expect(create('  Lamp  ').toSnapshot()).toEqual({
      id: 'item-1',
      name: 'Lamp',
      description: '',
      createdAt: now,
      updatedAt: now,
    });
  });

  it.each(['', '   ', 'x'.repeat(121), 'a\u0000b'])(
    'rejects the name %j',
    (name) => {
      expect(() => create(name)).toThrow(InvalidItemError);
    },
  );

  it('rejects a description that is too long', () => {
    expect(() => create('Lamp', 'x'.repeat(1_001))).toThrow(InvalidItemError);
  });

  it('returns an updated copy and leaves the original unchanged', () => {
    const original = create('Lamp', 'Old');
    const later = new Date('2030-01-02T00:00:00.000Z');

    const updated = original.update({ description: 'New' }, later);

    expect(updated.toSnapshot()).toMatchObject({
      name: 'Lamp',
      description: 'New',
      createdAt: now,
      updatedAt: later,
    });
    expect(original.description).toBe('Old');
  });

  it('validates changes with the same rules', () => {
    expect(() => create('Lamp').update({ name: ' ' }, now)).toThrow(
      InvalidItemError,
    );
  });
});
