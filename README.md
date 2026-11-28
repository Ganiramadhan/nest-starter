# nest-starter

NestJS API template with Clean Architecture, ready for authentication, user
management, and deployment.

**Stack:** Node.js 24, NestJS 12, Fastify, TypeORM, PostgreSQL 17, Redis 8, pnpm.

## Features

- **Architecture:** four layers per module, enforced by tests; `UnitOfWork` port
  for transactions
- **Auth:** JWT access tokens, rotating refresh tokens with reuse detection,
  `admin` and `user` roles
- **Security:** Redis rate limiting (in-memory fallback), security headers,
  CORS, validated input and environment
- **Operations:** migrations, health checks, request IDs, text or JSON logs,
  Docker image
- **Quality:** unit, architecture, and end-to-end tests; Swagger UI

## Quick start

You need Node.js 24, pnpm 10, and Docker.

```bash
git clone https://github.com/Ganiramadhan/nest-starter.git my-service
cd my-service && rm -rf .git && git init

node scripts/init-project.mjs my-service  # names the project, creates .env
corepack enable && pnpm install
docker compose up -d --wait
pnpm run migration:run
pnpm run start:dev
```

Swagger UI is at <http://localhost:3000/api/docs>, and readiness at
<http://localhost:3000/health/ready>.

- To keep the name `nest-starter`, run `pnpm run init:project` instead. Rename
  only once, on a fresh copy, then rewrite this README and add a `LICENSE`.
