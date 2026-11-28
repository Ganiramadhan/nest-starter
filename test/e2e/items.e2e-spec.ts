import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../../src/infrastructure/redis/redis.tokens';
import { seedItems } from '../../src/modules/items';
import { bearer, Session, signUp, startApp } from './support';

describe('items (e2e)', () => {
  let app: NestFastifyApplication;
  let session: Session;

  beforeAll(async () => {
    app = await startApp();
    session = await signUp(app);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await app.get(DataSource).query('DELETE FROM items');
  });

  const api = () => {
    const server = app.getHttpServer();
    const url = (id = '') => `/api/v1/items${id && `/${id}`}`;
    return {
      list: (query = '') =>
        request(server).get(`${url()}${query}`).set(bearer(session)),
      get: (id: string) => request(server).get(url(id)).set(bearer(session)),
      create: (body: object) =>
        request(server).post(url()).set(bearer(session)).send(body),
      update: (id: string, body: object) =>
        request(server).patch(url(id)).set(bearer(session)).send(body),
      remove: (id: string) =>
        request(server).delete(url(id)).set(bearer(session)),
    };
  };

  const createItem = async (name: string) =>
    (await api().create({ name }).expect(201)).body.data as { id: string };

  const MISSING_ID = 'c0a80123-0000-4000-8000-000000000001';

  it('requires a signed-in user', async () => {
    await request(app.getHttpServer()).get('/api/v1/items').expect(401);
  });

  it('creates, reads, updates, and deletes an item', async () => {
    const created = await api()
      .create({ name: '  Lamp ', description: 'Warm' })
      .expect(201);
    const { id } = created.body.data;
    expect(created.body).toMatchObject({
      status: true,
      code: 201,
      message: 'Item created successfully',
      data: { name: 'Lamp', description: 'Warm' },
    });

    await api().get(id).expect(200);
    await api().update(id, { description: '' }).expect(200);
    const read = await api().get(id).expect(200);
    expect(read.body.data).toMatchObject({ name: 'Lamp', description: '' });

    const removed = await api().remove(id).expect(200);
    expect(removed.body.data).toBeNull();
    await api().get(id).expect(404);
  });

  it('caches an item and drops the entry when it changes', async () => {
    const redis = app.get<Redis>(REDIS_CLIENT);
    const { id } = await createItem('Cached');

    await api().get(id).expect(200);
    await expect(redis.ttl(`items:${id}`)).resolves.toBeGreaterThan(0);

    await api().update(id, { name: 'Changed' }).expect(200);
    await expect(redis.exists(`items:${id}`)).resolves.toBe(0);
  });

  it.each([
    ['a missing name', {}],
    ['a blank name', { name: '   ' }],
    ['a name that is too long', { name: 'x'.repeat(121) }],
    ['a null description', { name: 'A', description: null }],
    ['an unknown property', { name: 'A', price: 1 }],
  ])('rejects %s', async (_case, body) => {
    const response = await api().create(body).expect(400);

    expect(response.body).toMatchObject({ status: false, data: null });
  });

  it('rejects null on PATCH and leaves the item unchanged', async () => {
    const { id } = await createItem('Keep');

    await api().update(id, { name: null }).expect(400);
    await api().update(id, { description: null }).expect(400);

    expect((await api().get(id)).body.data.name).toBe('Keep');
  });

  it('answers 400 for a malformed ID and 404 for an unknown one', async () => {
    await api().get('not-a-uuid').expect(400);
    await api().get(MISSING_ID).expect(404);
    await api().update(MISSING_ID, { name: 'A' }).expect(404);
    await api().remove(MISSING_ID).expect(404);
  });

  it('answers 409 for a duplicate name on create and update', async () => {
    await createItem('Taken');
    const { id } = await createItem('Free');

    const response = await api().create({ name: 'Taken' }).expect(409);
    await api().update(id, { name: 'Taken' }).expect(409);

    expect(response.body).toEqual({
      status: false,
      code: 409,
      message: 'An item with this name already exists',
      data: null,
    });
  });

  it('lets the database enforce unique names under concurrency', async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => api().create({ name: 'Race' })),
    );

    const statuses = responses
      .map(({ status }) => status)
      .sort((a, b) => a - b);
    expect(statuses).toEqual([201, ...Array.from({ length: 9 }, () => 409)]);
    expect((await api().list()).body.data.total).toBe(1);
  });

  it('paginates newest first with a total', async () => {
    for (const name of ['A', 'B', 'C']) await createItem(name);

    const { body } = await api().list('?limit=2&offset=1').expect(200);

    expect(body.data).toMatchObject({ total: 3, limit: 2, offset: 1 });
    expect(body.data.items.map((item: { name: string }) => item.name)).toEqual([
      'B',
      'A',
    ]);
  });

  it.each([
    '?limit=abc&offset=abc',
    '?limit=1.5&offset=1e999',
    '?limit=1&limit=2&offset[gt]=1',
    '?offset=99999999999999999999',
  ])('ignores unsafe pagination values: %s', async (query) => {
    const { body } = await api().list(query).expect(200);

    expect(body.data).toMatchObject({ limit: 20, offset: 0 });
  });

  it('seeds sample data only once', async () => {
    await expect(seedItems(app)).resolves.toEqual({ created: 3, skipped: 0 });
    await expect(seedItems(app)).resolves.toEqual({ created: 0, skipped: 3 });
    expect((await api().list()).body.data.total).toBe(3);
  });
});
