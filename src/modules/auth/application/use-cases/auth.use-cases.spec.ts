import {
  InvalidAccessTokenError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../../domain/auth.errors';
import {
  fakeAccessTokens,
  InMemoryAccountDirectory,
  InMemorySessionRepository,
  sequentialRefreshTokens,
  serialUnitOfWork,
} from '../testing/in-memory-auth.ports';
import { TokenIssuer } from '../token-issuer';
import { AuthenticateUseCase } from './authenticate.use-case';
import { LoginUseCase } from './login.use-case';
import { LogoutUseCase } from './logout.use-case';
import { PurgeExpiredSessionsUseCase } from './purge-expired-sessions.use-case';
import { RefreshSessionUseCase } from './refresh-session.use-case';
import { RegisterUseCase } from './register.use-case';

describe('auth use cases', () => {
  const DAY = 86_400_000;
  const credentials = { email: 'a@example.com', password: 'secret-password' };

  let now: Date;
  let sessions: InMemorySessionRepository;
  let accounts: InMemoryAccountDirectory;
  let register: RegisterUseCase;
  let login: LoginUseCase;
  let refresh: RefreshSessionUseCase;
  let logout: LogoutUseCase;
  let authenticate: AuthenticateUseCase;

  beforeEach(() => {
    now = new Date('2030-01-01T00:00:00.000Z');
    sessions = new InMemorySessionRepository();
    accounts = new InMemoryAccountDirectory();
    const refreshTokens = sequentialRefreshTokens();
    const unitOfWork = serialUnitOfWork();
    const clock = { now: () => now };
    let id = 0;
    const issuer = new TokenIssuer(
      sessions,
      fakeAccessTokens,
      refreshTokens,
      clock,
      { generate: () => `session-${(id += 1)}` },
      30 * DAY,
    );
    register = new RegisterUseCase(accounts, issuer);
    login = new LoginUseCase(accounts, issuer);
    refresh = new RefreshSessionUseCase(
      sessions,
      accounts,
      refreshTokens,
      issuer,
      clock,
      unitOfWork,
    );
    logout = new LogoutUseCase(sessions, accounts, refreshTokens, unitOfWork);
    authenticate = new AuthenticateUseCase(fakeAccessTokens, accounts);
  });

  const account = () => accounts.accounts.get(credentials.email)!;
  const start = () => register.execute({ ...credentials, name: 'A' });

  it('registers and starts a session that stores only a hash', async () => {
    const pair = await start();

    expect(pair).toMatchObject({ refreshToken: 'refresh-1', expiresIn: 900 });
    expect([...sessions.rows.keys()]).toEqual(['hash:refresh-1']);
  });

  it('rejects wrong credentials', async () => {
    await start();

    await expect(login.execute(credentials.email, 'nope')).rejects.toThrow(
      InvalidCredentialsError,
    );
  });

  it('authenticates a valid access token', async () => {
    const { accessToken } = await start();

    await expect(authenticate.execute(accessToken)).resolves.toEqual({
      id: credentials.email,
      role: 'user',
    });
  });

  it.each([
    ['deactivated', () => (account().isActive = false)],
    ['changed', () => (account().tokenVersion += 1)],
    ['deleted', () => accounts.accounts.clear()],
  ])('rejects tokens once the account is %s', async (_state, change) => {
    const pair = await start();
    change();

    await expect(authenticate.execute(pair.accessToken)).rejects.toThrow(
      InvalidAccessTokenError,
    );
    await expect(refresh.execute(pair.refreshToken)).rejects.toThrow(
      InvalidRefreshTokenError,
    );
  });

  it('rotates the refresh token', async () => {
    const first = await start();

    const second = await refresh.execute(first.refreshToken);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(refresh.execute(second.refreshToken)).resolves.toBeDefined();
  });

  it('ends every session when a rotated token is reused', async () => {
    const first = await start();
    const other = await login.execute(credentials.email, credentials.password);
    const second = await refresh.execute(first.refreshToken);

    await expect(refresh.execute(first.refreshToken)).rejects.toThrow(
      InvalidRefreshTokenError,
    );

    expect(sessions.rows.size).toBe(0);
    for (const token of [second.refreshToken, other.refreshToken]) {
      await expect(refresh.execute(token)).rejects.toThrow(
        InvalidRefreshTokenError,
      );
    }
  });

  // Regression: the winner's session survived reuse detection.
  it('leaves no session when one token is exchanged concurrently', async () => {
    const first = await start();
    const insert = sessions.insert.bind(sessions);
    sessions.insert = async (session) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      await insert(session);
    };

    const results = await Promise.allSettled([
      refresh.execute(first.refreshToken),
      refresh.execute(first.refreshToken),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(sessions.rows.size).toBe(0);
  });

  it('purges expired sessions of every user', async () => {
    await start();
    now = new Date(now.getTime() + 30 * DAY);
    await login.execute(credentials.email, credentials.password);

    const purge = new PurgeExpiredSessionsUseCase(sessions, { now: () => now });

    await expect(purge.execute()).resolves.toBe(1);
    expect(sessions.rows.size).toBe(1);
  });

  it('ends the newer token too when logout meets an exchange', async () => {
    const first = await start();
    const other = await login.execute(credentials.email, credentials.password);
    const second = await refresh.execute(first.refreshToken);

    await logout.execute(first.refreshToken);

    await expect(refresh.execute(second.refreshToken)).rejects.toThrow(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute(other.refreshToken)).resolves.toBeDefined();
  });

  it('rejects an expired refresh token', async () => {
    const pair = await start();
    now = new Date(now.getTime() + 30 * DAY);

    await expect(refresh.execute(pair.refreshToken)).rejects.toThrow(
      InvalidRefreshTokenError,
    );
  });

  it('logs out one session and leaves the others', async () => {
    const first = await start();
    const second = await login.execute(credentials.email, credentials.password);

    await logout.execute(first.refreshToken);
    await logout.execute('unknown-token');

    await expect(refresh.execute(first.refreshToken)).rejects.toThrow(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute(second.refreshToken)).resolves.toBeDefined();
  });
});
