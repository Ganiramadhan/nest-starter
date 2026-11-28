import { ScryptPasswordHasher } from './scrypt-password-hasher';

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it('verifies only the original password', async () => {
    const hash = await hasher.hash('correct horse battery');

    await expect(hasher.verify('correct horse battery', hash)).resolves.toBe(
      true,
    );
    await expect(hasher.verify('correct horse', hash)).resolves.toBe(false);
    expect(hash).not.toContain('correct');
  });

  it('salts every hash', async () => {
    const [first, second] = await Promise.all([
      hasher.hash('same password'),
      hasher.hash('same password'),
    ]);

    expect(first).not.toBe(second);
  });

  it('rejects a value that is not one of its hashes', async () => {
    await expect(hasher.verify('anything', 'plain-text')).resolves.toBe(false);
  });
});
