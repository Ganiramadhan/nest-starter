import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env';
import { createTypeOrmOptions } from './typeorm.options';

@Module({})
export class DatabaseModule {
  static register(env: Env): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [
        TypeOrmModule.forRoot({
          ...createTypeOrmOptions(env),
          autoLoadEntities: true,
        }),
      ],
    };
  }
}
