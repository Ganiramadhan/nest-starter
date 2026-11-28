import type { JwtService } from '@nestjs/jwt';
import type {
  AccessTokenClaims,
  AccessTokens,
} from '../../application/ports/access-tokens';

const ALGORITHM = 'HS256';

export class JwtAccessTokens implements AccessTokens {
  constructor(
    private readonly jwt: JwtService,
    readonly ttlSeconds: number,
  ) {}

  issue({ userId, tokenVersion }: AccessTokenClaims): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, ver: tokenVersion },
      { algorithm: ALGORITHM, expiresIn: this.ttlSeconds },
    );
  }

  async verify(token: string): Promise<AccessTokenClaims | undefined> {
    try {
      // Pinning the algorithm stops a token from choosing how it is verified.
      const { sub, ver } = await this.jwt.verifyAsync<{
        sub?: unknown;
        ver?: unknown;
      }>(token, { algorithms: [ALGORITHM] });

      return typeof sub === 'string' && typeof ver === 'number'
        ? { userId: sub, tokenVersion: ver }
        : undefined;
    } catch {
      return undefined;
    }
  }
}
