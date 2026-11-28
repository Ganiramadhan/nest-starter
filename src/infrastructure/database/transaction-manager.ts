import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import type { UnitOfWork } from '../../shared/kernel/unit-of-work';

/** Ask for the repository on every call; a stored one ignores transactions. */
@Injectable()
export class TransactionManager implements UnitOfWork {
  private readonly active = new AsyncLocalStorage<EntityManager>();

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.active.getStore()) return work();
    return this.dataSource.transaction((manager) =>
      this.active.run(manager, work),
    );
  }

  get manager(): EntityManager {
    return this.active.getStore() ?? this.dataSource.manager;
  }

  /**
   * Waits for an exclusive lock on `key`, held until the transaction ends.
   * Outside one, PostgreSQL would release it at once, so that is an error.
   */
  async lock(key: string): Promise<void> {
    const transaction = this.active.getStore();
    if (!transaction) {
      throw new Error(`Lock "${key}" needs an active unit of work`);
    }
    await transaction.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [key],
    );
  }

  repository<T extends ObjectLiteral>(entity: EntityTarget<T>): Repository<T> {
    return this.manager.getRepository(entity);
  }
}
