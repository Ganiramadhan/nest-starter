export interface Pagination {
  /** Starts at 1. */
  page: number;
  limit: number;
}

export interface Page<T> extends Pagination {
  items: T[];
  total: number;
}
