import { jest } from '@jest/globals';
import { User } from '../../domain/user';
import {
  AdministratorRequiredError,
  EmailTakenError,
  InvalidUserError,
  SelfAdministrationError,
  UserChangedError,
  UserNotFoundError,
  WrongCurrentPasswordError,
} from '../../domain/user.errors';
import {
  fakeHasher,
  InMemoryUserRepository,
} from '../testing/in-memory-user.ports';
import { ChangePasswordUseCase } from './change-password.use-case';
import { CreateUserUseCase } from './create-user.use-case';
import { DeleteUserUseCase } from './delete-user.use-case';
import { UpdateUserUseCase } from './update-user.use-case';
import { VerifyCredentialsUseCase } from './verify-credentials.use-case';

describe('user use cases', () => {
  let users: InMemoryUserRepository;
  let sequence: number;

  const clock = { now: () => new Date('2030-01-01T00:00:00.000Z') };
  const ids = { generate: () => `user-${(sequence += 1)}` };
  const create = (email: string, password = 'correct-password') =>
    new CreateUserUseCase(users, fakeHasher, clock, ids, unitOfWork).execute({
      email,
      password,
      name: 'Someone',
      role: 'user',
    });
  const verify = (email: string, password: string) =>
    new VerifyCredentialsUseCase(users, fakeHasher).execute(email, password);
  const update = (
    actor: string,
    id: string,
    changes: { email?: string; name?: string; isActive?: boolean },
  ) =>
    new UpdateUserUseCase(users, clock, unitOfWork).execute(actor, id, changes);
  const remove = (actor: string, id: string) =>
    new DeleteUserUseCase(users, unitOfWork).execute(actor, id);
  // No transactions or locks here: the e2e tests cover concurrency.
  const unitOfWork = { run: <T>(work: () => Promise<T>) => work() };

  beforeEach(() => {
    users = new InMemoryUserRepository();
    sequence = 0;
    const administrator = User.create({
      id: 'admin',
      email: 'admin@example.com',
      name: 'Admin',
      passwordHash: 'hashed:admin-password',
      role: 'admin',
      now: clock.now(),
    });
    users.rows.set(administrator.id, administrator);
  });

  it('stores only the hash of the password', async () => {
    const user = await create('a@example.com');

    expect(user.passwordHash).toBe('hashed:correct-password');
    expect(JSON.stringify(user.toSnapshot())).not.toContain('"password"');
  });

  it('rejects a taken email regardless of case', async () => {
    await create('a@example.com');

    await expect(create('A@Example.com')).rejects.toThrow(EmailTakenError);
  });

  it('rejects a weak password before hashing it', async () => {
    const hash = jest.spyOn(fakeHasher, 'hash');

    await expect(create('a@example.com', 'short')).rejects.toThrow(
      InvalidUserError,
    );
    expect(hash).not.toHaveBeenCalled();
    hash.mockRestore();
  });

  describe('verify credentials', () => {
    it('accepts the right password', async () => {
      await create('a@example.com');

      await expect(
        verify(' A@example.com', 'correct-password'),
      ).resolves.toMatchObject({ id: 'user-1' });
    });

    it('rejects a wrong password, unknown email, and inactive user', async () => {
      await create('a@example.com');
      await expect(verify('a@example.com', 'wrong')).resolves.toBeUndefined();
      await expect(verify('b@example.com', 'wrong')).resolves.toBeUndefined();

      await update('admin', 'user-1', { isActive: false });

      await expect(
        verify('a@example.com', 'correct-password'),
      ).resolves.toBeUndefined();
    });

    it('hashes even when the email is unknown', async () => {
      const check = jest.spyOn(fakeHasher, 'verify');

      await verify('nobody@example.com', 'whatever-password');

      expect(check).toHaveBeenCalledTimes(1);
      check.mockRestore();
    });
  });

  describe('update', () => {
    it('lets users edit themselves without changing access', async () => {
      await create('a@example.com');

      await expect(
        update('user-1', 'user-1', { name: 'New name' }),
      ).resolves.toMatchObject({ name: 'New name' });
    });

    it('stops users from deactivating themselves', async () => {
      await create('a@example.com');

      await expect(
        update('user-1', 'user-1', { isActive: false }),
      ).rejects.toThrow(SelfAdministrationError);
    });

    it('rejects the email of another user', async () => {
      await create('a@example.com');
      await create('b@example.com');

      await expect(
        update('admin', 'user-2', { email: 'a@example.com' }),
      ).rejects.toThrow(EmailTakenError);
    });

    it('refuses to overwrite a concurrent change', async () => {
      await create('a@example.com');
      const stale = users.rows.get('user-1')!;
      await update('admin', 'user-1', { isActive: false });
      jest.spyOn(users, 'findById').mockResolvedValueOnce(stale);

      await expect(
        update('user-1', 'user-1', { name: 'Stale write' }),
      ).rejects.toThrow(UserChangedError);
      expect(users.rows.get('user-1')!.isActive).toBe(false);
    });

    it('fails for an unknown user', async () => {
      await expect(update('admin', 'missing', {})).rejects.toThrow(
        UserNotFoundError,
      );
    });
  });

  describe('delete', () => {
    it('stops users from deleting themselves', async () => {
      await create('a@example.com');

      await expect(remove('user-1', 'user-1')).rejects.toThrow(
        SelfAdministrationError,
      );
    });

    it('fails for an unknown user', async () => {
      await expect(remove('admin', 'missing')).rejects.toThrow(
        UserNotFoundError,
      );
    });
  });

  // The route guard has already passed: the actor lost their rights after it.
  describe('an actor who is no longer an administrator', () => {
    beforeEach(async () => {
      await create('a@example.com');
      await create('b@example.com');
    });

    it('cannot change the access of others', async () => {
      await expect(
        update('user-1', 'user-2', { isActive: false }),
      ).rejects.toThrow(AdministratorRequiredError);
      expect(users.rows.get('user-2')!.isActive).toBe(true);
    });

    it('cannot create users', async () => {
      const useCase = new CreateUserUseCase(
        users,
        fakeHasher,
        clock,
        ids,
        unitOfWork,
      );

      await expect(
        useCase.execute(
          {
            email: 'c@example.com',
            name: 'Someone',
            password: 'correct-password',
            role: 'admin',
          },
          'user-1',
        ),
      ).rejects.toThrow(AdministratorRequiredError);
      expect(await users.findByEmail('c@example.com')).toBeUndefined();
    });

    it('cannot rename others', async () => {
      await expect(
        update('user-1', 'user-2', { email: 'taken-over@example.com' }),
      ).rejects.toThrow(AdministratorRequiredError);
      expect(users.rows.get('user-2')!.email).toBe('b@example.com');
    });

    it('cannot delete others', async () => {
      await expect(remove('user-1', 'user-2')).rejects.toThrow(
        AdministratorRequiredError,
      );
      expect(users.rows.has('user-2')).toBe(true);
    });
  });

  describe('change password', () => {
    const change = (currentPassword: string) =>
      new ChangePasswordUseCase(users, fakeHasher, clock).execute('user-1', {
        currentPassword,
        newPassword: 'another-password',
      });

    it('requires the current password', async () => {
      await create('a@example.com');

      await expect(change('wrong')).rejects.toThrow(WrongCurrentPasswordError);
    });

    it('replaces the password and invalidates tokens', async () => {
      await create('a@example.com');

      await change('correct-password');

      expect(users.rows.get('user-1')!.tokenVersion).toBe(1);
      await expect(
        verify('a@example.com', 'another-password'),
      ).resolves.toBeDefined();
    });
  });
});
