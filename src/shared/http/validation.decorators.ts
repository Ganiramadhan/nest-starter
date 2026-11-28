import { ValidateIf } from 'class-validator';

/**
 * Lets a property be omitted but not be `null`. `@IsOptional()` accepts both,
 * which lets `null` reach a column that does not allow it.
 */
export const IsOptionalButNotNull = () =>
  ValidateIf((_object, value) => value !== undefined);
