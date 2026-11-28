import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalButNotNull } from '../../../../shared/http/validation.decorators';
import { ROLES } from '../../../../shared/kernel/role';
import type { Role } from '../../../../shared/kernel/role';
import { EMAIL_MAX_LENGTH, USER_NAME_MAX_LENGTH } from '../../domain/user';

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptionalButNotNull()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email?: string;

  @ApiPropertyOptional()
  @IsOptionalButNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(USER_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ enum: ROLES })
  @IsOptionalButNotNull()
  @IsIn(ROLES)
  role?: Role;

  @ApiPropertyOptional()
  @IsOptionalButNotNull()
  @IsBoolean()
  isActive?: boolean;
}
