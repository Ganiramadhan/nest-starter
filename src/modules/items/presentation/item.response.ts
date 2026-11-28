import { ApiProperty } from '@nestjs/swagger';
import type { Item } from '../domain/item';

export class ItemResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;
}

/** The API contract, kept apart from the domain entity. */
export function toItemResponse(item: Item): ItemResponse {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}
