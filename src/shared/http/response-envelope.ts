import type { PaginationMeta } from './pagination';

export interface ResponseEnvelope<T> {
  status: boolean;
  code: number;
  message: string;
  data: T | null;
  /** Only on lists. */
  meta?: PaginationMeta;
  /** Only on validation errors. */
  errors?: string[];
}
