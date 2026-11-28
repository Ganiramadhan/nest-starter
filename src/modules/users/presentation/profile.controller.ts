import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
} from '../../../shared/http/api-docs.decorators';
import { CurrentUser } from '../../../shared/http/auth.decorators';
import { AuthRateLimit } from '../../../shared/http/rate-limit.module';
import { ResponseMessage } from '../../../shared/http/response-message.decorator';
import type { Principal } from '../../../shared/kernel/principal';
import { ChangePasswordUseCase } from '../application/use-cases/change-password.use-case';
import { GetUserUseCase } from '../application/use-cases/get-user.use-case';
import { UpdateUserUseCase } from '../application/use-cases/update-user.use-case';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { toUserResponse, UserResponse } from './user.response';

const {
  BAD_REQUEST,
  CONFLICT,
  INTERNAL_SERVER_ERROR,
  OK,
  TOO_MANY_REQUESTS,
  UNAUTHORIZED,
} = HttpStatus;

/** What every signed-in user can do with their own account. */
@ApiTags('Profile')
@ApiBearerAuth()
@ApiErrors(UNAUTHORIZED, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR)
@Controller('users/me')
export class ProfileController {
  constructor(
    private readonly getUser: GetUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly changePassword: ChangePasswordUseCase,
  ) {}

  @Get()
  @ResponseMessage('Profile retrieved successfully')
  @ApiOperation({ summary: 'Get your own account' })
  @ApiEnvelope(UserResponse)
  async get(@CurrentUser() user: Principal) {
    return toUserResponse(await this.getUser.execute(user.id));
  }

  @Patch()
  @ResponseMessage('Profile updated successfully')
  @ApiOperation({ summary: 'Update your own name' })
  @ApiEnvelope(UserResponse)
  @ApiErrors(BAD_REQUEST, CONFLICT)
  async update(@CurrentUser() user: Principal, @Body() body: UpdateProfileDto) {
    return toUserResponse(
      await this.updateUser.execute(user.id, user.id, body),
    );
  }

  @Post('password')
  @HttpCode(OK)
  @AuthRateLimit()
  @ResponseMessage('Password changed successfully, log in again')
  @ApiOperation({ summary: 'Change your password and end every session' })
  @ApiEnvelope()
  @ApiErrors(BAD_REQUEST, CONFLICT)
  async password(
    @CurrentUser() user: Principal,
    @Body() body: ChangePasswordDto,
  ): Promise<void> {
    await this.changePassword.execute(user.id, body);
  }
}
