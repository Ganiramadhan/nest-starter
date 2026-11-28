import { jest } from '@jest/globals';
import {
  Body,
  Controller,
  Get,
  InternalServerErrorException,
  Logger,
  Post,
} from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { IsString } from 'class-validator';
import request from 'supertest';
import { DomainError } from './shared/kernel/domain-error';
import { toPaginatedResult } from './shared/http/pagination';
import { ResponseMessage } from './shared/http/response-message.decorator';
import { createTestApp } from './testing/create-test-app';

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

  @Get('list')
  list() {
    return toPaginatedResult(
      { items: [1, 2], page: 1, limit: 10, total: 5 },
      (id) => ({ id }),
    );
  }

  @Get('conflict')
  conflict(): never {
    throw new ProbeConflictError('Probe already exists');
  }

  @Get('crash')
  crash(): never {
    throw new Error('connection string postgres://user:hunter2@db');
  }

  @Get('explicit-crash')
  explicitCrash(): never {
    throw new InternalServerErrorException('password is hunter2');
  }
}

describe('shared application setup', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [ProbeController] });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  it('wraps a successful response and transforms the body', async () => {
    const response = await request(server())
      .post('/api/v1/probe')
      .send({ label: 'a' })
      .expect(201);

    expect(response.body).toEqual({
      status: true,
      code: 201,
      message: 'Probe created',
      data: { label: 'a', isDto: true },
    });
  });

  it('puts the items of a list in data and the page in meta', async () => {
    const response = await request(server())
      .get('/api/v1/probe/list')
      .expect(200);

    expect(response.body).toEqual({
      status: true,
      code: 200,
      message: 'Request successful',
      data: [{ id: 1 }, { id: 2 }],
      meta: {
        page: 1,
        limit: 10,
        total: 5,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    });
  });

  it('lists validation errors and rejects unknown properties', async () => {
    const response = await request(server())
      .post('/api/v1/probe')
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
    const response = await request(server())
      .get('/api/v1/probe/conflict')
      .expect(409);

    expect(response.body).toEqual({
      status: false,
      code: 409,
      message: 'Probe already exists',
      data: null,
    });
  });

  it('keeps errors raised by Fastify in the same envelope', async () => {
    const response = await request(server())
      .post('/api/v1/probe')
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

  it.each(['crash', 'explicit-crash'])(
    'never exposes the details of a server error (%s)',
    async (route) => {
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});

      const response = await request(server())
        .get(`/api/v1/probe/${route}`)
        .expect(500);

      expect(response.body).toEqual({
        status: false,
        code: 500,
        message: 'Internal server error',
        data: null,
      });
      expect(error).toHaveBeenCalled();
      error.mockRestore();
    },
  );
});
