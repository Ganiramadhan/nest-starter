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
import {
  ApiPaginationQuery,
  parsePagination,
} from '../../../shared/http/pagination';
import { ResponseMessage } from '../../../shared/http/response-message.decorator';
import { CreateItemUseCase } from '../application/use-cases/create-item.use-case';
import { DeleteItemUseCase } from '../application/use-cases/delete-item.use-case';
import { GetItemUseCase } from '../application/use-cases/get-item.use-case';
import { ListItemsUseCase } from '../application/use-cases/list-items.use-case';
import { UpdateItemUseCase } from '../application/use-cases/update-item.use-case';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { ItemResponse, toItemResponse } from './item.response';

const {
  BAD_REQUEST,
  CONFLICT,
  CREATED,
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  TOO_MANY_REQUESTS,
  UNAUTHORIZED,
} = HttpStatus;

@ApiTags('Items')
@ApiBearerAuth()
@ApiErrors(UNAUTHORIZED, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR)
@Controller('items')
export class ItemController {
  constructor(
    private readonly createItem: CreateItemUseCase,
    private readonly listItems: ListItemsUseCase,
    private readonly getItem: GetItemUseCase,
    private readonly updateItem: UpdateItemUseCase,
    private readonly deleteItem: DeleteItemUseCase,
  ) {}

  @Post()
  @ResponseMessage('Item created successfully')
  @ApiOperation({ summary: 'Create an item' })
  @ApiEnvelope(ItemResponse, { status: CREATED })
  @ApiErrors(BAD_REQUEST, CONFLICT)
  async create(@Body() body: CreateItemDto) {
    return toItemResponse(await this.createItem.execute(body));
  }

  @Get()
  @ResponseMessage('Items retrieved successfully')
  @ApiOperation({ summary: 'List items, newest first' })
  @ApiPaginationQuery()
  @ApiEnvelope(ItemResponse, { paginated: true })
  async list(
    @Query('limit') limit?: unknown,
    @Query('offset') offset?: unknown,
  ) {
    const page = await this.listItems.execute(parsePagination(limit, offset));
    return { ...page, items: page.items.map(toItemResponse) };
  }

  @Get(':id')
  @ResponseMessage('Item retrieved successfully')
  @ApiOperation({ summary: 'Get an item' })
  @ApiEnvelope(ItemResponse)
  @ApiErrors(BAD_REQUEST, NOT_FOUND)
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return toItemResponse(await this.getItem.execute(id));
  }

  @Patch(':id')
  @ResponseMessage('Item updated successfully')
  @ApiOperation({ summary: 'Update some fields of an item' })
  @ApiEnvelope(ItemResponse)
  @ApiErrors(BAD_REQUEST, NOT_FOUND, CONFLICT)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateItemDto,
  ) {
    return toItemResponse(await this.updateItem.execute(id, body));
  }

  @Delete(':id')
  @ResponseMessage('Item deleted successfully')
  @ApiOperation({ summary: 'Delete an item' })
  @ApiEnvelope()
  @ApiErrors(BAD_REQUEST, NOT_FOUND)
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.deleteItem.execute(id);
  }
}
