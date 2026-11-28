import { jest } from '@jest/globals';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../../src/infrastructure/redis/redis.tokens';
import { signUp, startApp, bearer } from './support';

describe('application foundation (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  it('has Redis ready for the very first command after startup', async () => {
    const redis = app.get<Redis>(REDIS_CLIENT);

    expect(redis.status).toBe('ready');
    await expect(redis.ping()).resolves.toBe('PONG');
  });

  it('limits statements and idle transactions', async () => {
    const database = app.get(DataSource);

    for (const setting of [
      'statement_timeout',
      'idle_in_transaction_session_timeout',
    ]) {
      await expect(database.query(`SHOW ${setting}`)).resolves.toEqual([
        { [setting]: '30s' },
      ]);
    }
  });

  it('has entities that match the migrations', async () => {
    const changes = await app
      .get(DataSource)
      .driver.createSchemaBuilder()
      .log();

    expect(changes.upQueries.map(({ query }) => query)).toEqual([]);
  });

  it('reports liveness and readiness without a token or prefix', async () => {
    await request(server()).get('/health/live').expect(200);
    const ready = await request(server()).get('/health/ready').expect(200);

    expect(ready.body.data).toEqual({
      status: 'ok',
      checks: { database: 'up', redis: 'up' },
    });
    await request(server()).get('/api/v1/health/live').expect(404);
  });

  it('returns the request ID', async () => {
    const response = await request(server())
      .get('/health/live')
      .set('x-request-id', 'e2e-1');

    expect(response.headers['x-request-id']).toBe('e2e-1');
  });

  it('documents every route with bearer authentication', async () => {
    const { body } = await request(server()).get('/api/docs-json').expect(200);

    expect(Object.keys(body.paths)).toEqual(
      expect.arrayContaining([
        '/health/live',
        '/health/ready',
        '/api/v1/auth/login',
        '/api/v1/users/me',
        '/api/v1/users/{id}',
      ]),
    );
    expect(body.components.securitySchemes).toHaveProperty('bearer');
    expect(body.paths['/api/v1/users'].get.security).toEqual([{ bearer: [] }]);
    expect(body.paths['/api/v1/auth/login'].post.security).toBeUndefined();
  });
});

describe('rate limiting (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await startApp({ RATE_LIMIT_MAX: '5', AUTH_RATE_LIMIT_MAX: '2' });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  it('applies the stricter limit to login only', async () => {
    const login = () =>
      request(server())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong-password' });

    await login().expect(401);
    await login().expect(401);
    await login().expect(429);

    const session = await signUp(app);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(server())
        .get('/api/v1/users/me')
        .set(bearer(session))
        .expect(200);
    }
    await request(server())
      .get('/api/v1/users/me')
      .set(bearer(session))
      .expect(429);
  });

  it('shares counters between instances through Redis', async () => {
    // A route that the other tests of this block leave alone.
    const variables = { RATE_LIMIT_MAX: '5', AUTH_RATE_LIMIT_MAX: '2' };
    const other = await startApp(variables);
    const logout = (target: NestFastifyApplication) =>
      request(target.getHttpServer())
        .post('/api/v1/auth/logout')
        .send({ refreshToken: 'unknown' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await logout(attempt % 2 ? other : app).expect(200);
    }
    await logout(app).expect(429);
    const blocked = await logout(other).expect(429);

    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    const keys = await app
      .get<Redis>(REDIS_CLIENT)
      .keys(`${process.env.REDIS_KEY_PREFIX}ratelimit:*`);
    expect(keys.length).toBeGreaterThan(0);
    await other.close();
  });

  it('never limits health checks', async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await request(server()).get('/health/ready').expect(200);
    }
  });
});

describe('health logging (e2e)', () => {
  it('logs failed health probes only', async () => {
    const app = await startApp({ LOG_LEVEL: 'log', LOG_FORMAT: 'json' });
    const output: string[] = [];
    for (const stream of [process.stdout, process.stderr]) {
      jest.spyOn(stream, 'write').mockImplementation((chunk) => {
        output.push(String(chunk));
        return true;
      });
    }

    await request(app.getHttpServer()).get('/health/live').expect(200);
    await request(app.getHttpServer()).get('/health/ready').expect(200);
    await app.get(DataSource).destroy();
    await request(app.getHttpServer()).get('/health/ready').expect(503);
    await new Promise((resolve) => setImmediate(resolve));
    jest.restoreAllMocks();

    const requests = output.join('').match(/request method=GET [^"]*/g);
    expect(requests).toEqual([
      expect.stringContaining('path=/health/ready status=503'),
    ]);
    // The data source is already closed, which Nest reports on shutdown.
    await app.close().catch(() => {});
  });
});

describe('outages (e2e)', () => {
  it('starts and stays ready, but degraded, without Redis', async () => {
    const app = await startApp({ REDIS_URL: 'redis://127.0.0.1:1' });

    const ready = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200);

    expect(ready.body.data).toEqual({
      status: 'degraded',
      checks: { database: 'up', redis: 'down' },
    });
    await signUp(app);
    await app.close();
  });

  it('keeps limiting requests without Redis', async () => {
    const app = await startApp({
      REDIS_URL: 'redis://127.0.0.1:1',
      AUTH_RATE_LIMIT_MAX: '2',
      RATE_LIMIT_MAX: '5',
    });
    const login = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong-password' });

    await login().expect(401);
    await login().expect(401);
    await login().expect(429);
    await app.close();
  });

  it('is not ready without PostgreSQL, but stays alive', async () => {
    const app = await startApp();
    await app.get(DataSource).destroy();

    const ready = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503);

    expect(ready.body).toEqual({
      status: false,
      code: 503,
      message: 'Database is unavailable',
      data: null,
    });
    await request(app.getHttpServer()).get('/health/live').expect(200);
    await app.close().catch(() => {});
  });

  it('closes the Redis connection on shutdown', async () => {
    const app = await startApp();
    const redis = app.get<Redis>(REDIS_CLIENT);

    await app.close();
    // `quit` resolves before the socket has finished closing.
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(redis.status).toBe('end');
  });
});
