// Public API of the items module. Code outside it imports only from here.
import type { INestApplicationContext } from '@nestjs/common';
import { CreateItemUseCase } from './application/use-cases/create-item.use-case';
import { seedSampleItems, SeedResult } from './infrastructure/seed/item.seeder';

export { ItemsModule } from './items.module';

export function seedItems(app: INestApplicationContext): Promise<SeedResult> {
  return seedSampleItems(app.get(CreateItemUseCase));
}
