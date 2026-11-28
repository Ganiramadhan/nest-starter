# nest-starter

A NestJS starter with Clean Architecture, JWT authentication, and user
management, running on Fastify, PostgreSQL, and Redis.

## Features

- Feature modules with enforced dependency rules, checked by architecture tests
- JWT access tokens, rotating refresh tokens with reuse detection, and two roles
  (`admin`, `user`)
- User management for administrators, and a profile API for every user
- One response envelope for success and error responses
- Validated environment: the app refuses to start on a bad configuration
- TypeORM with migrations; Redis that the app can run without
- Request IDs, one log line per request, text or JSON logs
- Security headers, CORS, rate limiting, body size limit
- `/api/v1` routes, Swagger UI, liveness and readiness checks
- Unit, architecture, and end-to-end tests, Docker image, GitHub Actions
- An `items` module as a CRUD example you can remove

## Quick start

You need Node.js 24, pnpm 10, and Docker.

```bash
corepack enable
pnpm install
cp .env.example .env
openssl rand -base64 48      # paste the output after JWT_SECRET= in .env
```

To create the first administrator, also set `ADMIN_EMAIL` and `ADMIN_PASSWORD`
in `.env`. Then:

```bash
docker compose up -d --wait  # PostgreSQL on 5442, Redis on 6392
pnpm run migration:run
pnpm run seed                # administrator and sample items; safe to repeat
pnpm run start:dev
```

- API: <http://localhost:3000/api/v1>
- Swagger UI: <http://localhost:3000/api/docs>
- Health: <http://localhost:3000/health/ready>

## Authentication

Every route requires `Authorization: Bearer <accessToken>` unless it is marked
`@Public()`.

| Method and path                             | Access    | Purpose                            |
| ------------------------------------------- | --------- | ---------------------------------- |
| `POST /api/v1/auth/register`                | public    | Create an account with role `user` |
| `POST /api/v1/auth/login`                   | public    | Get an access and a refresh token  |
| `POST /api/v1/auth/refresh`                 | public    | Exchange a refresh token           |
| `POST /api/v1/auth/logout`                  | public    | End the session of a refresh token |
| `GET`, `PATCH /api/v1/users/me`             | signed in | Read your account, rename yourself |
| `POST /api/v1/users/me/password`            | signed in | Change your password               |
| `GET`, `POST /api/v1/users`                 | admin     | List and create users              |
| `GET`, `PATCH`, `DELETE /api/v1/users/{id}` | admin     | Read, update, delete a user        |
| `/api/v1/items`                             | signed in | Example CRUD                       |

```bash
curl -s http://localhost:3000/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"your-password"}'
```

How it behaves:

- The access token is a JWT (HS256) that lasts `JWT_ACCESS_TTL_SECONDS`.
- The refresh token is a random string. The database stores only its SHA-256
  hash. Each token works once. Reusing one ends every session of that user, so
  clients must not send two refresh requests with the same token.
- The account is checked on every request. Deactivation, deletion, role changes,
  and password changes take effect immediately.
- Passwords are hashed with Node's built-in scrypt.
- Logout ends the refresh session. The access token stays valid until it expires.
- Administrators cannot delete, deactivate, or change the role of themselves.

Use these decorators from `src/shared/http/auth.decorators.ts` in controllers:
`@Public()`, `@Roles(['admin'])`, and `@CurrentUser()`.

Before going to production, decide on these:

- Sign-up is open to anyone, and it reveals whether an email is registered.
  Remove `register` from `AuthController` if accounts should be created only by
  administrators.
- There is no email verification, password reset, or account lockout.
- Two administrators who demote each other at the same moment could leave no
  administrator. To recover, run the seeder with a new `ADMIN_EMAIL`.

## Environment variables

`.env` is read at startup and never overrides real environment variables. Empty
values count as unset. Defaults are defined only in `src/config/env.ts`.

