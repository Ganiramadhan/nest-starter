import { InvalidCredentialsError } from '../../domain/auth.errors';
import type { AccountDirectory } from '../ports/account-directory';
import type { TokenIssuer, TokenPair } from '../token-issuer';

export class LoginUseCase {
  constructor(
    private readonly accounts: AccountDirectory,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute(email: string, password: string): Promise<TokenPair> {
    const account = await this.accounts.verifyCredentials(email, password);
    if (!account) throw new InvalidCredentialsError();
    return this.tokens.issue(account);
  }
}
