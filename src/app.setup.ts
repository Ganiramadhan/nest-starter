import type { IncomingMessage } from 'node:http';
import { NestApplicationOptions, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, Reflector } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import type { Env } from './config/env';
import { ApiExceptionFilter } from './shared/http/api-exception.filter';
import {
  registerRequestContext,
  registerRequestLogging,
} from './shared/http/request-hooks';
import { REQUEST_ID_HEADER, resolveRequestId } from './shared/http/request-id';
import { ResponseInterceptor } from './shared/http/response.interceptor';
import { AppLogger } from './shared/logging/app-logger';

// Shared by main.ts and the tests, so all of them run the same application.

export function createFastifyAdapter(): FastifyAdapter {
  return new FastifyAdapter({
    // The incoming header is validated here instead of being trusted as is.
    requestIdHeader: false,
    genReqId: (request: IncomingMessage) =>
      resolveRequestId(request.headers[REQUEST_ID_HEADER]),
  });
}

/** Passed when the app is created, so startup messages use the same format. */
export function createApplicationOptions(env: Env): NestApplicationOptions {
  return {
    logger: new AppLogger({
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
      colors: !env.NO_COLOR,
    }),
  };
}

export function configureApplication(app: NestFastifyApplication): void {
  registerRequestContext(app);
  registerRequestLogging(app);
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
