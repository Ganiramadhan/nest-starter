import { applyDecorators } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import type { Pagination } from '../kernel/pagination';

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// Query values come straight from the client and can be strings, arrays, or
// objects. Anything that is not a safe integer falls back to the default.
function toSafeInteger(value: unknown, fallback: number): number {
  if (typeof value !== 'string' || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

export function parsePagination(limit: unknown, offset: unknown): Pagination {
  return {
    limit: Math.min(
      Math.max(toSafeInteger(limit, DEFAULT_LIMIT), 1),
      MAX_LIMIT,
    ),
    offset: Math.max(toSafeInteger(offset, 0), 0),
  };
}

export function ApiPaginationQuery() {
  return applyDecorators(
    ApiQuery({
      name: 'limit',
      required: false,
      schema: {
        type: 'integer',
        default: DEFAULT_LIMIT,
        minimum: 1,
        maximum: MAX_LIMIT,
      },
    }),
    ApiQuery({
      name: 'offset',
      required: false,
      schema: { type: 'integer', default: 0, minimum: 0 },
    }),
  );
}
