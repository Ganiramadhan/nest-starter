import { parsePagination, toPaginatedResult } from './pagination';

describe('parsePagination', () => {
  it('uses the defaults when nothing is given', () => {
    expect(parsePagination(undefined, undefined)).toEqual({
      page: 1,
      limit: 10,
    });
  });

  it('clamps values to the allowed range', () => {
    expect(parsePagination('-5', '1000')).toEqual({ page: 1, limit: 100 });
    expect(parsePagination('7', '0')).toEqual({ page: 7, limit: 1 });
  });

  it('keeps the number of skipped rows a safe integer', () => {
    const { page, limit } = parsePagination(
      String(Number.MAX_SAFE_INTEGER),
      '100',
    );

    expect(Number.isSafeInteger((page - 1) * limit)).toBe(true);
  });

  it.each([
    'abc',
    '1.5',
    '',
    ' ',
    '1e999',
    '99999999999999999999',
    ['1', '2'],
    { gt: '1' },
  ])('ignores the unsafe value %j', (value) => {
    expect(parsePagination(value, value)).toEqual({ page: 1, limit: 10 });
  });
});

describe('toPaginatedResult', () => {
  const meta = (page: number, limit: number, total: number) =>
    toPaginatedResult({ items: [], page, limit, total }, String).meta;

  it('maps every item', () => {
    const result = toPaginatedResult(
      { items: [1, 2], page: 1, limit: 10, total: 2 },
      (item) => `#${item}`,
    );

    expect(result.items).toEqual(['#1', '#2']);
  });

  it.each([
    // page, limit, total, totalPages, hasNext, hasPrevious
    [1, 10, 5, 1, false, false],
    [1, 10, 10, 1, false, false],
    [1, 10, 11, 2, true, false],
    [2, 10, 11, 2, false, true],
    [2, 5, 15, 3, true, true],
    [1, 10, 0, 0, false, false],
    [9, 10, 11, 2, false, true],
  ])(
    'describes page %i of limit %i with %i rows',
    (page, limit, total, totalPages, hasNext, hasPrevious) => {
      expect(meta(page, limit, total)).toEqual({
        page,
        limit,
        total,
        totalPages,
        hasNext,
        hasPrevious,
      });
    },
  );
});
