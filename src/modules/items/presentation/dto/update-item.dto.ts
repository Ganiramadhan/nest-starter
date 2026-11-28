import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalButNotNull } from '../../../../shared/http/validation.decorators';
import {
  ITEM_DESCRIPTION_MAX_LENGTH,
  ITEM_NAME_MAX_LENGTH,
} from '../../domain/item';

// Written out instead of using `PartialType`, which would also accept `null`.
export class UpdateItemDto {
  @ApiPropertyOptional({ maxLength: ITEM_NAME_MAX_LENGTH })
  @IsOptionalButNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ITEM_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    maxLength: ITEM_DESCRIPTION_MAX_LENGTH,
    description: 'Send an empty string to clear it',
  })
  @IsOptionalButNotNull()
  @IsString()
  @MaxLength(ITEM_DESCRIPTION_MAX_LENGTH)
  description?: string;
}
