export interface Pagination {
  limit: number;
  offset: number;
}

export interface Page<T> extends Pagination {
  items: T[];
  total: number;
}
