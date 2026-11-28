import { parsePagination } from './pagination';

describe('parsePagination', () => {
  it('uses the defaults when nothing is given', () => {
    expect(parsePagination(undefined, undefined)).toEqual({
      limit: 20,
      offset: 0,
    });
  });

  it('clamps values to the allowed range', () => {
    expect(parsePagination('1000', '-5')).toEqual({ limit: 100, offset: 0 });
    expect(parsePagination('0', '7')).toEqual({ limit: 1, offset: 7 });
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
    expect(parsePagination(value, value)).toEqual({ limit: 20, offset: 0 });
  });
});
