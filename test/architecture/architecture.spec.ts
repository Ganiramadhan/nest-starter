import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { findViolations } from './rules';

const SOURCE_ROOT = join(process.cwd(), 'src');

const sourceFiles = readdirSync(SOURCE_ROOT, {
  recursive: true,
  encoding: 'utf8',
})
  .map((path) => path.split(sep).join('/'))
  // Specs use test tooling, which the rules for production code forbid.
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.spec.ts'));

describe('architecture', () => {
  it('finds the source files it is meant to check', () => {
    expect(relative(process.cwd(), SOURCE_ROOT)).toBe('src');
    expect(sourceFiles.length).toBeGreaterThan(20);
    expect(sourceFiles.some((file) => file.startsWith('shared/kernel/'))).toBe(
      true,
    );
  });

  it('has no forbidden dependencies', () => {
    const violations = sourceFiles.flatMap((file) =>
      findViolations(file, readFileSync(join(SOURCE_ROOT, file), 'utf8')),
    );

    expect(violations).toEqual([]);
  });
});

// Proves that the checker above is able to fail.
describe('architecture rules', () => {
  const domain = 'modules/orders/domain/order.ts';
  const application = 'modules/orders/application/use-cases/pay.ts';

  it.each([
    [domain, "import { Injectable } from '@nestjs/common';"],
    [domain, "import { Entity } from 'typeorm';"],
    [domain, "import { IsString } from 'class-validator';"],
    [domain, "import { randomUUID } from 'node:crypto';"],
    [domain, "import type { Pay } from '../application/use-cases/pay';"],
    [domain, "import { User } from '../../users';"],
    [application, "import type { FastifyReply } from 'fastify';"],
    [application, "import type { Redis } from 'ioredis';"],
    [application, "import { plainToInstance } from 'class-transformer';"],
    [application, "import { NotFoundException } from '@nestjs/common';"],
    [application, "export * from '../../infrastructure/order.repository';"],
    [application, "const orm = await import('typeorm');"],
    [application, "const orm = require('typeorm');"],
    [application, "import { x } from '../../../../shared/http/pagination';"],
    ['shared/kernel/clock.ts', "import { Logger } from '@nestjs/common';"],
    ['shared/kernel/clock.ts', "import { x } from '../http/pagination';"],
    ['shared/http/filter.ts', "import { x } from '../../modules/orders';"],
    [
      'shared/http/filter.ts',
      "import { x } from '../../infrastructure/redis';",
    ],
    ['infrastructure/redis/a.ts', "import { x } from '../../modules/orders';"],
    [
      'modules/orders/presentation/order.controller.ts',
      "import { Repo } from '../infrastructure/order.repository';",
    ],
    [
      'modules/orders/infrastructure/order.repository.ts',
      "import { Dto } from '../presentation/dto/order.dto';",
    ],
    [
      'modules/orders/infrastructure/gateway.ts',
      "import { User } from '../../users/domain/user';",
    ],
    [
      'modules/orders/orders.module.ts',
      "import { UsersModule } from '../users/users.module';",
    ],
    ['seed.ts', "import { x } from './modules/orders/domain/order';"],
    [
      'modules/orders/presentation/order.controller.ts',
      "import { Repository } from 'typeorm';",
    ],
    [
      'modules/orders/presentation/order.controller.ts',
      "import { Redis } from 'ioredis';",
    ],
    [
      'modules/orders/presentation/order.controller.ts',
      "import { x } from '../../../infrastructure/redis/redis.tokens';",
    ],
    ['modules/orders/services/order.service.ts', 'export const x = 1;'],
    ['modules/orders/order.service.ts', 'export const x = 1;'],
  ])('rejects in %s: %s', (file, source) => {
    expect(findViolations(file, source)).toHaveLength(1);
  });

  it.each([
    [domain, "import { Money } from './money';"],
    [domain, "import { DomainError } from '../../../shared/kernel/error';"],
    [application, "import { Order } from '../../domain/order';"],
    [application, "import type { OrderRepository } from '../ports/orders';"],
    [
      'modules/orders/infrastructure/order.repository.ts',
      "import { Repository } from 'typeorm';",
    ],
    [
      'modules/orders/infrastructure/gateway.ts',
      "import { GetUser } from '../../users';",
    ],
    ['app.module.ts', "import { OrdersModule } from './modules/orders';"],
    ['modules/orders/index.ts', "export * from './orders.module';"],
    [
      'modules/health/health.service.ts',
      "import { DataSource } from 'typeorm';",
    ],
  ])('allows in %s: %s', (file, source) => {
    expect(findViolations(file, source)).toEqual([]);
  });
});
