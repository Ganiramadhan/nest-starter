import { Logger } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { formatLog } from '../logging/format-log';
import { runWithRequestContext } from '../logging/request-context';
import { REQUEST_ID_HEADER } from './request-id';

/** Echoes the request ID and makes it available to everything that logs. */
export function registerRequestContext(app: NestFastifyApplication): void {
  const fastify = app.getHttpAdapter().getInstance();

  fastify.addHook('onRequest', (request, reply, done) => {
    void reply.header(REQUEST_ID_HEADER, request.id);
    runWithRequestContext({ requestId: request.id }, done);
  });
}

/** One line per request. Query strings and bodies are never logged. */
export function registerRequestLogging(app: NestFastifyApplication): void {
  const logger = new Logger('HTTP');

  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onResponse', (request, reply, done) => {
      const path = request.url.split('?')[0];
      const status = reply.statusCode;
      // Successful health probes are frequent and say nothing new.
      if (path.startsWith('/health/') && status < 400) return done();

      const line = formatLog('request', {
        method: request.method,
        path,
        status,
        duration: `${Math.round(reply.elapsedTime)}ms`,
      });

      runWithRequestContext({ requestId: request.id }, () => {
        if (status >= 500) logger.error(line);
        else if (status >= 400) logger.warn(line);
        else logger.log(line);
      });
      done();
    });
}
