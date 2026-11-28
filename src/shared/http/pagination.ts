import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiQuery } from '@nestjs/swagger';
import type { Page, Pagination } from '../kernel/pagination';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
// Keeps the number of skipped rows a safe integer.
const MAX_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / MAX_LIMIT);

export class PaginationMeta {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: DEFAULT_LIMIT })
  limit: number;

  @ApiProperty({ example: 5 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;

  @ApiProperty({ example: false })
  hasNext: boolean;

  @ApiProperty({ example: false })
  hasPrevious: boolean;
}

/** The response interceptor turns this into `data` and `meta`. */
export class PaginatedResult<T> {
  constructor(
    readonly items: T[],
    readonly meta: PaginationMeta,
  ) {}
}

export function toPaginatedResult<T, R>(
  { items, total, page, limit }: Page<T>,
  toResponse: (item: T) => R,
): PaginatedResult<R> {
  const totalPages = Math.ceil(total / limit);
  return new PaginatedResult(
    items.map((item) => toResponse(item)),
    {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    },
  );
}

// Query values may be strings, arrays, or objects.
function toSafeInteger(value: unknown, fallback: number): number {
  if (typeof value !== 'string' || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 1), max);

export function parsePagination(page: unknown, limit: unknown): Pagination {
  return {
    page: clamp(toSafeInteger(page, 1), MAX_PAGE),
    limit: clamp(toSafeInteger(limit, DEFAULT_LIMIT), MAX_LIMIT),
  };
}

export function ApiPaginationQuery() {
  return applyDecorators(
    ApiQuery({
      name: 'page',
      required: false,
      schema: { type: 'integer', default: 1, minimum: 1 },
    }),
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
  );
}
