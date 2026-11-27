export interface ApiResponse<T> {
  status: boolean;
  code: number;
  message: string;
  data: T | null;
  /** Field-level details, present only on validation errors. */
  errors?: string[];
}
