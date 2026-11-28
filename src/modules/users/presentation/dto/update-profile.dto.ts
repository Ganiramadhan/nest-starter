import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalButNotNull } from '../../../../shared/http/validation.decorators';
import { USER_NAME_MAX_LENGTH } from '../../domain/user';

// Deliberately narrow: users must not edit their own email, role, or status.
export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptionalButNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(USER_NAME_MAX_LENGTH)
  name?: string;
}
