import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { TypeOrmQueryLogger } from './typeorm-query.logger';

describe('TypeOrmQueryLogger', () => {
  const select = 'SELECT *\n  FROM "things"\n  WHERE "id" = $1';
  let log: jest.SpiedFunction<Logger['log']>;
  let warn: jest.SpiedFunction<Logger['warn']>;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it('logs normal queries only when enabled', () => {
    new TypeOrmQueryLogger().logQuery(select);
    expect(log).not.toHaveBeenCalled();

    new TypeOrmQueryLogger(true).logQuery(select);
    expect(log).toHaveBeenCalledWith(
      'query sql="SELECT * FROM \\"things\\" WHERE \\"id\\" = $1"',
    );
  });

  it('reports slow queries on one line', () => {
    new TypeOrmQueryLogger().logQuerySlow(350.6, 'SELECT 1');

    expect(warn).toHaveBeenCalledWith(
      'slow_query duration=351ms sql="SELECT 1"',
    );
  });

  it('truncates very long statements', () => {
    new TypeOrmQueryLogger().logQuerySlow(1, 'x'.repeat(2_000));

    expect(warn.mock.calls[0][0]).toContain(`sql=${'x'.repeat(1_000)}...`);
  });

  it('drops error messages that quote the rejected value', () => {
    const error = Object.assign(
      new Error('invalid input syntax for type integer: "secret"'),
      { code: '22P02' },
    );

    new TypeOrmQueryLogger().logQueryError(error, 'SELECT $1');

    expect(warn).toHaveBeenCalledWith(
      'query_failed code=22P02 reason="data exception" sql="SELECT $1"',
    );
  });
});
