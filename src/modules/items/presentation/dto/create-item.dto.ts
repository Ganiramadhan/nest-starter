import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalButNotNull } from '../../../../shared/http/validation.decorators';
import {
  ITEM_DESCRIPTION_MAX_LENGTH,
  ITEM_NAME_MAX_LENGTH,
} from '../../domain/item';

export class CreateItemDto {
  @ApiProperty({ example: 'Desk lamp', maxLength: ITEM_NAME_MAX_LENGTH })
  @IsString()
  @IsNotEmpty()
  @MaxLength(ITEM_NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    example: 'Adjustable lamp with warm light',
    maxLength: ITEM_DESCRIPTION_MAX_LENGTH,
  })
  @IsOptionalButNotNull()
  @IsString()
  @MaxLength(ITEM_DESCRIPTION_MAX_LENGTH)
  description?: string;
}