- For a first administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`,
  then run `pnpm run seed`.

## API

| Method and path under `/api/v1`             | Access    |
| ------------------------------------------- | --------- |
| `POST /auth/register`, `/login`, `/refresh` | public    |
| `POST /auth/logout`                         | public    |
| `GET`, `PATCH /users/me`                    | signed in |
| `POST /users/me/password`                   | signed in |
| `GET`, `POST /users`                        | admin     |
| `GET`, `PATCH`, `DELETE /users/{id}`        | admin     |

- Routes need `Authorization: Bearer <accessToken>` unless marked `@Public()`.
  Restrict them with `@Roles(['admin'])`; read the caller with `@CurrentUser()`.
- Each refresh token works once. Reusing one ends all of the user's sessions, so
  clients must not refresh twice with the same token.
- Role, status, and password changes apply immediately. After logout, the access
  token still works until it expires.
- Every response is `{ status, code, message, data }`, plus `errors` on
  validation failure.

### Pagination

Lists accept `page` (default 1) and `limit` (default 10, at most 100).
Out-of-range values are clamped and invalid ones fall back to the default. A
page past the end returns an empty `data`.

```json
{
  "status": true,
  "code": 200,
  "message": "Users retrieved successfully",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

For a new list, return `toPaginatedResult(page, toResponse)` from the controller,
document it with `@ApiPaginationQuery()` and
`@ApiEnvelope(Model, { paginated: true })`, and read the query with
`parsePagination(page, limit)`.

## Configuration

[`.env.example`](.env.example) lists every variable with its default; empty
means default. Only `JWT_SECRET` (at least 32 characters) is required. The app
refuses to start on an invalid value. Rules are in `src/config/env.ts`.

| Variable                | Notes                                                                     |
| ----------------------- | ------------------------------------------------------------------------- |
| `CORS_ORIGINS`          | Comma-separated origins or `*`; empty turns CORS off                      |
| `TRUST_PROXY`           | Proxy IPs, CIDRs, `loopback`, `linklocal`, `uniquelocal`; `true` rejected |
| `SWAGGER_ENABLED`       | Empty: off in production, on elsewhere                                    |
| `RATE_LIMIT_MAX`        | Per IP and route in each window; `0` turns off all limits                 |
| `AUTH_RATE_LIMIT_MAX`   | Register, login, refresh, password change                                 |
| `DB_SSL`                | TLS with certificate verification                                         |
| `DB_TIMEOUT_MS`         | Cancels longer statements and idle transactions; `0` turns it off         |
| `DB_MIGRATIONS_RUN`     | Migrate at startup; use with a single instance only                       |
| `REDIS_KEY_PREFIX`      | Unique per application on a shared Redis                                  |
| `DB_PORT`, `REDIS_PORT` | 5442 and 6392; with `REDIS_PORT`, update `REDIS_URL` too                  |

The app keeps running without Redis: each instance then counts rate limits on
its own, and readiness reports `degraded`.

## Scripts

| Command (`pnpm run …`)              | Purpose                                      |
| ----------------------------------- | -------------------------------------------- |
| `start:dev`, `start:debug`          | Run with reload                              |
| `build`, `start:prod`               | Compile and run                              |
| `check`                             | Lint, types, format, build, unit, arch tests |
| `test:e2e`                          | End-to-end tests (needs `docker compose up`) |
| `format`                            | Format with Prettier                         |
| `migration:generate <path>`         | Create a migration from entity changes       |
| `migration:run`, `migration:revert` | Apply or revert migrations                   |
| `seed`                              | Create the administrator                     |

## Architecture

```
src/
  modules/<name>/   domain, application, infrastructure, presentation
  shared/           kernel (pure TypeScript), http, logging
  infrastructure/   database, migrations, transactions, Redis
  config/           environment schema
test/               architecture rules and end-to-end tests
```

| Layer            | Contains                    | May use                                |
| ---------------- | --------------------------- | -------------------------------------- |
| `domain`         | Entities, rules, errors     | itself, `shared/kernel`                |
| `application`    | Use cases, ports            | `domain`, itself, `shared/kernel`      |
| `infrastructure` | Database and other adapters | anything but `presentation`            |
| `presentation`   | Controllers, DTOs, guards   | no `infrastructure` or storage clients |

Modules reach each other only through `index.ts`. `pnpm run test:arch` enforces
these rules. Only technical modules listed in `FLAT_MODULES`, such as `health`,
may skip the layers.

### Add a module

Copy the shape of `src/modules/users`:

1. `domain/`: entities, and errors that extend `DomainError` (never HTTP errors).
2. `application/`: ports, and one use case per action, without decorators.
3. `infrastructure/`: `*.orm-entity.ts`, mapper, and repository.
4. `presentation/`: DTOs and controller, documented with `@ApiBearerAuth()`,
   `@ApiEnvelope`, and `@ApiErrors`.
5. `<name>.module.ts` wires providers with factories; `index.ts` is the public
   API. Import the module in `app.module.ts`.
6. Run `pnpm run migration:generate src/infrastructure/database/migrations/<Name>`,
   add tests, then `check` and `test:e2e`.

### Transactions and concurrency

Inject `UNIT_OF_WORK` and wrap related writes in `unitOfWork.run()`. Throwing
inside rolls back. Repositories must ask `TransactionManager` for their TypeORM
repository on every call; one kept in a field ignores the transaction. Keep slow
work outside.

| To protect                           | Use                                | Example                |
| ------------------------------------ | ---------------------------------- | ---------------------- |
| Uniqueness                           | Unique constraint → domain error   | user email             |
| Read, change, save of one record     | `revision` column, 409 on conflict | user update            |
| A rule across records                | Advisory lock in a unit of work    | `requireAdministrator` |
| Writes that depend on another record | Hold it against deletion           | `lockSessions`         |

Take advisory locks with `TransactionManager.lock()`, which fails outside a unit
of work. Take locks in the same order everywhere to avoid deadlocks.

## Testing

Unit tests (`*.spec.ts`) and architecture tests need no services. End-to-end
tests use real PostgreSQL and Redis, in a temporary database that is dropped
afterwards; the `DB_*` user must be allowed to create databases.

## Docker

```bash
docker compose --profile app up -d --build --wait   # app, database, and Redis
docker compose --profile app exec app node dist/seed.js
docker compose --profile app down
```

This is for trying the production image locally.

## Before production

- Use a new `JWT_SECRET`, a strong `DB_PASSWORD`, TLS, and `TRUST_PROXY` behind
  a proxy. Set `DB_SSL=true` across untrusted networks.
- Sign-up is public and reveals whether an email is registered. Remove
  `register` if only administrators should create accounts.
- Not included: email verification, password reset, "log out everywhere", and
  account lockout. IP rate limits do not stop distributed guessing.
