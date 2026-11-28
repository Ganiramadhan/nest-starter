import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
} from '../../../shared/http/api-docs.decorators';
import { CurrentUser, Roles } from '../../../shared/http/auth.decorators';
import {
  ApiPaginationQuery,
  parsePagination,
  toPaginatedResult,
} from '../../../shared/http/pagination';
import { ResponseMessage } from '../../../shared/http/response-message.decorator';
import type { Principal } from '../../../shared/kernel/principal';
import { CreateUserUseCase } from '../application/use-cases/create-user.use-case';
import { DeleteUserUseCase } from '../application/use-cases/delete-user.use-case';
import { GetUserUseCase } from '../application/use-cases/get-user.use-case';
import { ListUsersUseCase } from '../application/use-cases/list-users.use-case';
import { UpdateUserUseCase } from '../application/use-cases/update-user.use-case';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { toUserResponse, UserResponse } from './user.response';

const {
  BAD_REQUEST,
  CONFLICT,
  CREATED,
  FORBIDDEN,
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  TOO_MANY_REQUESTS,
  UNAUTHORIZED,
} = HttpStatus;

@ApiTags('Users (admin)')
@ApiBearerAuth()
@ApiErrors(UNAUTHORIZED, FORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR)
@Roles(['admin'])
@Controller('users')
export class UsersController {
  constructor(
    private readonly createUser: CreateUserUseCase,
    private readonly listUsers: ListUsersUseCase,
    private readonly getUser: GetUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly deleteUser: DeleteUserUseCase,
  ) {}

  @Post()
  @ResponseMessage('User created successfully')
  @ApiOperation({ summary: 'Create a user' })
  @ApiEnvelope(UserResponse, { status: CREATED })
  @ApiErrors(BAD_REQUEST, CONFLICT)
  async create(@CurrentUser() actor: Principal, @Body() body: CreateUserDto) {
    return toUserResponse(
      await this.createUser.execute(
        {
          email: body.email,
          name: body.name,
          password: body.password,
          role: body.role ?? 'user',
        },
        actor.id,
      ),
    );
  }

  @Get()
  @ResponseMessage('Users retrieved successfully')
  @ApiOperation({ summary: 'List users, newest first' })
  @ApiPaginationQuery()
  @ApiEnvelope(UserResponse, { paginated: true })
  async list(@Query('page') page?: unknown, @Query('limit') limit?: unknown) {
    return toPaginatedResult(
      await this.listUsers.execute(parsePagination(page, limit)),
      toUserResponse,
    );
  }

  @Get(':id')
  @ResponseMessage('User retrieved successfully')
  @ApiOperation({ summary: 'Get a user' })
  @ApiEnvelope(UserResponse)
  @ApiErrors(BAD_REQUEST, NOT_FOUND)
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return toUserResponse(await this.getUser.execute(id));
  }

  @Patch(':id')
  @ResponseMessage('User updated successfully')
  @ApiOperation({
    summary: 'Update a user. Changing role or status ends their sessions',
  })
  @ApiEnvelope(UserResponse)
  @ApiErrors(BAD_REQUEST, NOT_FOUND, CONFLICT)
  async update(
    @CurrentUser() actor: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserDto,
  ) {
    return toUserResponse(await this.updateUser.execute(actor.id, id, body));
  }

  @Delete(':id')
  @ResponseMessage('User deleted successfully')
  @ApiOperation({ summary: 'Delete a user' })
  @ApiEnvelope()
  @ApiErrors(BAD_REQUEST, NOT_FOUND)
  async delete(
    @CurrentUser() actor: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.deleteUser.execute(actor.id, id);
  }
}
