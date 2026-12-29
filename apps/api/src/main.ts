import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { env } from './config/env.js';

/** Oldidagi proksi bo'sh ulanishni 5 soniya ushlaydi: avval u yopsin, aks holda so'rov uzilgan ulanishga tushadi. */
const KEEP_ALIVE_MS = 65_000;

const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
configureApp(app);
app.getHttpServer().keepAliveTimeout = KEEP_ALIVE_MS;
await app.listen(env.PORT);
Logger.log(`API: http://localhost:${env.PORT}/api/v1`, 'Bootstrap');
