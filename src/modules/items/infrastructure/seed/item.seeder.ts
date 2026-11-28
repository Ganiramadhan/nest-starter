import type { CreateItemUseCase } from '../../application/use-cases/create-item.use-case';
import { ItemNameTakenError } from '../../domain/item.errors';

const SAMPLE_ITEMS = [
  { name: 'Notebook', description: 'A5 notebook with dotted pages' },
  { name: 'Desk lamp', description: 'Adjustable lamp with warm light' },
  { name: 'Water bottle', description: 'Insulated, 750 ml' },
];

export interface SeedResult {
  created: number;
  skipped: number;
}

/** Idempotent: items whose name already exists are left untouched. */
export async function seedSampleItems(
  createItem: CreateItemUseCase,
): Promise<SeedResult> {
  const result: SeedResult = { created: 0, skipped: 0 };

  for (const sample of SAMPLE_ITEMS) {
    try {
      await createItem.execute(sample);
      result.created += 1;
    } catch (error) {
      if (!(error instanceof ItemNameTakenError)) throw error;
      result.skipped += 1;
    }
  }
  return result;
}
