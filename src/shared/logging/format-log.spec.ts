import { formatLog } from './format-log';

describe('formatLog', () => {
  it('writes an event followed by key=value pairs', () => {
    expect(formatLog('cache_miss', { key: 'a', attempts: 2 })).toBe(
      'cache_miss key=a attempts=2',
    );
  });

  it('quotes values that would break the format', () => {
    expect(formatLog('failed', { reason: 'a b\nc=d', empty: '' })).toBe(
      'failed reason="a b\\nc=d" empty=""',
    );
  });
});
