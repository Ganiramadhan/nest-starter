import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionManager } from '../../infrastructure/database/transaction-manager';
import { Clock, CLOCK } from '../../shared/kernel/clock';
import { ID_GENERATOR, IdGenerator } from '../../shared/kernel/id-generator';
import { UNIT_OF_WORK, UnitOfWork } from '../../shared/kernel/unit-of-work';
import {
  PASSWORD_HASHER,
  PasswordHasher,
} from './application/ports/password-hasher';
import {
  USER_REPOSITORY,
  UserRepository,
} from './application/ports/user.repository';
import { ChangePasswordUseCase } from './application/use-cases/change-password.use-case';
import { CreateUserUseCase } from './application/use-cases/create-user.use-case';
import { DeleteUserUseCase } from './application/use-cases/delete-user.use-case';
import { GetUserUseCase } from './application/use-cases/get-user.use-case';
import { HoldUserUseCase } from './application/use-cases/hold-user.use-case';
import { ListUsersUseCase } from './application/use-cases/list-users.use-case';
import { UpdateUserUseCase } from './application/use-cases/update-user.use-case';
import { VerifyCredentialsUseCase } from './application/use-cases/verify-credentials.use-case';
import { TypeOrmUserRepository } from './infrastructure/persistence/typeorm-user.repository';
import { UserOrmEntity } from './infrastructure/persistence/user.orm-entity';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt-password-hasher';
import { ProfileController } from './presentation/profile.controller';
import { UsersController } from './presentation/users.controller';

@Module({
  imports: [TypeOrmModule.forFeature([UserOrmEntity])],
  controllers: [ProfileController, UsersController],
  providers: [
    {
      provide: USER_REPOSITORY,
      inject: [TransactionManager],
      useFactory: (database: TransactionManager) =>
        new TypeOrmUserRepository(database),
    },
    { provide: PASSWORD_HASHER, useFactory: () => new ScryptPasswordHasher() },
    {
      provide: CreateUserUseCase,
      inject: [
        USER_REPOSITORY,
        PASSWORD_HASHER,
        CLOCK,
        ID_GENERATOR,
        UNIT_OF_WORK,
      ],
      useFactory: (
        users: UserRepository,
        hasher: PasswordHasher,
        clock: Clock,
        ids: IdGenerator,
        unitOfWork: UnitOfWork,
      ) => new CreateUserUseCase(users, hasher, clock, ids, unitOfWork),
    },
    {
      provide: GetUserUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (users: UserRepository) => new GetUserUseCase(users),
    },
    {
      provide: ListUsersUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (users: UserRepository) => new ListUsersUseCase(users),
    },
    {
      provide: UpdateUserUseCase,
      inject: [USER_REPOSITORY, CLOCK, UNIT_OF_WORK],
      useFactory: (
        users: UserRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) => new UpdateUserUseCase(users, clock, unitOfWork),
    },
    {
      provide: DeleteUserUseCase,
      inject: [USER_REPOSITORY, UNIT_OF_WORK],
      useFactory: (users: UserRepository, unitOfWork: UnitOfWork) =>
        new DeleteUserUseCase(users, unitOfWork),
    },
    {
      provide: HoldUserUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (users: UserRepository) => new HoldUserUseCase(users),
    },
    {
      provide: ChangePasswordUseCase,
      inject: [USER_REPOSITORY, PASSWORD_HASHER, CLOCK],
      useFactory: (
        users: UserRepository,
        hasher: PasswordHasher,
        clock: Clock,
      ) => new ChangePasswordUseCase(users, hasher, clock),
    },
    {
      provide: VerifyCredentialsUseCase,
      inject: [USER_REPOSITORY, PASSWORD_HASHER],
      useFactory: (users: UserRepository, hasher: PasswordHasher) =>
        new VerifyCredentialsUseCase(users, hasher),
    },
  ],
  exports: [
    CreateUserUseCase,
    GetUserUseCase,
    HoldUserUseCase,
    VerifyCredentialsUseCase,
  ],
})
export class UsersModule {}
