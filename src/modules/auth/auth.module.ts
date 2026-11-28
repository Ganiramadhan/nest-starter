import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AppConfig } from '../../config/app-config.module';
import { TransactionManager } from '../../infrastructure/database/transaction-manager';
import { Clock, CLOCK } from '../../shared/kernel/clock';
import { ID_GENERATOR, IdGenerator } from '../../shared/kernel/id-generator';
import { UNIT_OF_WORK, UnitOfWork } from '../../shared/kernel/unit-of-work';
import {
  CreateUserUseCase,
  GetUserUseCase,
  HoldUserUseCase,
  UsersModule,
  VerifyCredentialsUseCase,
} from '../users';
import { ACCESS_TOKENS, AccessTokens } from './application/ports/access-tokens';
import {
  ACCOUNT_DIRECTORY,
  AccountDirectory,
} from './application/ports/account-directory';
import {
  REFRESH_TOKEN_GENERATOR,
  RefreshTokenGenerator,
} from './application/ports/refresh-token-generator';
import {
  SESSION_REPOSITORY,
  SessionRepository,
} from './application/ports/session.repository';
import { TokenIssuer } from './application/token-issuer';
import { AuthenticateUseCase } from './application/use-cases/authenticate.use-case';
import { LoginUseCase } from './application/use-cases/login.use-case';
import { LogoutUseCase } from './application/use-cases/logout.use-case';
import { PurgeExpiredSessionsUseCase } from './application/use-cases/purge-expired-sessions.use-case';
import { RefreshSessionUseCase } from './application/use-cases/refresh-session.use-case';
import { RegisterUseCase } from './application/use-cases/register.use-case';
import { UsersAccountDirectory } from './infrastructure/accounts/users-account-directory';
import { SessionCleanupJob } from './infrastructure/jobs/session-cleanup.job';
import { SessionOrmEntity } from './infrastructure/persistence/session.orm-entity';
import { TypeOrmSessionRepository } from './infrastructure/persistence/typeorm-session.repository';
import { JwtAccessTokens } from './infrastructure/tokens/jwt-access-tokens';
import { randomRefreshTokens } from './infrastructure/tokens/random-refresh-tokens';
import { AuthController } from './presentation/auth.controller';
import { JwtAuthGuard } from './presentation/jwt-auth.guard';
import { RolesGuard } from './presentation/roles.guard';

const DAY_MS = 86_400_000;

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([SessionOrmEntity]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: AppConfig) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    // Order matters: authentication first, then roles.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    {
      provide: SESSION_REPOSITORY,
      inject: [TransactionManager],
      useFactory: (database: TransactionManager) =>
        new TypeOrmSessionRepository(database),
    },
    {
      provide: ACCOUNT_DIRECTORY,
      inject: [
        CreateUserUseCase,
        GetUserUseCase,
        HoldUserUseCase,
        VerifyCredentialsUseCase,
      ],
      useFactory: (
        create: CreateUserUseCase,
        get: GetUserUseCase,
        hold: HoldUserUseCase,
        verify: VerifyCredentialsUseCase,
      ) => new UsersAccountDirectory(create, get, hold, verify),
    },
    {
      provide: ACCESS_TOKENS,
      inject: [JwtService, ConfigService],
      useFactory: (jwt: JwtService, config: AppConfig) =>
        new JwtAccessTokens(
          jwt,
          config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }),
        ),
    },
    { provide: REFRESH_TOKEN_GENERATOR, useValue: randomRefreshTokens },
    {
      provide: TokenIssuer,
      inject: [
        SESSION_REPOSITORY,
        ACCESS_TOKENS,
        REFRESH_TOKEN_GENERATOR,
        CLOCK,
        ID_GENERATOR,
        ConfigService,
      ],
      useFactory: (
        sessions: SessionRepository,
        accessTokens: AccessTokens,
        refreshTokens: RefreshTokenGenerator,
        clock: Clock,
        ids: IdGenerator,
        config: AppConfig,
      ) =>
        new TokenIssuer(
          sessions,
          accessTokens,
          refreshTokens,
          clock,
          ids,
          config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true }) * DAY_MS,
        ),
    },
    {
      provide: RegisterUseCase,
      inject: [ACCOUNT_DIRECTORY, TokenIssuer],
      useFactory: (accounts: AccountDirectory, tokens: TokenIssuer) =>
        new RegisterUseCase(accounts, tokens),
    },
    {
      provide: LoginUseCase,
      inject: [ACCOUNT_DIRECTORY, TokenIssuer],
      useFactory: (accounts: AccountDirectory, tokens: TokenIssuer) =>
        new LoginUseCase(accounts, tokens),
    },
    {
      provide: RefreshSessionUseCase,
      inject: [
        SESSION_REPOSITORY,
        ACCOUNT_DIRECTORY,
        REFRESH_TOKEN_GENERATOR,
        TokenIssuer,
        CLOCK,
        UNIT_OF_WORK,
      ],
      useFactory: (
        sessions: SessionRepository,
        accounts: AccountDirectory,
        refreshTokens: RefreshTokenGenerator,
        tokens: TokenIssuer,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) =>
        new RefreshSessionUseCase(
          sessions,
          accounts,
          refreshTokens,
          tokens,
          clock,
          unitOfWork,
        ),
    },
    {
      provide: LogoutUseCase,
      inject: [
        SESSION_REPOSITORY,
        ACCOUNT_DIRECTORY,
        REFRESH_TOKEN_GENERATOR,
        UNIT_OF_WORK,
      ],
      useFactory: (
        sessions: SessionRepository,
        accounts: AccountDirectory,
        refreshTokens: RefreshTokenGenerator,
        unitOfWork: UnitOfWork,
      ) => new LogoutUseCase(sessions, accounts, refreshTokens, unitOfWork),
    },
    {
      provide: PurgeExpiredSessionsUseCase,
      inject: [SESSION_REPOSITORY, CLOCK],
      useFactory: (sessions: SessionRepository, clock: Clock) =>
        new PurgeExpiredSessionsUseCase(sessions, clock),
    },
    {
      provide: SessionCleanupJob,
      inject: [PurgeExpiredSessionsUseCase],
      useFactory: (purge: PurgeExpiredSessionsUseCase) =>
        new SessionCleanupJob(purge),
    },
    {
      provide: AuthenticateUseCase,
      inject: [ACCESS_TOKENS, ACCOUNT_DIRECTORY],
      useFactory: (tokens: AccessTokens, accounts: AccountDirectory) =>
        new AuthenticateUseCase(tokens, accounts),
    },
  ],
})
export class AuthModule {}
