import { jest } from '@jest/globals';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { IsInt } from 'class-validator';
import request from 'supertest';
import {
  configureApplication,
  createApplicationOptions,
  createFastifyAdapter,
} from './app.setup';
import { validateEnv } from './config/env';
import { getRequestId } from './shared/logging/request-context';

class DelayDto {
  @IsInt()
  delayMs: number;
}

@Controller('probe')
class ProbeController {
  private readonly logger = new Logger('Probe');

  @Post()
  async wait(@Body() { delayMs }: DelayDto) {
    const before = getRequestId();
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    this.logger.log(`probe_done owner=${before}`);
    return { before, after: getRequestId() };
  }

  @Get('crash')
  crash(): never {
    throw new Error('boom');
  }
}

describe('request ID', () => {
  let app: NestFastifyApplication;
  let output: string[];

  beforeAll(async () => {
    const options = createApplicationOptions(
      validateEnv({ LOG_FORMAT: 'json' }),
    );
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      createFastifyAdapter(),
      options,
    );
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    output = [];
    for (const stream of [process.stdout, process.stderr]) {
      jest.spyOn(stream, 'write').mockImplementation((chunk) => {
        output.push(String(chunk));
        return true;
      });
    }
  });

  afterEach(() => jest.restoreAllMocks());

  const server = () => app.getHttpServer();
  const logEntries = () =>
    output
      .join('')
      .split('\n')
      .filter((line) => line.startsWith('{'))
      .map(
        (line) => JSON.parse(line) as { message: string; requestId?: string },
      );

  it('keeps a valid incoming ID', async () => {
    const response = await request(server())
      .get('/missing')
      .set('x-request-id', 'client-id-1');

    expect(response.headers['x-request-id']).toBe('client-id-1');
  });

  it.each(['has space', 'x'.repeat(129), 'quote"d'])(
    'replaces the invalid ID %j',
    async (invalid) => {
      const response = await request(server())
        .get('/missing')
        .set('x-request-id', invalid);

      expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    },
  );

  it('does not mix up IDs between concurrent requests with a body', async () => {
    const ids = Array.from({ length: 40 }, (_, index) => `concurrent-${index}`);
    // Later requests finish first, so their async work interleaves.
    const responses = await Promise.all(
      ids.map((id, index) =>
        request(server())
          .post('/probe')
          .set('x-request-id', id)
          .send({ delayMs: ids.length - index }),
      ),
    );

    responses.forEach((response, index) => {
      expect(response.headers['x-request-id']).toBe(ids[index]);
      expect(response.body.data).toEqual({
        before: ids[index],
        after: ids[index],
      });
    });

    const done = logEntries().filter((entry) =>
      entry.message.startsWith('probe_done'),
    );
    expect(done).toHaveLength(ids.length);
    for (const entry of done) {
      expect(entry.message).toBe(`probe_done owner=${entry.requestId}`);
    }
  });

  it('keeps the ID when the body arrives after the headers', async () => {
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;

    const send = (id: string, delayMs: number) =>
      new Promise<unknown>((resolve, reject) => {
        const body = JSON.stringify({ delayMs: 5 });
        const outgoing = httpRequest(
          {
            host: '127.0.0.1',
            port,
            method: 'POST',
            path: '/probe',
            headers: {
              'content-type': 'application/json',
              'content-length': Buffer.byteLength(body),
              'x-request-id': id,
            },
          },
          (incoming) => {
            let text = '';
            incoming.on('data', (chunk) => (text += String(chunk)));
            incoming.on('end', () => resolve(JSON.parse(text).data));
          },
        );
        outgoing.on('error', reject);
        outgoing.write(body.slice(0, 5));
        setTimeout(() => outgoing.end(body.slice(5)), delayMs);
      });

    const ids = Array.from({ length: 10 }, (_, index) => `slow-body-${index}`);
    const results = await Promise.all(
      ids.map((id, index) => send(id, 60 - index * 5)),
    );

    expect(results).toEqual(ids.map((id) => ({ before: id, after: id })));
  });

  it('adds the ID to the error log and the request log', async () => {
    await request(server())
      .get('/probe/crash?token=secret')
      .set('x-request-id', 'crash-1')
      .expect(500);
    // The request line is written after the response has been sent.
    await new Promise((resolve) => setImmediate(resolve));

    const entries = logEntries().filter(
      (entry) => entry.requestId === 'crash-1',
    );
    expect(entries.map((entry) => entry.message)).toEqual([
      'boom',
      expect.stringMatching(
        /^request method=GET path=\/probe\/crash status=500 duration=\d+ms$/,
      ),
    ]);
    expect(output.join('')).not.toContain('secret');
  });
});
