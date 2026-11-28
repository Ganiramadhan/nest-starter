export interface UnitOfWork {
  /** One transaction; rolls back on throw. Nested calls join it. */
  run<T>(work: () => Promise<T>): Promise<T>;
}

export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