| Variable                  | Default                            | Description                                                               |
| ------------------------- | ---------------------------------- | ------------------------------------------------------------------------- |
| `NODE_ENV`                | `development`                      | `development`, `test`, or `production`                                    |
| `HOST`                    | `0.0.0.0`                          | Listen address                                                            |
| `PORT`                    | `3000`                             | Listen port                                                               |
| `JWT_SECRET`              | **required**                       | Signing secret, at least 32 characters                                    |
| `JWT_ACCESS_TTL_SECONDS`  | `900`                              | Access token lifetime, 60 to 86400                                        |
| `REFRESH_TOKEN_TTL_DAYS`  | `30`                               | Refresh token lifetime, 1 to 365                                          |
| `ADMIN_EMAIL`             | none                               | Administrator created by the seeder                                       |
| `ADMIN_PASSWORD`          | none                               | Set together with `ADMIN_EMAIL`, 8 to 128 characters                      |
| `CORS_ORIGINS`            | empty (CORS off)                   | Comma-separated origins, or `*`                                           |
| `RATE_LIMIT_MAX`          | `100`                              | Requests per client and route per window; `0` turns off all rate limiting |
| `AUTH_RATE_LIMIT_MAX`     | `10`                               | Limit for register, login, refresh, and password change                   |
| `RATE_LIMIT_TTL_SECONDS`  | `60`                               | Rate limit window                                                         |
| `BODY_LIMIT_BYTES`        | `1048576`                          | Largest accepted request body                                             |
| `TRUST_PROXY`             | `false`                            | Read the client IP from `X-Forwarded-For`. Enable only behind a proxy     |
| `SWAGGER_ENABLED`         | `false` in production, else `true` | Serve `/api/docs`                                                         |
| `LOG_LEVEL`               | `log`                              | `fatal`, `error`, `warn`, `log`, `debug`, `verbose`                       |
| `LOG_FORMAT`              | `json` in production, else `text`  | Log output format                                                         |
| `NO_COLOR`                | empty                              | Any value turns colors off                                                |
| `DB_HOST`                 | `localhost`                        | PostgreSQL host                                                           |
| `DB_PORT`                 | `5442`                             | PostgreSQL port (also the Compose host port)                              |
| `DB_USERNAME`             | `postgres`                         | PostgreSQL user                                                           |
| `DB_PASSWORD`             | `postgres`                         | PostgreSQL password. Change it outside local development                  |
| `DB_DATABASE`             | `nest_starter`                     | Database name                                                             |
| `DB_MIGRATIONS_RUN`       | `false`                            | Run pending migrations at startup                                         |
| `DB_LOG_QUERIES`          | `false`                            | Log every SQL statement, without parameters                               |
| `DB_SLOW_QUERY_MS`        | `200`                              | Slow query threshold; `0` turns it off                                    |
| `REDIS_URL`               | `redis://localhost:6392`           | Redis connection URL                                                      |
| `ITEMS_CACHE_TTL_SECONDS` | `60`                               | Cache lifetime of the example module; `0` turns it off                    |

Docker Compose also reads `COMPOSE_PROJECT_NAME` (default `nest-starter`, which
prefixes container and volume names), `REDIS_PORT` (default `6392`; update
`REDIS_URL` to match), and `APP_PORT` (default `3000`).

## Scripts

| Command                                         | Description                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm run start:dev`                            | Run with reload on change                                          |
| `pnpm run start:debug`                          | Same, with the Node inspector                                      |
| `pnpm run start`                                | Run once through the Nest CLI                                      |
| `pnpm run build`                                | Compile to `dist/`                                                 |
| `pnpm run start:prod`                           | Run the compiled app                                               |
| `pnpm run seed` / `seed:prod`                   | Seed, with / without building first                                |
| `pnpm run migration:generate <path>`            | Create a migration from entity changes                             |
| `pnpm run migration:run` / `migration:run:prod` | Apply migrations, with / without building first                    |
| `pnpm run migration:revert`                     | Revert the latest migration                                        |
| `pnpm run lint`                                 | Lint with oxlint                                                   |
| `pnpm run typecheck`                            | Type check sources and tests                                       |
| `pnpm run format` / `format:check`              | Format / check with Prettier                                       |
| `pnpm run test` / `test:watch` / `test:cov`     | Unit tests                                                         |
| `pnpm run test:arch`                            | Architecture tests                                                 |
| `pnpm run test:e2e`                             | End-to-end tests                                                   |
| `pnpm run check`                                | Lint, type check, format check, build, unit and architecture tests |

## Project structure

```
src/
  main.ts            Startup
  app.module.ts      Root module
  app.setup.ts       HTTP setup shared by main.ts and the tests
  seed.ts            Initial data
  config/            Environment schema and loading
  shared/
    kernel/          Pure TypeScript contracts: errors, clock, IDs, pagination, roles
    http/            Envelope, error filter, decorators, request ID, rate limit
    logging/         Logger and request context
  infrastructure/    Database (and migrations), Redis, system clock and IDs
  modules/
    auth/            Login, tokens, guards
    users/           Accounts and user management
    items/           Example module
    health/          Liveness and readiness
  testing/           Helper for HTTP-level unit tests
