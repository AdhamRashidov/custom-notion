import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  FILE_CHUNK_BYTES,
  fileChunkCount,
  fileChunkLength,
  type FileDto,
  type StartUploadInput,
} from '@nova/shared';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import {
  ConflictError,
  NotFoundError,
  RuleViolationError,
} from '../../../shared/domain/domain-error.js';
import { PageAccessService } from '../../page/application/page-access.service.js';
import { type ByteRange, parseRange } from '../domain/byte-range.js';
import {
  megabytes,
  type StoredFile,
  uploadCountLimit,
  uploadSizeLimit,
  WORKSPACE_MAX_BYTES,
} from '../domain/file.js';
import { contentPolicy, detectType, opensInline } from '../domain/file-type.js';
import { FileRepository } from '../domain/file.repository.js';

export type FileDownload = {
  file: FileDto;
  isInline: boolean;
  contentPolicy: string | null;
  range: ByteRange | null | 'unsatisfiable';
  read: (range: ByteRange) => AsyncGenerator<Uint8Array>;
};

const NOT_FOUND = 'File not found';

/** Sahifaga yuklangan fayllar. Kim ko'rishi va qo'sha olishi sahifaning huquqidan keladi. */
@Injectable()
export class FileService {
  constructor(
    @Inject(FileRepository) private readonly files: FileRepository,
    @Inject(PageAccessService) private readonly pages: PageAccessService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async start(pageId: string, input: StartUploadInput, userId: string): Promise<void> {
    const { page } = await this.pages.open(pageId, userId, 'content');
    page.assertActive();
    const existing = await this.files.find(input.id);
    if (existing) return assertSameUpload(existing, pageId, input, userId);
    await this.reserve(page.snapshot.workspaceId, input.size, userId, () =>
      this.files.add({ ...input, pageId, uploadedBy: userId }),
    );
  }

  /** Bo'lak faqat to'liq kelgandan keyin yoziladi, shuning uchun qayta yuborilgani ortiqcha. */
  async writeChunk(
    id: string,
    index: number,
    body: AsyncIterable<Uint8Array>,
    userId: string,
  ): Promise<void> {
    const file = await this.openOwnUpload(id, userId);
    if (index >= fileChunkCount(file.size))
      throw new RuleViolationError('Unknown part of the file');
    if (file.completedAt || (await this.files.hasChunk(id, index))) return;
    const data = await collect(body, fileChunkLength(file.size, index));
    await this.uow.run(async () => {
      const current = await this.files.lock(id, 'share');
      if (!current) throw new NotFoundError(NOT_FOUND);
      if (!current.completedAt) await this.files.addChunk(id, index, data);
    });
  }

  async finish(id: string, userId: string): Promise<FileDto> {
    await this.openOwnUpload(id, userId);
    return this.uow.run(async () => {
      const file = await this.files.lock(id, 'update');
      if (!file) throw new NotFoundError(NOT_FOUND);
      if (file.completedAt) return toDto(file);
      if ((await this.files.countChunks(id)) !== fileChunkCount(file.size)) {
        throw new RuleViolationError('The file has not been fully uploaded yet');
      }
      const mime = detectType(await this.files.readChunk(id, 0));
      await this.files.finish(id, mime);
      return toDto({ ...file, mime });
    });
  }

  async open(id: string, userId: string | null, range?: string): Promise<FileDownload> {
    const file = await this.files.find(id);
    if (!file?.completedAt) throw new NotFoundError(NOT_FOUND);
    await this.pages.open(file.pageId, userId, 'view');
    return {
      file: toDto(file),
      isInline: opensInline(file.mime),
      contentPolicy: contentPolicy(file.mime),
      range: parseRange(range, file.size),
      read: (bytes) => this.read(id, bytes),
    };
  }

  /** Shu sahifalardagi fayllardan so'ralganlari, id'si bo'yicha. */
  async describe(pageIds: string[], ids: string[]): Promise<Record<string, FileDto>> {
    if (ids.length === 0) return {};
    const found = await this.files.inPages(pageIds, ids);
    return Object.fromEntries(found.map((file) => [file.id, toDto(file)]));
  }

  /**
   * Sahifalarning hamma fayllarini nusxalaydi: eski id → yangi id. Nusxalar `assign` gacha tugallanmagan
   * yuklash bo'lib turadi: ish yarmida uzilsa, ularni ham tozalagich o'chiradi.
   */
  async copyAll(
    workspaceId: string,
    pageIds: string[],
    userId: string,
  ): Promise<Map<string, string>> {
    const files = await this.files.inPages(pageIds);
    const copies = new Map(files.map(({ id }) => [id, randomUUID() as string]));
    if (files.length === 0) return copies;
    await this.reserve(
      workspaceId,
      files.reduce((sum, { size }) => sum + size, 0),
      userId,
      () => this.files.addCopies(copies, userId),
    );
    for (const [id, copyId] of copies) await this.files.copyChunks(id, copyId);
    return copies;
  }

  /** Nusxalangan fayllarni nusxalangan sahifalarga biriktiradi. */
  async assign(files: Map<string, string>, pages: Map<string, string>): Promise<void> {
    if (files.size === 0) return;
    const originals = await this.files.inPages([...pages.keys()], [...files.keys()]);
    await this.files.assign(
      originals.map(({ id, pageId }) => ({ id: files.get(id)!, pageId: pages.get(pageId)! })),
    );
  }

  /** Xotirada bitta bo'lak turadi, baza ulanishi esa band emas: ochiq video uzoq to'xtab turishi mumkin. */
  private async *read(id: string, { start, end }: ByteRange): AsyncGenerator<Uint8Array> {
    const last = Math.floor(end / FILE_CHUNK_BYTES);
    for (let index = Math.floor(start / FILE_CHUNK_BYTES); index <= last; index++) {
      const offset = index * FILE_CHUNK_BYTES;
      const chunk = await this.files.readChunk(id, index);
      yield chunk.subarray(Math.max(0, start - offset), end - offset + 1);
    }
  }

  /** Yuklashni faqat uni boshlagan odam davom ettiradi, sahifaga yozish huquqi hali bor bo'lsa. */
  private async openOwnUpload(id: string, userId: string): Promise<StoredFile> {
    const file = await this.files.find(id);
    if (!file || file.uploadedBy !== userId) throw new NotFoundError(NOT_FOUND);
    await this.pages.open(file.pageId, userId, 'content');
    return file;
  }

  /** Joy tekshiruvi va `add` bitta qulf ostida: birga boshlangan yuklashlar chegaradan oshib ketmaydi. */
  private async reserve(
    workspaceId: string,
    bytes: number,
    userId: string,
    add: () => Promise<void>,
  ): Promise<void> {
    await this.limiter.consume(uploadCountLimit(userId));
    await this.limiter.consume(uploadSizeLimit(userId), megabytes(bytes));
    await this.uow.run(async () => {
      await this.files.lockSpace(workspaceId);
      if ((await this.files.usedBytes(workspaceId)) + bytes > WORKSPACE_MAX_BYTES) {
        throw new RuleViolationError('This workspace has run out of space for files');
      }
      await add();
    });
  }
}

const toDto = ({ id, name, mime, size }: StoredFile): FileDto => ({ id, name, mime, size });

function assertSameUpload(
  file: StoredFile,
  pageId: string,
  { size }: StartUploadInput,
  userId: string,
): void {
  if (file.pageId !== pageId || file.uploadedBy !== userId || file.size !== size) {
    throw new ConflictError('This file id is already in use');
  }
}

async function collect(body: AsyncIterable<Uint8Array>, length: number): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let received = 0;
  try {
    for await (const part of body) {
      received += part.length;
      if (received > length) break;
      parts.push(part);
    }
  } catch {
    throw new RuleViolationError('The upload was interrupted');
  }
  if (received !== length) throw new RuleViolationError('This part of the file has a wrong size');
  return Buffer.concat(parts);
}
