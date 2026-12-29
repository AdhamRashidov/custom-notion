import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { type StartUploadInput, startUploadSchema, type UserDto } from '@nova/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  CurrentUser,
  OptionalAuth,
  ViewerId,
} from '../../../shared/presentation/auth.decorators.js';
import { OwnOriginGuard } from '../../../shared/presentation/own-origin.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { FileService } from '../application/file.service.js';
import { etagOf, fileHeaders } from './file-response.js';

const IndexPipe = new ZodPipe(z.coerce.number().int().min(0));

@Controller()
export class FileController {
  constructor(@Inject(FileService) private readonly files: FileService) {}

  @Post('pages/:id/files')
  start(
    @Param('id', IdPipe) pageId: string,
    @Body(new ZodPipe(startUploadSchema)) input: StartUploadInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.files.start(pageId, input, user.id);
  }

  /** Yagona JSON bo'lmagan so'rov: "faqat JSON" himoyasi o'rniga manbasi tekshiriladi. */
  @Put('files/:id/chunks/:index')
  @UseGuards(OwnOriginGuard)
  writeChunk(
    @Param('id', IdPipe) id: string,
    @Param('index', IndexPipe) index: number,
    @Req() req: Request,
    @CurrentUser() user: UserDto,
  ) {
    return this.files.writeChunk(id, index, req, user.id);
  }

  @Post('files/:id/complete')
  @HttpCode(200)
  finish(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.files.finish(id, user.id);
  }

  @Get('files/:id')
  @OptionalAuth()
  async download(
    @Param('id', IdPipe) id: string,
    @Query('download') forceDownload: string | undefined,
    @ViewerId() viewerId: string | null,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    // Boshqa versiyaning davomi so'ralsa butun fayl beriladi
    const isSameVersion = !req.headers['if-range'] || req.headers['if-range'] === etagOf(id);
    const range = isSameVersion ? req.headers.range : undefined;
    const download = await this.files.open(id, viewerId, range);
    const { file } = download;
    res.set(fileHeaders(download, forceDownload !== undefined));
    if (req.fresh) return void res.status(304).end();
    if (download.range === 'unsatisfiable') {
      return void res.status(416).set('Content-Range', `bytes */${file.size}`).end();
    }
    const { start, end } = download.range ?? { start: 0, end: file.size - 1 };
    res.set('Content-Length', String(end - start + 1));
    if (download.range) {
      res.status(206).set('Content-Range', `bytes ${start}-${end}/${file.size}`);
    }
    if (req.method === 'HEAD') return void res.end();
    const content = Readable.from(download.read({ start, end }), { objectMode: false });
    // Yarmida uzilsa (video oldinga surildi, oyna yopildi) javob beradigan hech kim yo'q
    await pipeline(content, res).catch(() => {});
  }
}
