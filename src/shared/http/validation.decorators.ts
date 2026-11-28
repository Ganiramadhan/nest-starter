import { ValidateIf } from 'class-validator';

/** Unlike `@IsOptional()`, rejects `null`. */
export const IsOptionalButNotNull = () =>
  ValidateIf((_object, value) => value !== undefined);
