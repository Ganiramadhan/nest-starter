export interface RefreshTokenGenerator {
  generate(): string;
  hash(token: string): string;
}

export const REFRESH_TOKEN_GENERATOR = Symbol('REFRESH_TOKEN_GENERATOR');
