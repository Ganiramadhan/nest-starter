import { assertAcceptablePassword } from './password';
import { User } from './user';
import { InvalidUserError } from './user.errors';

describe('User', () => {
  const now = new Date('2030-01-01T00:00:00.000Z');
  const create = (email = 'ada@example.com', name = 'Ada') =>
    User.create({
      id: 'user-1',
      email,
      name,
      passwordHash: 'hash',
      role: 'user',
      now,
    });

  it('normalizes the email and name', () => {
    expect(create('  Ada@Example.COM ', ' Ada ').toSnapshot()).toMatchObject({
      email: 'ada@example.com',
      name: 'Ada',
      isActive: true,
      tokenVersion: 0,
    });
  });

  it.each([
    '',
    'ada',
    'ada@host',
    'a b@example.com',
    `${'a'.repeat(250)}@x.io`,
  ])('rejects the email %j', (email) => {
    expect(() => create(email)).toThrow(InvalidUserError);
  });

  it('rejects a blank name', () => {
    expect(() => create('ada@example.com', '  ')).toThrow(InvalidUserError);
  });

  it('keeps tokens valid when only profile fields change', () => {
    expect(create().update({ name: 'Grace' }, now).tokenVersion).toBe(0);
    expect(create().update({ role: 'user' }, now).tokenVersion).toBe(0);
  });

  it.each([{ role: 'admin' as const }, { isActive: false }])(
    'invalidates tokens when access changes: %j',
    (changes) => {
      expect(create().update(changes, now).tokenVersion).toBe(1);
    },
  );

  it('invalidates tokens when the password changes', () => {
    expect(create().withPasswordHash('other', now).tokenVersion).toBe(1);
  });

  it.each(['short', 'x'.repeat(129)])('rejects the password %j', (password) => {
    expect(() => assertAcceptablePassword(password)).toThrow(InvalidUserError);
  });
});
