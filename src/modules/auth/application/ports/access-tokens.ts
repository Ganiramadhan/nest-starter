export interface AccessTokenClaims {
  userId: string;
  tokenVersion: number;
}

export interface AccessTokens {
  readonly ttlSeconds: number;
  issue(claims: AccessTokenClaims): Promise<string>;
  /** Returns undefined for a forged, malformed, or expired token. */
  verify(token: string): Promise<AccessTokenClaims | undefined>;
}

export const ACCESS_TOKENS = Symbol('ACCESS_TOKENS');
