import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { IsOptionalButNotNull } from '../../../../shared/http/validation.decorators';
import { ROLES } from '../../../../shared/kernel/role';
import type { Role } from '../../../../shared/kernel/role';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../domain/password';
import { EMAIL_MAX_LENGTH, USER_NAME_MAX_LENGTH } from '../../domain/user';

export class CreateUserDto {
  @ApiProperty({ example: 'grace@example.com' })
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email: string;

  @ApiProperty({ example: 'Grace Hopper' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(USER_NAME_MAX_LENGTH)
  name: string;

  @ApiProperty({ format: 'password' })
  @IsString()
  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH)
  password: string;

  @ApiPropertyOptional({ enum: ROLES, default: 'user' })
  @IsOptionalButNotNull()
  @IsIn(ROLES)
  role?: Role;
}
