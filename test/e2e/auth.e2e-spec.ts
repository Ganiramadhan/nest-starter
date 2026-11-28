import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { TransactionManager } from '../../src/infrastructure/database/transaction-manager';
import {
  bearer,
  PASSWORD,
  Session,
  signIn,
  signInAsAdmin,
  signUp,
  startApp,
  uniqueEmail,
} from './support';

describe('authentication and user management (e2e)', () => {
  let app: NestFastifyApplication;
  let admin: Session;

  beforeAll(async () => {
    app = await startApp();
    admin = await signInAsAdmin(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();
  const me = (session: Session) =>
    request(server()).get('/api/v1/users/me').set(bearer(session));
  const refresh = (refreshToken: string) =>
    request(server()).post('/api/v1/auth/refresh').send({ refreshToken });
  const profileOf = async (session: Session) =>
    (await me(session).expect(200)).body.data as { id: string };

  describe('protected routes', () => {
    it.each([
      ['no header', undefined],
      ['another scheme', 'Basic abc'],
      ['a malformed token', 'Bearer abc.def.ghi'],
    ])('rejects %s', async (_case, header) => {
      const call = request(server()).get('/api/v1/users/me');
      if (header) void call.set('Authorization', header);

      const response = await call.expect(401);

      expect(response.body).toEqual({
        status: false,
        code: 401,
        message: 'Missing or invalid access token',
        data: null,
      });
    });

    it('keeps user management for administrators', async () => {
      const member = await signUp(app);

      await request(server())
        .get('/api/v1/users')
        .set(bearer(member))
        .expect(403);
      await request(server())
        .get('/api/v1/users')
        .set(bearer(admin))
        .expect(200);
    });
  });

  describe('sign-up and login', () => {
    it('creates a regular user and never returns the password', async () => {
      const email = uniqueEmail();
      const session = await signUp(app, email);

      const response = await me(session).expect(200);

      expect(response.body.data).toMatchObject({ email, role: 'user' });
      expect(JSON.stringify(response.body)).not.toMatch(/password|scrypt/i);
    });

    it('stores neither the password nor the refresh token', async () => {
      const session = await signUp(app);
      const database = app.get(DataSource);

      const rows = JSON.stringify([
        await database.query('SELECT * FROM users'),
        await database.query('SELECT * FROM sessions'),
      ]);

      expect(rows).not.toContain(PASSWORD);
      expect(rows).not.toContain(session.refreshToken);
    });

    it('does not let sign-up choose a role', async () => {
      await request(server())
        .post('/api/v1/auth/register')
        .send({
          email: uniqueEmail(),
          name: 'A',
          password: PASSWORD,
          role: 'admin',
        })
        .expect(400);
    });

    it('gives one account per email under concurrent sign-ups', async () => {
      const email = uniqueEmail();

      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(server())
            .post('/api/v1/auth/register')
            .send({ email, name: 'Race', password: PASSWORD }),
        ),
      );

      expect(
        responses.map(({ status }) => status).sort((a, b) => a - b),
      ).toEqual([201, 409, 409, 409, 409]);
    });

    it('rejects a null byte at login without failing', async () => {
      await request(server())
        .post('/api/v1/auth/login')
        .send({ email: 'a\u0000@example.com', password: PASSWORD })
        .expect(401);
    });

    it('answers a wrong password and an unknown email alike', async () => {
      const email = uniqueEmail();
      await signUp(app, email);
      const attempt = (address: string) =>
        request(server())
          .post('/api/v1/auth/login')
          .send({ email: address, password: 'wrong-password' })
          .expect(401);

      const wrong = await attempt(email);
      const unknown = await attempt(uniqueEmail());

      expect(unknown.body).toEqual(wrong.body);
    });
  });

  describe('refresh tokens', () => {
    it('rotates, and ends every session when a token is reused', async () => {
      const first = await signUp(app);
      const second = (await refresh(first.refreshToken).expect(200)).body
        .data as Session;

      await refresh(first.refreshToken).expect(401);
      await refresh(second.refreshToken).expect(401);
    });

    it('lets only one of two concurrent exchanges succeed', async () => {
      const session = await signUp(app);

      const responses = await Promise.all([
        refresh(session.refreshToken),
        refresh(session.refreshToken),
      ]);

      expect(
        responses.map(({ status }) => status).sort((a, b) => a - b),
      ).toEqual([200, 401]);
      // The second request counts as reuse, which also ends the new session.
      const winner = responses.find(({ status }) => status === 200)!;
      await refresh((winner.body.data as Session).refreshToken).expect(401);
    });

    it('stops working after logout', async () => {
      const session = await signUp(app);

      await request(server())
        .post('/api/v1/auth/logout')
        .send({ refreshToken: session.refreshToken })
        .expect(200);

      await refresh(session.refreshToken).expect(401);
    });
  });

  describe('transactions', () => {
    it('rolls back every write when the work fails', async () => {
      const session = await signUp(app);
      const { id } = await profileOf(session);
      const transactions = app.get(TransactionManager);
      const count = async () =>
        (
          await app
            .get(DataSource)
            .query('SELECT id FROM sessions WHERE user_id = $1', [id])
        ).length;

      await expect(
        transactions.run(async () => {
          await transactions.manager.query(
            'DELETE FROM sessions WHERE user_id = $1',
            [id],
          );
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');

      await expect(count()).resolves.toBe(1);
    });

    it('refuses a lock that would be released at once', async () => {
      const transactions = app.get(TransactionManager);

      await expect(transactions.lock('probe')).rejects.toThrow(
        'needs an active unit of work',
      );
      await expect(
        transactions.run(() => transactions.lock('probe')),
      ).resolves.toBeUndefined();
    });
  });

  // Regressions for races. Passing does not prove there are none.
  describe('concurrent changes', () => {
    const ROUNDS = 10;
    const pause = (milliseconds: number) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds));

    it('never lets two administrators remove each other', async () => {
      for (let round = 0; round < ROUNDS; round += 1) {
        const first = await signInAsAdmin(app);
        const second = await signInAsAdmin(app);
        const ids = [(await profileOf(first)).id, (await profileOf(second)).id];
        const demote = (actor: Session, id: string) =>
          request(server())
            .patch(`/api/v1/users/${id}`)
            .set(bearer(actor))
            .send({ role: 'user' });

        await Promise.all([demote(first, ids[1]), demote(second, ids[0])]);

        const administrators = await app
          .get(DataSource)
          .query("SELECT id FROM users WHERE id = ANY($1) AND role = 'admin'", [
            ids,
          ]);
        expect(administrators).toHaveLength(1);
      }
    });

    it('leaves no session when logout meets an exchange', async () => {
      for (let round = 0; round < ROUNDS * 2; round += 1) {
        const session = await signUp(app);
        const { id } = await profileOf(session);

        await Promise.all([
          refresh(session.refreshToken),
          pause(round % 8).then(() =>
            request(server())
              .post('/api/v1/auth/logout')
              .send({ refreshToken: session.refreshToken }),
          ),
        ]);

        await expect(
          app
            .get(DataSource)
            .query(
              'SELECT id FROM sessions WHERE user_id = $1 AND rotated_at IS NULL',
              [id],
            ),
        ).resolves.toEqual([]);
      }
    });

    it.each(['refresh', 'login'])(
      'never fails with 500 when a user is deleted during %s',
      async (action) => {
        for (let round = 0; round < ROUNDS * 2; round += 1) {
          const email = uniqueEmail();
          const session = await signUp(app, email);
          const { id } = await profileOf(session);
          const attempt =
            action === 'refresh'
              ? refresh(session.refreshToken)
              : request(server())
                  .post('/api/v1/auth/login')
                  .send({ email, password: PASSWORD });
          // Spread the deletion over the time the other request takes.
          const delay =
            action === 'refresh' ? round % 12 : 20 + (round % 20) * 6;

          const [first, deletion] = await Promise.all([
            attempt,
            pause(delay).then(() =>
              request(server())
                .delete(`/api/v1/users/${id}`)
                .set(bearer(admin)),
            ),
          ]);

          expect([200, 401]).toContain(first.status);
          expect(deletion.status).toBe(200);
        }
      },
    );
  });

  describe('profile', () => {
    it('cannot be used to change role or status', async () => {
      const session = await signUp(app);

      for (const body of [{ role: 'admin' }, { isActive: false }]) {
        await request(server())
          .patch('/api/v1/users/me')
          .set(bearer(session))
          .send(body)
          .expect(400);
      }
    });

    it('ends every session when the password changes', async () => {
      const email = uniqueEmail();
      const session = await signUp(app, email);

      await request(server())
        .post('/api/v1/users/me/password')
        .set(bearer(session))
        .send({ currentPassword: PASSWORD, newPassword: 'a-new-password' })
        .expect(200);

      await me(session).expect(401);
      await refresh(session.refreshToken).expect(401);
      await signIn(app, email, 'a-new-password');
    });
  });

  describe('user management', () => {
    it('creates, lists, updates, and deletes users', async () => {
      const email = uniqueEmail();
      const created = await request(server())
        .post('/api/v1/users')
        .set(bearer(admin))
        .send({ email, name: 'Made', password: PASSWORD })
        .expect(201);
      const { id } = created.body.data as { id: string };

      const list = await request(server())
        .get('/api/v1/users?limit=1')
        .set(bearer(admin))
        .expect(200);
      expect(list.body.data[0].id).toBe(id);
      expect(list.body.meta.total).toBeGreaterThan(1);

      await request(server())
        .patch(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .send({ name: 'Renamed' })
        .expect(200);
      await request(server())
        .patch(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .send({ isActive: null })
        .expect(400);
      await request(server())
        .delete(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .expect(200);
      await request(server())
        .get(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .expect(404);
    });

    it('pages through users without gaps or repeats', async () => {
      const [{ total }] = await app
        .get(DataSource)
        .query('SELECT count(*)::int AS total FROM users');
      const fetchPage = async (query: string) =>
        (
          await request(server())
            .get(`/api/v1/users?${query}`)
            .set(bearer(admin))
            .expect(200)
        ).body as {
          data: { id: string }[];
          meta: Record<string, number | boolean>;
        };
      const totalPages = Math.ceil(total / 100);
      const ids: string[] = [];

      for (let page = 1; page <= totalPages; page += 1) {
        const body = await fetchPage(`limit=100&page=${page}`);
        expect(body.meta).toEqual({
          page,
          limit: 100,
          total,
          totalPages: totalPages,
          hasNext: page < totalPages,
          hasPrevious: page > 1,
        });
        ids.push(...body.data.map(({ id }) => id));
      }

      expect(new Set(ids).size).toBe(total);
      expect((await fetchPage('')).meta).toMatchObject({ page: 1, limit: 10 });
    });

    it.each(['1000000', String(Number.MAX_SAFE_INTEGER)])(
      'answers page %s with an empty list',
      async (page) => {
        const response = await request(server())
          .get(`/api/v1/users?page=${page}&limit=100`)
          .set(bearer(admin))
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.meta).toMatchObject({
          hasNext: false,
          hasPrevious: true,
        });
      },
    );

    it('rejects an email that belongs to another user', async () => {
      const email = uniqueEmail();
      await signUp(app, email);
      const other = await profileOf(await signUp(app));

      await request(server())
        .patch(`/api/v1/users/${other.id}`)
        .set(bearer(admin))
        .send({ email })
        .expect(409);
    });

    it('applies a deactivation immediately', async () => {
      const email = uniqueEmail();
      const session = await signUp(app, email);
      const { id } = await profileOf(session);

      await request(server())
        .patch(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .send({ isActive: false })
        .expect(200);

      await me(session).expect(401);
      await refresh(session.refreshToken).expect(401);
      await request(server())
        .post('/api/v1/auth/login')
        .send({ email, password: PASSWORD })
        .expect(401);
    });

    it('applies a promotion on the next login', async () => {
      const email = uniqueEmail();
      const session = await signUp(app, email);
      const { id } = await profileOf(session);

      await request(server())
        .patch(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .send({ role: 'admin' })
        .expect(200);

      await me(session).expect(401);
      await request(server())
        .get('/api/v1/users')
        .set(bearer(await signIn(app, email)))
        .expect(200);
    });

    it('deletes the sessions of a deleted user', async () => {
      const session = await signUp(app);
      const { id } = await profileOf(session);

      await request(server())
        .delete(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .expect(200);

      await expect(
        app
          .get(DataSource)
          .query('SELECT id FROM sessions WHERE user_id = $1', [id]),
      ).resolves.toEqual([]);
      await me(session).expect(401);
    });

    it('stops administrators from locking themselves out', async () => {
      const { id } = await profileOf(admin);

      for (const body of [{ isActive: false }, { role: 'user' }]) {
        await request(server())
          .patch(`/api/v1/users/${id}`)
          .set(bearer(admin))
          .send(body)
          .expect(403);
      }
      await request(server())
        .delete(`/api/v1/users/${id}`)
        .set(bearer(admin))
        .expect(403);
    });
  });
});
