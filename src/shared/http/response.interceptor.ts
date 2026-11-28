import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, Observable } from 'rxjs';
import { PaginatedResult } from './pagination';
import type { ResponseEnvelope } from './response-envelope';
import { ResponseMessage } from './response-message.decorator';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ResponseEnvelope<unknown>> {
    const message =
      this.reflector.get(ResponseMessage, context.getHandler()) ??
      'Request successful';
    const response = context
      .switchToHttp()
      .getResponse<{ statusCode: number }>();

    return next.handle().pipe(
      map((result: unknown) => {
        const envelope = {
          status: true,
          code: response.statusCode,
          message,
        };
        return result instanceof PaginatedResult
          ? { ...envelope, data: result.items, meta: result.meta }
          : { ...envelope, data: result ?? null };
      }),
    );
  }
}
