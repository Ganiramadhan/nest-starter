import { JwtService } from '@nestjs/jwt';
import { JwtAccessTokens } from './jwt-access-tokens';

describe('JwtAccessTokens', () => {
  const secret = 'test-secret-that-is-at-least-32-characters';
  const jwt = new JwtService({ secret });
  const tokens = new JwtAccessTokens(jwt, 60);
  const claims = { userId: 'user-1', tokenVersion: 2 };

  it('round-trips the claims', async () => {
    await expect(tokens.verify(await tokens.issue(claims))).resolves.toEqual(
      claims,
    );
  });

  it('rejects a token signed with another secret', async () => {
    const forged = new JwtAccessTokens(
      new JwtService({ secret: `${secret}-other` }),
      60,
    );

    await expect(
      tokens.verify(await forged.issue(claims)),
    ).resolves.toBeUndefined();
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync({
      sub: 'user-1',
      ver: 0,
      exp: Math.floor(Date.now() / 1000) - 1,
    });

    await expect(tokens.verify(expired)).resolves.toBeUndefined();
  });

  it('rejects an unsigned token', async () => {
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'none' })}.${encode({ sub: 'user-1', ver: 0 })}.`;

    await expect(tokens.verify(unsigned)).resolves.toBeUndefined();
  });

  it('rejects another algorithm and missing claims', async () => {
    const otherAlgorithm = await jwt.signAsync(
      { sub: 'user-1', ver: 0 },
      { algorithm: 'HS512' },
    );
    const incomplete = await jwt.signAsync({ sub: 'user-1' });

    await expect(tokens.verify(otherAlgorithm)).resolves.toBeUndefined();
    await expect(tokens.verify(incomplete)).resolves.toBeUndefined();
    await expect(tokens.verify('not-a-token')).resolves.toBeUndefined();
  });
});
