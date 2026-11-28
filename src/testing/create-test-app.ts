import type { ModuleMetadata } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import {
  configureApplication,
  createApplicationOptions,
  createFastifyAdapter,
} from '../app.setup';
import { validateEnv } from '../config/env';

/** Boots test controllers with the same setup as the real application. */
export async function createTestApp(
  metadata: ModuleMetadata,
  variables: Record<string, string> = {},
): Promise<NestFastifyApplication> {
  const env = validateEnv({
    NODE_ENV: 'test',
    JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
    ...variables,
  });
  const moduleRef = await Test.createTestingModule(metadata).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(env),
    createApplicationOptions(env),
  );
  await configureApplication(app, env);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
