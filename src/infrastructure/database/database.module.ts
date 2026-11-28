import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env';
import { TransactionModule } from './transaction.module';
import { createTypeOrmOptions } from './typeorm.options';

@Module({})
export class DatabaseModule {
  static register(env: Env): DynamicModule {
    const options = createTypeOrmOptions(env);
    return {
      module: DatabaseModule,
      imports: [
        TransactionModule,
        TypeOrmModule.forRoot({
          ...options,
          // Not set for the migration CLI: a migration may need longer.
          extra: {
            ...options.extra,
            statement_timeout: env.DB_TIMEOUT_MS,
            idle_in_transaction_session_timeout: env.DB_TIMEOUT_MS,
          },
          autoLoadEntities: true,
        }),
      ],
    };
  }
}
