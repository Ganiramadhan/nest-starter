import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  configureApplication,
  createApplicationOptions,
  createFastifyAdapter,
} from '../../src/app.setup';
import { validateEnv } from '../../src/config/env';
import { seedAdmin } from '../../src/modules/users';
import { CLOCK } from '../../src/shared/kernel/clock';

/** Advances one second per call, so ordering by time is deterministic. */
function tickingClock() {
  let time = Date.now();
  return { now: () => new Date((time += 1_000)) };
}

/** The real application, built the same way as in `main.ts`. */
export async function startApp(
  variables: Record<string, string> = {},
): Promise<NestFastifyApplication> {
  if (!process.env.DB_DATABASE?.startsWith('nest_starter_e2e_')) {
    // Guards against running specs against a real database.
    throw new Error('Run e2e tests with `pnpm run test:e2e`');
  }
  const env = validateEnv({ ...process.env, ...variables });
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register(env)],
  })
    .overrideProvider(CLOCK)
    .useValue(tickingClock())
    .compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(env),
    createApplicationOptions(env),
  );
  await configureApplication(app, env);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
}

export const uniqueEmail = () => `${randomUUID()}@example.com`;
export const PASSWORD = 'e2e-password-123';

export async function signUp(
  app: NestFastifyApplication,
  email = uniqueEmail(),
): Promise<Session> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({ email, name: 'E2E user', password: PASSWORD })
    .expect(201);
  return response.body.data as Session;
}

export async function signIn(
  app: NestFastifyApplication,
  email: string,
  password = PASSWORD,
): Promise<Session> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);
  return response.body.data as Session;
}

export async function signInAsAdmin(
  app: NestFastifyApplication,
): Promise<Session> {
  const email = uniqueEmail();
  await seedAdmin(app, { email, password: PASSWORD });
  return signIn(app, email);
}

export const bearer = (session: Session) => ({
  Authorization: `Bearer ${session.accessToken}`,
});