test/
  architecture/      Dependency rules
  e2e/               End-to-end tests and their runner
```

## Clean Architecture

A feature module has four layers and a composition root. Arrows show what each
part may import:

```
 presentation ──► application ──► domain ──► shared/kernel
                       ▲             ▲
 infrastructure ───────┴─────────────┘

 <name>.module.ts wires all of them together
```

| Layer            | Contains                                                  | May import                                          |
| ---------------- | --------------------------------------------------------- | --------------------------------------------------- |
| `domain`         | Entities, business rules, domain errors                   | its own `domain`, `shared/kernel`                   |
| `application`    | One use case per action, ports                            | its own `domain` and `application`, `shared/kernel` |
| `infrastructure` | TypeORM, Redis, and other adapters, ORM entities, mappers | anything except `presentation`                      |
| `presentation`   | Controllers, DTOs, guards, response mappers               | anything except `infrastructure`                    |

- `domain`, `application`, and `shared/kernel` use an allow list: no packages
  and no Node APIs at all.
- A module reaches another only through its `index.ts`. For example, `auth` has
  its own `AccountDirectory` port, and an adapter fills it using the public API
  of `users`.
- `shared`, `config`, and `src/infrastructure` never import a feature module.
- Use cases have no decorators. The module builds them with factory providers.
- Use cases throw domain errors, never HTTP exceptions.
- ORM entities are separate from domain entities. (`Session` is a plain record,
  so its mapping is trivial.)

`pnpm run test:arch` reads every import, including `import type`, `export from`,
`import()`, and `require()`, and fails on a violation. The rules are in
`test/architecture/rules.ts`. Spec files are not checked.

Simple technical modules, such as `health`, do not need every layer.

## Adding a module

Copy the shape of `src/modules/items`. For a module called `orders`:

1. `domain/`: the entity with its rules, and errors that extend `DomainError`
   with a `kind` (`invalid`, `unauthorized`, `forbidden`, `not_found`,
   `conflict`).
2. `application/ports/`: an interface and a token for each outside dependency.
3. `application/use-cases/`: one class per action. Test them with in-memory
   ports in `application/testing/`.
4. `infrastructure/`: an `*.orm-entity.ts` file (the CLI finds entities by this
   suffix), a mapper, and the adapters.
5. `presentation/`: DTOs, a response mapper, and a controller. Document routes
   with `@ApiEnvelope` and `@ApiErrors`, and add `@ApiBearerAuth()`.
6. `orders.module.ts`: register the ORM entity and a factory for each provider.
7. `index.ts`: export only what other code may use.
8. Import the module in `src/app.module.ts`.
9. Create and apply the migration:

   ```bash
   pnpm run migration:generate src/infrastructure/database/migrations/CreateOrders
   pnpm run format
   pnpm run migration:run
   ```

10. Add `test/e2e/orders.e2e-spec.ts`, then run `pnpm run check` and
    `pnpm run test:e2e`.

## Removing the `items` module

1. Delete `src/modules/items/`, `test/e2e/items.e2e-spec.ts`, and
   `src/infrastructure/database/migrations/1795801081470-CreateItems.ts`.
2. In `src/app.module.ts`, remove the `ItemsModule` import and entry.
3. In `src/seed.ts`, remove the `seedItems` import and the sample data block.
4. Remove `ITEMS_CACHE_TTL_SECONDS` from `src/config/env.ts`, `.env.example`,
   and this README.
5. Run `pnpm run format`, `pnpm run check`, and `pnpm run test:e2e`.

A database that already ran the migration keeps its `items` table. Drop the
table by hand, or recreate a disposable development database.

`SystemModule` and Redis stay: authentication and health checks use them.

## Responses and errors

```json
{
  "status": true,
  "code": 200,
  "message": "Item retrieved successfully",
  "data": {}
}
```

Set the message with `@ResponseMessage('...')`. Lists return
`{ "items": [], "total": 0, "limit": 20, "offset": 0 }` in `data`.

`limit` is 1 to 100 (default 20) and `offset` starts at 0. Values that are not
safe integers are ignored, and out-of-range values are clamped.

Errors use the same envelope. `errors` appears only when validation fails:

```json
{
  "status": false,
  "code": 400,
  "message": "Validation failed",
  "data": null,
  "errors": ["name should not be empty"]
}
```

| Source                                                                           | Status                       |
| -------------------------------------------------------------------------------- | ---------------------------- |
| Domain error `invalid` / `unauthorized` / `forbidden` / `not_found` / `conflict` | 400 / 401 / 403 / 404 / 409  |
| Nest `HttpException`                                                             | its status                   |
| Fastify 4xx, such as malformed JSON or a large body                              | its status                   |
| Rate limit                                                                       | 429                          |
| Anything unexpected                                                              | 500, `Internal server error` |

The details of a 500 are only logged. Unknown body properties are rejected, and
`null` is rejected for optional fields.

## Logging

- One line per request:
  `request method=GET path=/api/v1/items status=200 duration=4ms`. Query strings
  and bodies are not logged. Successful `/health/*` requests are skipped.
- Send `x-request-id` (1 to 128 characters of `A-Z a-z 0-9 . _ : -`) or one is
  generated. It is returned in the response and added to log entries written
  while the request is handled.
- Events use the `event key=value` form. `LOG_FORMAT=json` writes one JSON object
  per line, with `requestId` as a field.
- Slow and failed queries are logged without parameters. PostgreSQL messages
  that quote a rejected value are replaced.
- Redis warnings appear at most once every 30 seconds. Redis and health status
  are logged at startup.

## Health and Redis

| Endpoint            | Result                                                         |
| ------------------- | -------------------------------------------------------------- |
| `GET /health/live`  | 200 while the process can serve requests                       |
| `GET /health/ready` | 200 `ok`; 200 `degraded` without Redis; 503 without PostgreSQL |

Health routes have no prefix, need no token, and are not rate limited.

Without Redis the app starts and keeps working; only caching stops. The item
cache is best effort: a failed invalidation, or a read that races a write, can
serve a stale item until `ITEMS_CACHE_TTL_SECONDS` passes.

Rate limit counters live in memory, so each instance counts separately and they
reset on restart. Limits apply per client IP and route, and only to routes that
exist. Configure a shared throttler storage before running several instances.

## Testing

- **Unit tests** (`*.spec.ts` next to the code) need no database or Redis. Some
  start a small Fastify app with test controllers.
- **Architecture tests** check the dependency rules.
- **End-to-end tests** run the real app on PostgreSQL and Redis:

  ```bash
  docker compose up -d --wait
  pnpm run test:e2e
  ```

  The runner creates a temporary database, migrates it, uses Redis database
  index 15, and drops the database afterwards. It connects using your `DB_*`
  settings, and that user needs permission to create databases. Extra arguments
  go to Jest.

Jest runs with `--experimental-vm-modules` because NestJS 12 is published as ES
modules. `test/jest.setup.ts` loads Nest first so that CommonJS packages can
require it under Jest.

## Migrations

`synchronize` is always off, so the schema changes only through migrations. The
CLI uses `src/infrastructure/database/data-source.ts` from the compiled output
and validates the same environment as the app, `JWT_SECRET` included. Review a
generated migration before committing it. An end-to-end test fails when the
entities and migrations differ.

## Docker

`docker compose up -d --wait` starts only PostgreSQL and Redis. Ports are bound
to `127.0.0.1`.

The `Dockerfile` builds a multi-stage production image that runs as the `node`
user and has a health check. To run it with Compose, set `JWT_SECRET` in `.env`:

```bash
docker compose --profile app up -d --build --wait
docker compose --profile app exec app node dist/seed.js   # needs ADMIN_* in .env
docker compose --profile app down
```

The `app` service reads `.env`, but always sets `NODE_ENV=production`, runs
migrations at startup, and connects to the Compose PostgreSQL and Redis. In
production the seeder creates only the administrator, not sample items.

Outside Compose, apply migrations with the image before starting it, or set
`DB_MIGRATIONS_RUN=true` on a single instance:

```bash
docker build -t nest-starter .
docker run --rm --env-file production.env nest-starter \
  node node_modules/typeorm/cli.js migration:run -d dist/infrastructure/database/data-source.js
```

Here `production.env` is a file you provide. Terminate TLS in front of the app.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests:
install with a frozen lockfile, lint, type check, format check, build, unit
tests, architecture tests, and end-to-end tests against PostgreSQL and Redis
service containers.
