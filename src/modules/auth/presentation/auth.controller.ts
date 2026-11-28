import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
} from '../../../shared/http/api-docs.decorators';
import { Public } from '../../../shared/http/auth.decorators';
import { AuthRateLimit } from '../../../shared/http/rate-limit.module';
import { ResponseMessage } from '../../../shared/http/response-message.decorator';
import { LoginUseCase } from '../application/use-cases/login.use-case';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import { RefreshSessionUseCase } from '../application/use-cases/refresh-session.use-case';
import { RegisterUseCase } from '../application/use-cases/register.use-case';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenResponse, toTokenResponse } from './token.response';

const {
  BAD_REQUEST,
  CONFLICT,
  CREATED,
  INTERNAL_SERVER_ERROR,
  OK,
  TOO_MANY_REQUESTS,
  UNAUTHORIZED,
} = HttpStatus;

@ApiTags('Auth')
@ApiErrors(BAD_REQUEST, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR)
@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUser: RegisterUseCase,
    private readonly loginUser: LoginUseCase,
    private readonly refreshSession: RefreshSessionUseCase,
    private readonly logoutSession: LogoutUseCase,
  ) {}

  @Post('register')
  @AuthRateLimit()
  @ResponseMessage('Account created successfully')
  @ApiOperation({ summary: 'Create an account with the `user` role' })
  @ApiEnvelope(TokenResponse, { status: CREATED })
  @ApiErrors(CONFLICT)
  async register(@Body() body: RegisterDto) {
    return toTokenResponse(await this.registerUser.execute(body));
  }

  @Post('login')
  @HttpCode(OK)
  @AuthRateLimit()
  @ResponseMessage('Logged in successfully')
  @ApiOperation({ summary: 'Exchange credentials for tokens' })
  @ApiEnvelope(TokenResponse)
  @ApiErrors(UNAUTHORIZED)
  async login(@Body() body: LoginDto) {
    return toTokenResponse(
      await this.loginUser.execute(body.email, body.password),
    );
  }

  @Post('refresh')
  @HttpCode(OK)
  @AuthRateLimit()
  @ResponseMessage('Tokens refreshed successfully')
  @ApiOperation({ summary: 'Exchange a refresh token. Each works once' })
  @ApiEnvelope(TokenResponse)
  @ApiErrors(UNAUTHORIZED)
  async refresh(@Body() body: RefreshTokenDto) {
    return toTokenResponse(
      await this.refreshSession.execute(body.refreshToken),
    );
  }

  @Post('logout')
  @HttpCode(OK)
  @ResponseMessage('Logged out successfully')
  @ApiOperation({ summary: 'End the login of a refresh token' })
  @ApiEnvelope()
  async logout(@Body() body: RefreshTokenDto): Promise<void> {
    await this.logoutSession.execute(body.refreshToken);
  }
}
