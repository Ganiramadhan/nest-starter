import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import type { ApiResponseSchemaHost } from '@nestjs/swagger';
import { PaginationMeta } from './pagination';

type SchemaObject = ApiResponseSchemaHost['schema'];

interface EnvelopeOptions {
  status?: HttpStatus;
  description?: string;
  paginated?: boolean;
}

function envelope(
  code: number,
  success: boolean,
  data: SchemaObject,
  meta?: SchemaObject,
) {
  return {
    type: 'object',
    required: ['status', 'code', 'message', 'data', ...(meta ? ['meta'] : [])],
    properties: {
      status: { type: 'boolean', example: success },
      code: { type: 'integer', example: code },
      message: { type: 'string' },
      data,
      ...(meta && { meta }),
    },
  } satisfies SchemaObject;
}

const NULL_DATA: SchemaObject = {
  type: 'object',
  nullable: true,
  example: null,
};

const reference = (model: Type<unknown>) => ({ $ref: getSchemaPath(model) });

function dataSchema(
  model: Type<unknown> | undefined,
  paginated: boolean,
): SchemaObject {
  if (!model) return NULL_DATA;
  return paginated
    ? { type: 'array', items: reference(model) }
    : { allOf: [reference(model)] };
}

/** Omit `model` when `data` is null. */
export function ApiEnvelope(
  model?: Type<unknown>,
  {
    status = HttpStatus.OK,
    description,
    paginated = false,
  }: EnvelopeOptions = {},
) {
  const models = [
    ...(model ? [model] : []),
    ...(paginated ? [PaginationMeta] : []),
  ];
  return applyDecorators(
    ...(models.length > 0 ? [ApiExtraModels(...models)] : []),
    ApiResponse({
      status,
      description,
      schema: envelope(
        status,
        true,
        dataSchema(model, paginated),
        paginated ? reference(PaginationMeta) : undefined,
      ),
    }),
  );
}

const ERROR_DESCRIPTIONS: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Invalid request',
  [HttpStatus.UNAUTHORIZED]: 'Missing or invalid credentials',
  [HttpStatus.FORBIDDEN]: 'Not allowed',
  [HttpStatus.NOT_FOUND]: 'Resource not found',
  [HttpStatus.CONFLICT]: 'Conflicts with an existing resource',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Rate limit exceeded',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Unexpected error',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'A required dependency is unavailable',
};

export function ApiErrors(...statuses: HttpStatus[]) {
  return applyDecorators(
    ...statuses.map((status) => {
      const schema: SchemaObject = envelope(status, false, NULL_DATA);
      if (status === HttpStatus.BAD_REQUEST) {
        schema.properties!.errors = {
          type: 'array',
          items: { type: 'string' },
          description: 'Present only when validation fails',
        };
      }
      return ApiResponse({
        status,
        description: ERROR_DESCRIPTIONS[status],
        schema,
      });
    }),
  );
}
