import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, Reflector } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ApiExceptionFilter } from './shared/http/api-exception.filter';
import { ResponseInterceptor } from './shared/http/response.interceptor';

// Shared by main.ts and the e2e tests, so both run the same application.

export function createFastifyAdapter(): FastifyAdapter {
  return new FastifyAdapter();
}

export function configureApplication(app: NestFastifyApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)));
  app.useGlobalFilters(
    new ApiExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );
  app.enableShutdownHooks();
}
