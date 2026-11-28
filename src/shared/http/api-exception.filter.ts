import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AbstractHttpAdapter } from '@nestjs/core';
import { DomainError, DomainErrorKind } from '../kernel/domain-error';
import { runWithRequestContext } from '../logging/request-context';
import { ApiResponse } from './api-response';

const DOMAIN_ERROR_STATUS: Record<DomainErrorKind, HttpStatus> = {
  invalid: HttpStatus.BAD_REQUEST,
  unauthorized: HttpStatus.UNAUTHORIZED,
  forbidden: HttpStatus.FORBIDDEN,
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  constructor(private readonly httpAdapter: AbstractHttpAdapter) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toResponse(exception);
    const http = host.switchToHttp();
    // A deliberate 503 reports an outage that is already logged at its source.
    const expected =
      exception instanceof HttpException &&
      body.code === (HttpStatus.SERVICE_UNAVAILABLE as number);
    if (body.code >= 500 && !expected) {
      this.logError(exception, http.getRequest<{ id: string }>().id);
    }
    this.httpAdapter.reply(http.getResponse(), body, body.code);
  }

  private logError(exception: unknown, requestId: string): void {
    // Errors raised while Fastify reads the request arrive without a context.
    runWithRequestContext({ requestId }, () => {
      this.logger.error(
        exception instanceof Error ? exception.message : String(exception),
        exception instanceof Error ? exception.stack : undefined,
      );
    });
  }

  private toResponse(exception: unknown): ApiResponse<never> {
    if (exception instanceof DomainError) {
      return this.failure(
        DOMAIN_ERROR_STATUS[exception.kind],
        exception.message,
      );
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    // Errors raised by Fastify itself carry a 4xx statusCode.
    const { statusCode, message } = (exception ?? {}) as {
      statusCode?: number;
      message?: string;
    };
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return this.failure(statusCode, message ?? 'Bad request');
    }

    // Anything else is a bug or an outage: its details stay in the log.
    return this.internalError(HttpStatus.INTERNAL_SERVER_ERROR);
  }

  private internalError(code: number): ApiResponse<never> {
    return this.failure(code, 'Internal server error');
  }

  private fromHttpException(exception: HttpException): ApiResponse<never> {
    const code = exception.getStatus();
    // Server errors keep their message private, except for 503, which tells the
    // client what is unavailable.
    if (code >= 500 && code !== (HttpStatus.SERVICE_UNAVAILABLE as number)) {
      return this.internalError(code);
    }
    const payload = exception.getResponse();
    const detail =
      typeof payload === 'string'
        ? payload
        : (payload as { message?: string | string[] }).message;

    if (Array.isArray(detail)) {
      return { ...this.failure(code, 'Validation failed'), errors: detail };
    }
    return this.failure(code, detail ?? exception.message);
  }

  private failure(code: number, message: string): ApiResponse<never> {
    return { status: false, code, message, data: null };
  }
}
