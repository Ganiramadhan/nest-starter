import type { IncomingMessage } from 'node:http';
import fastifyHelmet from '@fastify/helmet';
import {
  NestApplicationOptions,
  RequestMethod,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { HttpAdapterHost, Reflector } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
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

export const API_PREFIX = 'api';
export const DOCS_PATH = 'api/docs';

/** Served at the root, without the API prefix and version. */
const UNPREFIXED_ROUTES = ['health/live', 'health/ready'];

export function createFastifyAdapter(env: Env): FastifyAdapter {
  return new FastifyAdapter({
    bodyLimit: env.BODY_LIMIT_BYTES,
    trustProxy: env.TRUST_PROXY,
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

export async function configureApplication(
  app: NestFastifyApplication,
  env: Env,
): Promise<void> {
  registerRequestContext(app);
  registerRequestLogging(app);
  await registerSecurity(app, env);

  app.setGlobalPrefix(API_PREFIX, {
    exclude: UNPREFIXED_ROUTES.map((path) => ({
      path,
      method: RequestMethod.GET,
    })),
  });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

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

  if (env.SWAGGER_ENABLED) setUpApiDocs(app);
  app.enableShutdownHooks();
}

async function registerSecurity(
  app: NestFastifyApplication,
  env: Env,
): Promise<void> {
  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      // Upgrading requests to HTTPS would break Swagger UI over plain HTTP.
      // HTTPS is enforced where TLS terminates.
      directives: { upgradeInsecureRequests: null },
    },
  });

  if (env.CORS_ORIGINS.length === 0) return;
  app.enableCors({
    origin: env.CORS_ORIGINS.includes('*') ? '*' : env.CORS_ORIGINS,
    // The plugin only allows GET, HEAD, and POST by default.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    exposedHeaders: [REQUEST_ID_HEADER, 'retry-after'],
  });
}

function setUpApiDocs(app: NestFastifyApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Nest Starter API')
    .setDescription(
      'Every response uses the { status, code, message, data } envelope.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(DOCS_PATH, app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
