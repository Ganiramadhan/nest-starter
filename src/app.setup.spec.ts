import { jest } from '@jest/globals';
import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { configureApplication, createFastifyAdapter } from './app.setup';
import { DomainError } from './shared/kernel/domain-error';
import { ResponseMessage } from './shared/http/response-message.decorator';

class ProbeDto {
  @IsString()
  label: string;
}

class ProbeConflictError extends DomainError {
  readonly kind = 'conflict';
}

@Controller('probe')
class ProbeController {
  @Post()
  @ResponseMessage('Probe created')
  create(@Body() body: ProbeDto) {
    return { label: body.label, isDto: body instanceof ProbeDto };
  }

  @Get('conflict')
  conflict(): never {
    throw new ProbeConflictError('Probe already exists');
  }

  @Get('crash')
  crash(): never {
    throw new Error('connection string postgres://user:hunter2@db');
  }
}

describe('shared application setup', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      createFastifyAdapter(),
    );
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  it('wraps a successful response and transforms the body', async () => {
    const response = await request(server())
      .post('/probe')
      .send({ label: 'a' })
      .expect(201);

    expect(response.body).toEqual({
      status: true,
      code: 201,
      message: 'Probe created',
      data: { label: 'a', isDto: true },
    });
  });

  it('lists validation errors and rejects unknown properties', async () => {
    const response = await request(server())
      .post('/probe')
      .send({ label: 1, extra: true })
      .expect(400);

    expect(response.body).toEqual({
      status: false,
      code: 400,
      message: 'Validation failed',
      data: null,
      errors: expect.arrayContaining([
        'property extra should not exist',
        'label must be a string',
      ]),
    });
  });

  it('maps a domain error to its HTTP status', async () => {
    const response = await request(server()).get('/probe/conflict').expect(409);

    expect(response.body).toEqual({
      status: false,
      code: 409,
      message: 'Probe already exists',
      data: null,
    });
  });

  it('keeps errors raised by Fastify in the same envelope', async () => {
    const response = await request(server())
      .post('/probe')
      .set('Content-Type', 'application/json')
      .send('{broken')
      .expect(400);

    expect(response.body).toMatchObject({
      status: false,
      code: 400,
      data: null,
    });
  });

  it('wraps unknown routes', async () => {
    const response = await request(server()).get('/missing').expect(404);

    expect(response.body).toMatchObject({ status: false, code: 404 });
  });

  it('never exposes the details of an unexpected error', async () => {
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    const response = await request(server()).get('/probe/crash').expect(500);

    expect(response.body).toEqual({
      status: false,
      code: 500,
      message: 'Internal server error',
      data: null,
    });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
