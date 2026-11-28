import { createHash, randomBytes } from 'node:crypto';
import type { RefreshTokenGenerator } from '../../application/ports/refresh-token-generator';

// A fast hash is enough: the token has 256 random bits, so it cannot be guessed.
export const randomRefreshTokens: RefreshTokenGenerator = {
  generate: () => randomBytes(32).toString('base64url'),
  hash: (token) => createHash('sha256').update(token).digest('hex'),
};
