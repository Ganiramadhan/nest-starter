import { Body, Controller, Get, HttpStatus, Post } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import request from 'supertest';
import { ApiEnvelope, ApiErrors } from './shared/http/api-docs.decorators';
import { RateLimitModule } from './shared/http/rate-limit.module';
import { createTestApp } from './testing/create-test-app';

class ProbeDto {
  @ApiProperty()
  @IsString()
  label: string;
}

@Controller('probe')
class ProbeController {
  @Get()
  @ApiEnvelope(ProbeDto, { paginated: true })
  list() {
    return [];
  }

  @Post()
  @ApiEnvelope(ProbeDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  create(@Body() body: ProbeDto) {
    return body;
  }
}

describe('security, versioning, and API docs', () => {
  let app: NestFastifyApplication;

  afterEach(async () => {
    await app.close();
  });

  const start = async (variables: Record<string, string> = {}) => {
    app = await createTestApp(
      {
        imports: [RateLimitModule.register({ max: 3, ttlSeconds: 60 })],
        controllers: [ProbeController],
      },
      { LOG_LEVEL: 'fatal', ...variables },
    );
    return app.getHttpServer();
  };

  it('serves routes only under the prefix and version', async () => {
    const server = await start();

    await request(server).get('/api/v1/probe').expect(200);
    await request(server).get('/probe').expect(404);
    await request(server).get('/api/probe').expect(404);
  });

  it('sets security headers', async () => {
    const response = await request(await start()).get('/api/v1/probe');

    expect(response.headers['content-security-policy']).toContain(
      "default-src 'self'",
    );
    expect(response.headers['content-security-policy']).not.toContain(
      'upgrade-insecure-requests',
    );
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['strict-transport-security']).toBeDefined();
  });

  it('sends no CORS headers unless origins are configured', async () => {
    const response = await request(await start())
      .get('/api/v1/probe')
      .set('Origin', 'https://app.test');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows only the configured origins, including PATCH', async () => {
    const server = await start({ CORS_ORIGINS: 'https://app.test' });
    const preflight = (origin: string) =>
      request(server)
        .options('/api/v1/probe')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'PATCH');

    const allowed = await preflight('https://app.test').expect(204);
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://app.test',
    );
    expect(allowed.headers['access-control-allow-methods']).toContain('PATCH');

    const denied = await preflight('https://other.test');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('limits requests and answers with the envelope', async () => {
    const server = await start();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await request(server).get('/api/v1/probe').expect(200);
    }

    const response = await request(server).get('/api/v1/probe').expect(429);

    expect(response.body).toEqual({
      status: false,
      code: 429,
      message: 'Too many requests',
      data: null,
    });
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('ignores X-Forwarded-For from a client that is not a trusted proxy', async () => {
    const server = await start({ TRUST_PROXY: '10.0.0.0/8' });
    const from = (ip: string) =>
      request(server).get('/api/v1/probe').set('X-Forwarded-For', ip);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await from(`6.6.6.${attempt}`).expect(200);
    }
    await from('6.6.6.9').expect(429);
  });

  it('cannot be bypassed by forging addresses before a trusted proxy', async () => {
    const server = await start({ TRUST_PROXY: 'loopback' });
    // The proxy appends the address it saw to whatever the client sent.
    const through = (forged: string, client: string) =>
      request(server)
        .get('/api/v1/probe')
        .set('X-Forwarded-For', `${forged}, ${client}`);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await through(`6.6.6.${attempt}`, '203.0.113.9').expect(200);
    }
    await through('6.6.6.9', '203.0.113.9').expect(429);
    await through('6.6.6.9', '203.0.113.10').expect(200);
  });

  it('rejects a body larger than the limit', async () => {
    const server = await start({ BODY_LIMIT_BYTES: '1024' });

    const response = await request(server)
      .post('/api/v1/probe')
      .send({ label: 'x'.repeat(2_000) })
      .expect(413);

    expect(response.body).toMatchObject({ status: false, code: 413 });
  });

  it('serves Swagger UI and documents the envelope', async () => {
    const server = await start();

    await request(server).get('/api/docs').expect(200);
    await request(server).get('/api/docs/swagger-ui-bundle.js').expect(200);
    const { body } = await request(server).get('/api/docs-json').expect(200);

    const created = body.paths['/api/v1/probe'].post.responses;
    expect(
      created['201'].content['application/json'].schema.properties.data,
    ).toEqual({ allOf: [{ $ref: '#/components/schemas/ProbeDto' }] });
    expect(
      created['400'].content['application/json'].schema.properties,
    ).toHaveProperty('errors');
    expect(body.components.schemas).toHaveProperty('ProbeDto');

    const listed =
      body.paths['/api/v1/probe'].get.responses['200'].content[
        'application/json'
      ].schema;
    expect(listed.required).toContain('meta');
    expect(listed.properties.data).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/ProbeDto' },
    });
    expect(listed.properties.meta).toEqual({
      $ref: '#/components/schemas/PaginationMeta',
    });
    expect(
      Object.keys(body.components.schemas.PaginationMeta.properties),
    ).toEqual([
      'page',
      'limit',
      'total',
      'totalPages',
      'hasNext',
      'hasPrevious',
    ]);
  });

  it('can disable the API docs', async () => {
    const server = await start({ SWAGGER_ENABLED: 'false' });

    await request(server).get('/api/docs').expect(404);
    await request(server).get('/api/docs-json').expect(404);
  });
});
