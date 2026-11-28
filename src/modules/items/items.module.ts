import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Redis } from 'ioredis';
import type { Repository } from 'typeorm';
import type { AppConfig } from '../../config/app-config.module';
import { RedisFailureLogger } from '../../infrastructure/redis/redis-failure-logger';
import { REDIS_CLIENT } from '../../infrastructure/redis/redis.tokens';
import { Clock, CLOCK } from '../../shared/kernel/clock';
import { ID_GENERATOR, IdGenerator } from '../../shared/kernel/id-generator';
import { ITEM_CACHE, ItemCache } from './application/ports/item.cache';
import {
  ITEM_REPOSITORY,
  ItemRepository,
} from './application/ports/item.repository';
import { CreateItemUseCase } from './application/use-cases/create-item.use-case';
import { DeleteItemUseCase } from './application/use-cases/delete-item.use-case';
import { GetItemUseCase } from './application/use-cases/get-item.use-case';
import { ListItemsUseCase } from './application/use-cases/list-items.use-case';
import { UpdateItemUseCase } from './application/use-cases/update-item.use-case';
import { RedisItemCache } from './infrastructure/cache/redis-item.cache';
import { ItemOrmEntity } from './infrastructure/persistence/item.orm-entity';
import { TypeOrmItemRepository } from './infrastructure/persistence/typeorm-item.repository';
import { ItemController } from './presentation/item.controller';

// Composition root: the only place that knows which adapter fills each port.
// Use cases are built by factories, so they need no Nest decorators.
@Module({
  imports: [TypeOrmModule.forFeature([ItemOrmEntity])],
  controllers: [ItemController],
  providers: [
    {
      provide: ITEM_REPOSITORY,
      inject: [getRepositoryToken(ItemOrmEntity)],
      useFactory: (rows: Repository<ItemOrmEntity>) =>
        new TypeOrmItemRepository(rows),
    },
    {
      provide: ITEM_CACHE,
      inject: [REDIS_CLIENT, RedisFailureLogger, ConfigService],
      useFactory: (
        redis: Redis,
        failures: RedisFailureLogger,
        config: AppConfig,
      ) =>
        new RedisItemCache(
          redis,
          failures,
          config.get('ITEMS_CACHE_TTL_SECONDS', { infer: true }),
        ),
    },
    {
      provide: CreateItemUseCase,
      inject: [ITEM_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (items: ItemRepository, clock: Clock, ids: IdGenerator) =>
        new CreateItemUseCase(items, clock, ids),
    },
    {
      provide: ListItemsUseCase,
      inject: [ITEM_REPOSITORY],
      useFactory: (items: ItemRepository) => new ListItemsUseCase(items),
    },
    {
      provide: GetItemUseCase,
      inject: [ITEM_REPOSITORY, ITEM_CACHE],
      useFactory: (items: ItemRepository, cache: ItemCache) =>
        new GetItemUseCase(items, cache),
    },
    {
      provide: UpdateItemUseCase,
      inject: [ITEM_REPOSITORY, ITEM_CACHE, CLOCK],
      useFactory: (items: ItemRepository, cache: ItemCache, clock: Clock) =>
        new UpdateItemUseCase(items, cache, clock),
    },
    {
      provide: DeleteItemUseCase,
      inject: [ITEM_REPOSITORY, ITEM_CACHE],
      useFactory: (items: ItemRepository, cache: ItemCache) =>
        new DeleteItemUseCase(items, cache),
    },
  ],
})
export class ItemsModule {}
