import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import type { ApiResponseSchemaHost } from '@nestjs/swagger';

type SchemaObject = ApiResponseSchemaHost['schema'];

interface EnvelopeOptions {
  status?: HttpStatus;
  description?: string;
  /** Wraps the model in `{ items, total, limit, offset }`. */
  paginated?: boolean;
}

function envelope(code: number, success: boolean, data: SchemaObject) {
  return {
    type: 'object',
    required: ['status', 'code', 'message', 'data'],
    properties: {
      status: { type: 'boolean', example: success },
      code: { type: 'integer', example: code },
      message: { type: 'string' },
      data,
    },
  } satisfies SchemaObject;
}

const NULL_DATA: SchemaObject = {
  type: 'object',
  nullable: true,
  example: null,
};

/** Documents a successful response. Omit `model` when `data` is null. */
export function ApiEnvelope(
  model?: Type<unknown>,
  { status = HttpStatus.OK, description, paginated }: EnvelopeOptions = {},
) {
  let data: SchemaObject = NULL_DATA;
  if (model) {
    const item = { $ref: getSchemaPath(model) };
    data = paginated
      ? {
          type: 'object',
          required: ['items', 'total', 'limit', 'offset'],
          properties: {
            items: { type: 'array', items: item },
            total: { type: 'integer' },
            limit: { type: 'integer' },
            offset: { type: 'integer' },
          },
        }
      : { allOf: [item] };
  }

  return applyDecorators(
    ...(model ? [ApiExtraModels(model)] : []),
    ApiResponse({
      status,
      description,
      schema: envelope(status, true, data),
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

/** Documents error responses, which share the envelope. */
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
