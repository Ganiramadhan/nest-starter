import type { Principal } from '../../../../shared/kernel/principal';
import { InvalidAccessTokenError } from '../../domain/auth.errors';
import type { AccessTokens } from '../ports/access-tokens';
import type { AccountDirectory } from '../ports/account-directory';

/**
 * Checks the account on every request, so deactivation, role changes, and
 * password changes take effect immediately instead of at token expiry.
 */
export class AuthenticateUseCase {
  constructor(
    private readonly accessTokens: AccessTokens,
    private readonly accounts: AccountDirectory,
  ) {}

  async execute(token: string): Promise<Principal> {
    const claims = await this.accessTokens.verify(token);
    if (!claims) throw new InvalidAccessTokenError();

    const account = await this.accounts.findById(claims.userId);
    if (!account?.isActive || account.tokenVersion !== claims.tokenVersion) {
      throw new InvalidAccessTokenError();
    }
    return { id: account.id, role: account.role };
  }
}
