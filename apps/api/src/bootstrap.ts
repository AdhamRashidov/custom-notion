import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env } from './config/env.js';
import { ErrorFilter } from './shared/presentation/error.filter.js';
import { ResponseInterceptor } from './shared/presentation/response.interceptor.js';

function apiHeaders(_: Request, res: Response, next: NextFunction): void {
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  next();
}

/** main.ts va testlar bir xil sozlamadan foydalanadi. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api/v1');
  app.disable('x-powered-by');
  // API faqat proksi orqali ochiq bo'lishi shart. Next.js X-Forwarded-For ni o'zgartirmay uzatadi, uni
  // oldidagi proksi (nginx, CDN) yozadi: u bo'lmasa mijoz o'z IP'sini soxtalashtirib limitdan qochadi.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(apiHeaders);
  // Faqat JSON: begona saytdagi oddiy <form> bizning API'ga so'rov yubora olmasin (CSRF)
  app.use(express.json());
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.enableShutdownHooks();
}
