import type { AccountDirectory } from '../ports/account-directory';
import type { TokenIssuer, TokenPair } from '../token-issuer';

export class RegisterUseCase {
  constructor(
    private readonly accounts: AccountDirectory,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute(input: {
    email: string;
    name: string;
    password: string;
  }): Promise<TokenPair> {
    return this.tokens.issue(await this.accounts.register(input));
  }
}
