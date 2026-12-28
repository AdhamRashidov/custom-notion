import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  mixin,
  type NestInterceptor,
  type Type,
} from '@nestjs/common';
import express, { type Request, type Response } from 'express';
import type { Observable } from 'rxjs';

/** Shu yo'llarda body umumiy o'quvchidan o'tmaydi: uni `LargeJsonBody` o'qiydi. */
const LARGE_BODY_PATH = /^\/api\/v1\/pages\/[^/]+\/content\/?$/i;

export const isLargeBody = (req: Request) => req.method === 'PUT' && LARGE_BODY_PATH.test(req.path);

/** Katta body faqat sessiya tekshirilgach o'qiladi (guard interceptor'dan oldin ishlaydi). */
export function LargeJsonBody(limit: string): Type<NestInterceptor> {
  const parse = express.json({ limit });
  class LargeJsonBodyInterceptor implements NestInterceptor {
    async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
      const http = context.switchToHttp();
      await new Promise<void>((resolve, reject) => {
        parse(http.getRequest<Request>(), http.getResponse<Response>(), (error?: unknown) =>
          error ? reject(toHttpException(error)) : resolve(),
        );
      });
      return next.handle();
    }
  }
  return mixin(LargeJsonBodyInterceptor);
}

function toHttpException(error: unknown): unknown {
  const { status, message } = error as { status?: number; message: string };
  return status ? new HttpException(message, status) : error;
}
