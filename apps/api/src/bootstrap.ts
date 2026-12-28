import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ErrorFilter } from './shared/presentation/error.filter.js';
import { ResponseInterceptor } from './shared/presentation/response.interceptor.js';

/** main.ts va testlar bir xil sozlamadan foydalanadi. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api/v1');
  // Faqat JSON: begona saytdagi oddiy <form> bizning API'ga so'rov yubora olmasin (CSRF)
  app.useBodyParser('json');
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.enableShutdownHooks();
}
